import 'dotenv/config';
import express,{type Request,type Response,type NextFunction} from 'express';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {z,ZodError} from 'zod';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {User,Session,Store,Billing,BillingAudit,PasswordReset,EmailOtp,ReminderLog,GatewayPlan,Callback,Visit,StockAlert} from './models.js';
import {checkDomain,getDomain,isPlatformHost,removeDomain,setDomain,slugForDomain} from './custom-domain.js';
import {classifyHost,reservedSlugs,type HostRoute} from './domain.js';
import {assertBillingConfig,assertCanPublish,billingConfig,getBilling,createBilling,verifyPayment,refreshBilling,cancelBilling,changePlan,getInvoices,isPublicBillingAllowed,handleWebhook,listBillingHistory} from './billing.js';
import {saveBillingDetails,resendInvoiceEmail} from './invoices.js';
import {signupSchema,loginSchema,forgotPasswordSchema,resetPasswordSchema,storeSchema,stockSchema,versionSchema,publishIssues,slugSchema} from './validation.js';
import {brand,mailReady,sendMail} from './mail.js';
import {welcomeMail,resetMail,passwordChangedMail,otpMail} from './mail-core.js';
import {randomInt,timingSafeEqual} from 'node:crypto';
import {hashPassword,verifyPassword,token,digest} from './security.js';
import {firebaseConfig,googleUser} from './google.js';
import adminRouter,{requireAdmin,requireOwner} from './admin.js';
import {requestCallback} from './callbacks.js';
import {recordEvent,requestAlert,getGrowth,getFeatures,saveExtras,finishAlert,deleteAlert,storeFeatures,extrasOf} from './growth.js';
import {canSignIn,canPublishStore,nextSlots} from './admin-core.js';
import {cloudinaryEnabled,uploadImageToCloudinary} from './cloudinary.js';
import {startKeepAlive} from './keep-alive.js';
import {startAutoReminders} from './reminders.js';
mongoose.set('bufferCommands',false);

const production=process.env.NODE_ENV==='production';
const origin=new URL(process.env.APP_ORIGIN??'http://localhost:5173').origin;
const baseDomain=(process.env.BASE_DOMAIN??'').trim().toLowerCase();
const reservedHosts=reservedSlugs(process.env.RESERVED_SUBDOMAINS);
if(baseDomain&&(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(baseDomain)||!new URL(origin).hostname.endsWith('.'+baseDomain)))throw new Error('Set APP_ORIGIN to a dedicated admin subdomain under BASE_DOMAIN.');
if(baseDomain)reservedHosts.add(new URL(origin).hostname.split('.')[0]!);
assertBillingConfig();
if(production&&!origin.startsWith('https://'))throw new Error('Production APP_ORIGIN must be HTTPS');
const app=express();
if(process.env.TRUST_PROXY==='1')app.set('trust proxy',1);
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'","https://apis.google.com","https://checkout.razorpay.com"],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com"],fontSrc:["'self'","https://fonts.gstatic.com"],imgSrc:["'self'","data:","https://res.cloudinary.com"],frameSrc:["'self'","https://api.razorpay.com",...(firebaseConfig()?['https://'+firebaseConfig()!.authDomain]:[]),"https://maps.google.com","https://www.google.com"],connectSrc:["'self'","https://identitytoolkit.googleapis.com","https://securetoken.googleapis.com","https://api.razorpay.com","https://lumberjack.razorpay.com"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:production?[]:null}},crossOriginOpenerPolicy:{policy:'same-origin-allow-popups'},strictTransportSecurity:production?undefined:false}));
app.get('/api/health',(_req,res)=>{const ready=mongoose.connection.readyState===1;res.status(ready?200:503).json({ok:ready})});
const apiHost=(process.env.API_HOST??'').trim().toLowerCase();
app.use((req,res,next)=>{
 const reqHost=(req.get('host')??'').split(':')[0]!.trim().toLowerCase();
 if(apiHost&&reqHost===apiHost){res.locals.hostRoute={kind:'admin'};next();return}
 const route=classifyHost(req.get('host'),origin,baseDomain,reservedHosts);
 if(route.kind==='unknown'){res.status(404).json({error:'Unknown website host.'});return}
 res.locals.hostRoute=route;next();
});
// Webhook body must remain untouched; it authenticates via HMAC instead of browser CSRF.
app.post('/api/billing/webhook',(req,res,next)=>{if((res.locals.hostRoute as HostRoute).kind!=='admin'){res.sendStatus(404);return}next()},express.raw({type:'application/json',limit:'512kb'}),handleWebhook);
app.use(express.json({limit:'3mb'}));
app.use(cookieParser());
app.use('/api',(req,res,next)=>{const route=res.locals.hostRoute as HostRoute;if(route.kind==='tenant'&&req.path!=='/config'&&!req.path.startsWith('/public/')){res.status(404).json({error:'Endpoint not available on a pharmacy website.'});return}next()});
app.use('/api',rateLimit({windowMs:60_000,limit:150,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many requests. Try again shortly.'}}));
app.use('/api',(req,res,next)=>{// Anonymous website visitors post from the pharmacy's own domain and carry no session.
 if(req.method!=='GET'&&req.method!=='HEAD'&&req.get('origin')!==origin&&!/^\/public\/[a-z0-9-]+\/(event|alert)$/.test(req.path)){res.status(403).json({error:'Invalid request origin'});return}next()});
app.use('/api',(req,res,next)=>{res.setHeader('Cache-Control','no-store');next()});
const authLimit=rateLimit({windowMs:15*60_000,limit:15,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many login attempts. Try again later.'}});
const cookie=production?'__Host-urbexon_session':'urbexon_session',cookieOptions={httpOnly:true,secure:production,sameSite:'lax' as const,path:'/'};
const sessionMs=7*86400000;
const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
async function auth(req:Request,res:Response,next:NextFunction){
 const t=req.cookies[cookie];if(typeof t!=='string'||t.length!==43)throw fail(401,'Please sign in.');
 const s=await Session.findOne({tokenHash:digest(t),expiresAt:{$gt:new Date()}}).lean();
 if(!s)throw fail(401,'Your session expired. Please sign in.');
 const user=await User.findById(s.userId).select('name email role disabledAt revision').lean();if(!user||(!canSignIn(user.disabledAt)||(user.revision??0)!==(s.userRevision??0)))throw fail(401,'Your account is unavailable. Contact support.');
 res.locals.user=user;next();
}
/** One welcome email per account, sent the first time it signs in while email is set up. */
async function welcomeOnce(user:{_id:mongoose.Types.ObjectId,name:string,email:string,role?:string|null}){
 if(!mailReady()||user.role==='superadmin')return;
 const claim={_id:user._id,welcomedAt:null};
 if(!(await User.updateOne(claim,{$set:{welcomedAt:new Date()}})).modifiedCount)return;
 // If the mail service refuses it, the next sign-in tries again.
 if(!await sendMail(user,welcomeMail(brand(origin),user.name)))await User.updateOne({_id:user._id},{$set:{welcomedAt:null}});
}
async function login(res:Response,user:{_id:mongoose.Types.ObjectId,name:string,email:string,role?:string|null,disabledAt?:Date|null,revision?:number|null},req:Request){
 if(!canSignIn(user.disabledAt))throw fail(403,'Your account is unavailable. Contact support.');
 const old=req.cookies[cookie];if(typeof old==='string')await Session.deleteOne({tokenHash:digest(old)});
 const t=token();await Session.create({tokenHash:digest(t),userId:user._id,userRevision:user.revision??0,expiresAt:new Date(Date.now()+sessionMs)});
 res.cookie(cookie,t,{...cookieOptions,maxAge:sessionMs});res.json({name:user.name,email:user.email,role:user.role??'owner'});
 void welcomeOnce(user).catch(()=>console.error('Welcome email failed.'));
}
app.get('/api/config',async(req,res)=>{
 const route=res.locals.hostRoute as HostRoute;let tenantSlug=route.kind==='tenant'?route.slug:null,unknownHost=false;
 // Subdomains and custom domains reach the API through the shared frontend proxy, so the browser reports its own hostname. Only public data depends on it.
 const host=typeof req.query.host==='string'?req.query.host.toLowerCase().slice(0,253):'';
 if(route.kind==='admin'&&host&&!isPlatformHost(host)){
  const proxied=baseDomain?classifyHost(host,origin,baseDomain,reservedHosts):{kind:'unknown' as const};
  if(proxied.kind==='tenant'){tenantSlug=proxied.slug;unknownHost=false}
  else{tenantSlug=await slugForDomain(host);unknownHost=!tenantSlug}
 }
 res.json({adminOrigin:origin,baseDomain:baseDomain||null,tenantSlug,unknownHost,...(route.kind==='admin'?{billing:await billingConfig(),cloudinaryEnabled:cloudinaryEnabled(),firebase:firebaseConfig(),supportPhone:(process.env.SUPPORT_PHONE??'').trim()||null,supportEmail:(process.env.SUPPORT_EMAIL??'').trim()||null,businessAddress:(process.env.BUSINESS_ADDRESS??'').trim()||null,legalName:(process.env.BILLING_LEGAL_NAME??'').trim()||'Urbexon Software Solutions LLP'}:{})});
});
app.post('/api/callbacks',rateLimit({windowMs:10*60_000,limit:20,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many requests. Try again in a few minutes.'}}),requestCallback);
app.post('/api/auth/register',authLimit,async(req,res)=>{
 const p=signupSchema.parse(req.body);
 if(await User.exists({email:p.email}))throw fail(409,'An account with this email already exists.');
 const passwordHash=await hashPassword(p.password);
 if(!mailReady()){
  const u=await User.create({name:p.name,email:p.email,passwordHash});
  await login(res,u,req);
  return;
 }
 const code=String(randomInt(100000,1000000));
 const expiresAt=new Date(Date.now()+10*60_000);
 await EmailOtp.findOneAndUpdate({email:p.email},{$set:{name:p.name,passwordHash,codeHash:digest(code),attempts:0,expiresAt}},{upsert:true,new:true});
 res.json({otpRequired:true,email:p.email,message:'A 6-digit verification code is on its way to '+p.email});
 void sendMail({name:p.name,email:p.email},otpMail(brand(origin),p.name,code,10)).then(ok=>{if(!ok)console.error('OTP email delivery failed for',p.email)}).catch(()=>console.error('OTP email error'));
});
app.post('/api/auth/verify-otp',authLimit,async(req,res)=>{
 const {email,code}=z.object({email:z.string().trim().toLowerCase().email().max(254),code:z.string().trim().regex(/^\d{6}$/,'Enter the 6-digit code.')}).strict().parse(req.body);
 const rec=await EmailOtp.findOne({email});
 if(!rec||rec.expiresAt.getTime()<=Date.now()){if(rec)await EmailOtp.deleteOne({_id:rec._id});throw fail(400,'Verification code expired. Please request a new code.')}
 if(rec.attempts>=5){await EmailOtp.deleteOne({_id:rec._id});throw fail(429,'Too many incorrect attempts. Please sign up again.')}
 const a=Buffer.from(digest(code),'hex'),b=Buffer.from(rec.codeHash,'hex');
 if(a.length!==b.length||!timingSafeEqual(a,b)){
  await EmailOtp.updateOne({_id:rec._id},{$inc:{attempts:1}});
  throw fail(400,'Incorrect verification code. Please check and try again.');
 }
 await EmailOtp.deleteOne({_id:rec._id});
 const exists=await User.findOne({email});
 if(exists)throw fail(409,'An account with this email already exists. Please sign in.');
 const u=await User.create({name:rec.name,email:rec.email,passwordHash:rec.passwordHash});
 await login(res,u,req);
});
app.post('/api/auth/resend-otp',authLimit,async(req,res)=>{
 const {email}=z.object({email:z.string().trim().toLowerCase().email().max(254)}).strict().parse(req.body);
 const rec=await EmailOtp.findOne({email});
 if(!rec)throw fail(404,'No pending signup found. Please enter your details again.');
 if(!mailReady())throw fail(503,'Email service unavailable right now.');
 const code=String(randomInt(100000,1000000));
 rec.codeHash=digest(code);rec.attempts=0;rec.expiresAt=new Date(Date.now()+10*60_000);
 await rec.save();
 res.json({ok:true,message:'A fresh 6-digit verification code is on its way to '+rec.email});
 void sendMail({name:rec.name,email:rec.email},otpMail(brand(origin),rec.name,code,10)).then(ok=>{if(!ok)console.error('OTP resend failed for',rec.email)}).catch(()=>console.error('OTP resend error'));
});
const dummy=await hashPassword('not-a-real-account-password');
app.post('/api/auth/login',authLimit,async(req,res)=>{const p=loginSchema.parse(req.body),u=await User.findOne({email:p.email});const valid=await verifyPassword(p.password,u?.passwordHash??dummy);if(!u||!valid)throw fail(401,'Incorrect email or password.');await login(res,u,req)});
app.post('/api/auth/google',authLimit,async(req,res)=>{await login(res,await googleUser(req),req)});
app.post('/api/auth/logout',async(req,res)=>{const t=req.cookies[cookie];if(typeof t==='string')await Session.deleteOne({tokenHash:digest(t)});res.clearCookie(cookie,cookieOptions);res.json({ok:true})});
app.post('/api/auth/forgot-password',authLimit,async(req,res)=>{
 const {email}=forgotPasswordSchema.parse(req.body);
 // Say so plainly when nothing can be sent. It is the same answer for every address.
 if(production&&!mailReady())throw fail(503,'Password reset email is not set up yet. Write to '+brand(origin).supportEmail+' for help.');
 const u=await User.findOne({email,disabledAt:null}).select('_id email name').lean();
 const generic={ok:true,message:'If an account exists for that email, we have sent a password reset link. Check your inbox and spam folder.'};
 if(!u){res.json(generic);return}
 const rawToken=token();
 const ttlMin=Math.max(5,Math.min(120,Number(process.env.RESET_TOKEN_TTL_MINUTES??30)||30));
 const expiresAt=new Date(Date.now()+ttlMin*60_000);
 await PasswordReset.deleteMany({userId:u._id,usedAt:null});
 await PasswordReset.create({userId:u._id,tokenHash:digest(rawToken),expiresAt});
 const resetUrl=origin+'/?reset='+encodeURIComponent(rawToken);
 // Not awaited, so the response time does not show whether the account exists.
 void sendMail(u,resetMail(brand(origin),u.name,resetUrl,ttlMin),{resetUrl,expiresAt:expiresAt.toISOString()});
 res.json({...generic,...(!production&&!mailReady()?{devResetUrl:resetUrl}:{})});
});
app.post('/api/auth/reset-password',authLimit,async(req,res)=>{
 const {token:rawToken,password}=resetPasswordSchema.parse(req.body);
 const rec=await PasswordReset.findOneAndUpdate({tokenHash:digest(rawToken),usedAt:null,expiresAt:{$gt:new Date()}},{$set:{usedAt:new Date()}},{new:true}).lean();
 if(!rec)throw fail(400,'This password reset link is invalid or has expired.');
 const newHash=await hashPassword(password);
 await User.updateOne({_id:rec.userId},{$set:{passwordHash:newHash},$inc:{revision:1}});
 await Session.deleteMany({userId:rec.userId});
 await PasswordReset.deleteMany({userId:rec.userId});
 const changed=await User.findById(rec.userId).select('email name').lean();
 if(changed)void sendMail(changed,passwordChangedMail(brand(origin),changed.name));
 res.clearCookie(cookie,cookieOptions);
 res.json({ok:true,message:'Password updated. Please sign in with your new password.'});
});
app.get('/api/auth/me',auth,(_req,res)=>res.json({name:res.locals.user.name,email:res.locals.user.email,role:res.locals.user.role??'owner'}));
app.use('/api/admin',auth,requireAdmin,adminRouter);
app.post('/api/uploads/image',auth,requireOwner,async(req,res)=>{
 const {image,kind}=z.object({image:z.string().min(10).max(750000),kind:z.enum(['pharmacist','banner','product','logo'])}).strict().parse(req.body);
 const result=await uploadImageToCloudinary(image,kind,String(res.locals.user._id));
 res.json(result);
});
app.use('/api/stores',auth,requireOwner);
const owned=async(req:Request,res:Response)=>{const id=String(req.params.id);if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found');const s=await Store.findOne({_id:id,owner:res.locals.user._id}).lean();if(!s)throw fail(404,'Store not found');return s};
const response=(s:any)=>({id:String(s._id),profile:s.profile,stock:s.stock,stockUpdatedAt:s.stockUpdatedAt,publishedAt:s.publishedAt,published:!!s.published,moderation:s.moderation??'active',moderationReason:s.moderationReason??'',review:s.review??'pending',reviewReason:s.reviewReason??'',customDomain:s.customDomain?.status==='active'&&s.features?.customDomain!==false?s.customDomain.host:null,version:s.version});
app.get('/api/stores',async(_req,res)=>{const stores=await Store.find({owner:res.locals.user._id}).sort({createdAt:1}).lean();res.json(stores.map(response))});
app.post('/api/stores',async(req,res)=>{
 const p=storeSchema.parse(req.body);if(reservedHosts.has(p.slug))throw fail(422,'This website name is reserved.');
 const owner=res.locals.user._id;
 // Unique owner+slot index enforces the twenty-store pilot cap under concurrent creates.
 const existing=await Store.find({owner}).select('slot').lean();
 for(const slot of nextSlots(existing.map(s=>s.slot))){
  try{const s=await Store.create({owner,slug:p.slug,slot,profile:p});res.status(201).json(response(s));return}
  catch(e:any){if(e?.code===11000&&e?.keyPattern?.owner&&e?.keyPattern?.slot)continue;throw e}
 }
 throw fail(409,'The store limit is reached or another store was created concurrently. Refresh and try again.');
});
async function update(req:Request,res:Response,s:any,v:number,patch:any){
 const updated=await Store.findOneAndUpdate({_id:s._id,owner:res.locals.user._id,version:v},{$set:patch,$inc:{version:1}},{new:true}).lean();
 if(!updated)throw fail(409,'This store changed in another tab. Reload and try again.');res.json(response(updated));
}
app.put('/api/stores/:id/profile',async(req,res)=>{const s=await owned(req,res);const {profile,version}=z.object({profile:storeSchema,version:versionSchema}).strict().parse(req.body);if(reservedHosts.has(profile.slug))throw fail(422,'This website name is reserved.');if(profile.slug!==s.slug&&s.publishedAt)throw fail(400,'Published website address cannot be changed in this version.');const changed=['name','address','licenseNumber','licenseHolder','pharmacist','registration','photo','photoConsent'].some(k=>profile[k as keyof typeof profile]!==s.profile[k]);const patch:Record<string,unknown>={profile,slug:profile.slug};if(changed){patch.review='pending';patch.reviewReason='Profile details changed; review is required.'}if(s.published&&(!profile.photoConsent||!profile.photo||profile.photo!==s.published.profile.photo||profile.pharmacist!==s.published.profile.pharmacist)){patch['published.profile.photo']='';patch['published.profile.photoConsent']=false;}await update(req,res,s,version,patch)});
app.put('/api/stores/:id/stock',async(req,res)=>{const s=await owned(req,res);const {stock,version}=z.object({stock:stockSchema,version:versionSchema}).strict().parse(req.body);await update(req,res,s,version,{stock,stockUpdatedAt:new Date()})});
app.post('/api/stores/:id/publish',async(req,res)=>{const s=await owned(req,res);const {version}=z.object({version:versionSchema}).parse(req.body);if(!canPublishStore(s.moderation))throw fail(403,'This website is suspended. Contact Urbexon support.');const p=storeSchema.parse(s.profile),stock=stockSchema.parse(s.stock);const missing=publishIssues(p,stock,s.stockUpdatedAt??null);if(missing.length)throw fail(422,'Complete before publishing: '+missing.join('; '));await assertCanPublish(s);const now=new Date();await update(req,res,s,version,{published:{profile:p,stock,stockUpdatedAt:s.stockUpdatedAt},publishedAt:now})});
app.post('/api/stores/:id/unpublish',async(req,res)=>{const s=await owned(req,res);const {version}=z.object({version:versionSchema}).parse(req.body);await update(req,res,s,version,{published:null})});
const domainLimit=rateLimit({windowMs:60_000,limit:12,standardHeaders:'draft-7',legacyHeaders:false,keyGenerator:(_req,res)=>String(res.locals.user._id),message:{error:'Too many domain checks. Wait a minute and try again.'}});
app.get('/api/stores/:id/domain',getDomain);
app.post('/api/stores/:id/domain',domainLimit,setDomain);
app.post('/api/stores/:id/domain/check',domainLimit,checkDomain);
app.delete('/api/stores/:id/domain',domainLimit,removeDomain);
app.get('/api/stores/:id/growth',getGrowth);
app.get('/api/stores/:id/features',getFeatures);
app.put('/api/stores/:id/extras',saveExtras);
app.post('/api/stores/:id/alerts/:alertId/informed',finishAlert);
app.delete('/api/stores/:id/alerts/:alertId',deleteAlert);
app.get('/api/stores/:id/billing',getBilling);
app.post('/api/stores/:id/billing/create',createBilling);
app.post('/api/stores/:id/billing/verify-payment',verifyPayment);
app.post('/api/stores/:id/billing/refresh',refreshBilling);
app.post('/api/stores/:id/billing/cancel',cancelBilling);
app.post('/api/stores/:id/billing/change-plan',changePlan);
app.get('/api/stores/:id/billing/invoices',getInvoices);
app.post('/api/stores/:id/billing/invoices/:number/email',resendInvoiceEmail);
app.put('/api/stores/:id/billing/details',saveBillingDetails);
app.get('/api/stores/:id/billing/history',listBillingHistory);
const publicLimit=(windowMs:number,limit:number)=>rateLimit({windowMs,limit,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'Too many requests. Try again in a few minutes.'}});
app.post('/api/public/:slug/event',publicLimit(60_000,60),recordEvent);
app.post('/api/public/:slug/alert',publicLimit(10*60_000,8),requestAlert);
app.get('/api/public/:slug',async(req,res)=>{const slug=slugSchema.parse(req.params.slug),route=res.locals.hostRoute as HostRoute;if(route.kind==='tenant'&&slug!==route.slug)throw fail(404,'Pharmacy not found on this host.');const s=await Store.findOne({slug,published:{$ne:null},moderation:{$ne:'suspended'}}).select('_id published publishedAt features extras').lean();if(!s)throw fail(404,'This pharmacy website is not published.');if(!(await isPublicBillingAllowed(s._id)))throw fail(402,'This pharmacy website subscription has expired. Contact the pharmacy directly.');const snap=s.published as {profile:z.infer<typeof storeSchema>,stock:z.infer<typeof stockSchema>,stockUpdatedAt:Date};const {photoConsent,...profile}=snap.profile;const stock=snap.stock.map(r=>({id:r.id,medicine:r.medicine,quantity:r.quantity,manufacturer:r.manufacturer,generic:r.generic,image:r.image??'',...(profile.hospital?{purchasePrice:r.purchasePrice,salePrice:r.salePrice}:{})}));const features=await storeFeatures(s),x=extrasOf(s);res.json({profile,stock,stockUpdatedAt:snap.stockUpdatedAt,publishedAt:s.publishedAt,features,offers:features.offers?x.offers:[],timing:features.openStatus?{openTime:x.openTime,closeTime:x.closeTime,closedDays:x.closedDays,closedUntil:x.closedUntil,closedNote:x.closedNote}:null})});
app.use('/api',(_req,res)=>res.status(404).json({error:'Endpoint not found.'}));
const publicDir=fileURLToPath(new URL('../../client/dist',import.meta.url));
app.use(express.static(publicDir,{index:false,maxAge:production?'1h':0}));
app.get(/.*/, (req,res,next)=>{const route=res.locals.hostRoute as HostRoute;if(route.kind==='tenant'&&req.path!=='/'){if(req.path==='/p/'+route.slug){res.redirect(301,'/');return}res.status(404).send('Page not found');return}res.sendFile(path.join(publicDir,'index.html'),err=>{if(err)next(err)})});
app.use((err:any,_req:Request,res:Response,_next:NextFunction)=>{if(res.headersSent)return _next(err);if(err instanceof ZodError){res.status(422).json({error:err.issues.map(i=>i.path.join('.')+': '+i.message).join('; ')});return}if(err?.code===11000){res.status(409).json({error:'Email or website address already exists.'});return}const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:500;if(status===500)console.error('Request failed:',err?.name??'Error');res.status(status).json({error:status===500?'Something went wrong. Please try again.':status===413?'Request too large. Use smaller images or fewer rows.':err.message??'Invalid request.'})});
try{await mongoose.connect(process.env.MONGODB_URI??'mongodb://127.0.0.1:27017/urbexon_pharmacy',{serverSelectionTimeoutMS:5000});await Promise.all([User.init(),Session.init(),Store.init(),Billing.init(),BillingAudit.init(),PasswordReset.init(),EmailOtp.init(),ReminderLog.init(),GatewayPlan.init(),Callback.init(),Visit.init(),StockAlert.init()]);const server=app.listen(Number(process.env.PORT??4000),()=>{console.log('Urbexon API ready');startKeepAlive();startAutoReminders()});const shutdown=()=>server.close(()=>void mongoose.disconnect().then(()=>process.exit(0)));process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown)}catch(err){console.error('MongoDB connection or startup failed. Check MONGODB_URI and database availability.');process.exit(1)}

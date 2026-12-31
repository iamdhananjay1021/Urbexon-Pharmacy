import {Router,type Request,type Response,type NextFunction} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {User,Session,Store,Billing,BillingAudit,Callback,PlanSettings,Invoice,Visit,StockAlert} from './models.js';
import {getPlanSettings,savePlanSettings} from './plans.js';
import {automaticDomains,detachDomain} from './custom-domain.js';
import {effectiveStoreState,escapeRegex,isAdmin,revisionFilter} from './admin-core.js';
import {billingGraceDays,reconcileSubscription} from './billing.js';
import {subscriptionAccess} from './billing-core.js';
import {adminGrowth} from './growth.js';
const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const pagination=z.object({page:z.coerce.number().int().min(1).max(10000).default(1),q:z.string().trim().max(100).default('')});
const moderationInput=z.object({version:z.number().int().nonnegative(),action:z.enum(['suspend','restore','reviewed','needs_changes','pending']),reason:z.string().trim().min(5).max(500)}).strict();
const accountInput=z.object({revision:z.number().int().nonnegative(),action:z.enum(['disable','enable']),reason:z.string().trim().min(5).max(500)}).strict();
const paise=z.number().int().min(100).max(100_000_00).refine(v=>v%100===0,'Use whole rupees');
const tierInput=z.object({monthly:paise,annual:paise,customDomain:z.boolean(),report:z.boolean(),qr:z.boolean(),alerts:z.boolean(),offers:z.boolean(),openStatus:z.boolean()}).strict();
const plansInput=z.object({revision:z.number().int().nonnegative(),tiers:z.object({starter:tierInput,pro:tierInput,premium:tierInput}).strict(),reason:z.string().trim().min(5).max(500)}).strict();
const domainInput=z.object({host:z.string().max(253),action:z.enum(['activate','remove']),reason:z.string().trim().min(5).max(500)}).strict();
const grantInput=z.object({tier:z.enum(['starter','pro','premium','none']),until:z.string().optional(),reason:z.string().trim().min(5).max(500)}).strict();
const reasonOnly=z.object({reason:z.string().trim().min(5).max(500)}).strict();
const csvCell=(v:unknown)=>{const s=String(v??'').replace(/[\r\n]+/g,' ');return /[",]/.test(s)?`"${s.replaceAll('"','""')}"`:s};
const toCsv=(headers:string[],rows:unknown[][])=>[headers.map(csvCell).join(','),...rows.map(r=>r.map(csvCell).join(','))].join('\n');
const limit=20;
const idOf=(req:Request)=>{const id=String(req.params.id);if(!/^[0-9a-f]{24}$/i.test(id))throw fail(404,'Record not found.');return new mongoose.Types.ObjectId(id)};
const event=(res:Response,action:string,reason:string,before:string,after:string)=>({actor:res.locals.user._id,actorName:res.locals.user.name,action,reason,before,after,at:new Date()});
const asUser=(u:any)=>({id:String(u._id),name:u.name,email:u.email,role:u.role??'owner',disabled:!!u.disabledAt,disableReason:u.disableReason??'',revision:u.revision??0,createdAt:u.createdAt});
const asStore=(s:any)=>({id:String(s._id),ownerId:String(s.owner),ownerName:s.ownerInfo?.[0]?.name??'Unknown',ownerEmail:s.ownerInfo?.[0]?.email??'',phone:s.profile?.phone??'',whatsapp:s.profile?.whatsapp??'',publicEmail:s.profile?.email??'',slug:s.slug,template:s.profile?.template??'premium',grant:s.grant??null,customDomain:s.customDomain?.host?{host:s.customDomain.host,status:s.customDomain.status}:null,name:s.profile?.name??'',state:effectiveStoreState(s.moderation,!!s.hasPublished),published:!!s.hasPublished,moderation:s.moderation??'active',moderationReason:s.moderationReason??'',review:s.review??'pending',reviewReason:s.reviewReason??'',stockCount:s.stockCount??0,stockUpdatedAt:s.stockUpdatedAt,publishedAt:s.publishedAt,version:s.version??0,createdAt:s.createdAt});
export function requireAdmin(_req:Request,res:Response,next:NextFunction){if(!isAdmin(res.locals.user?.role))throw fail(403,'Super-admin access required.');next()}
export function requireOwner(_req:Request,res:Response,next:NextFunction){if(isAdmin(res.locals.user?.role))throw fail(403,'Use the super-admin workspace.');next()}
const admin=Router();
admin.use(adminGrowth);
admin.get('/overview',async(_req,res)=>{
 const now=Date.now();
 const soon=new Date(now+7*86400000);
 const graceCutoff=new Date(now-billingGraceDays*86400000);
 const [owners,disabled,stores,published,suspended,pending,stale,paid,expiringSoon,inGrace,uncertainBilling,callbacks,activeGrants,revAgg]=await Promise.all([
 User.countDocuments({role:{$ne:'superadmin'}}),User.countDocuments({role:{$ne:'superadmin'},disabledAt:{$ne:null}}),Store.countDocuments(),Store.countDocuments({published:{$ne:null},moderation:{$ne:'suspended'}}),Store.countDocuments({moderation:'suspended'}),Store.countDocuments({review:{$nin:['reviewed','needs_changes']}}),Store.countDocuments({published:{$ne:null},$or:[{'published.stockUpdatedAt':null},{'published.stockUpdatedAt':{$lt:new Date(now-7*86400000)}}]}),Billing.countDocuments({paidUntil:{$gt:new Date(now)}}),Billing.countDocuments({paidUntil:{$gt:new Date(now),$lte:soon}}),billingGraceDays>0?Billing.countDocuments({paidUntil:{$lte:new Date(now),$gt:graceCutoff}}):Promise.resolve(0),Billing.countDocuments({status:{$in:['creating','uncertain']}}),Callback.countDocuments({status:'new'}),Store.countDocuments({'grant.until':{$gt:new Date(now)}}),Invoice.aggregate([{$match:{fy:/^\d/}},{$group:{_id:null,total:{$sum:'$data.total'},count:{$sum:1}}}])]);
 res.json({owners,disabled,stores,published,suspended,pending,stale,paid,expiringSoon,inGrace,uncertainBilling,callbacks,activeGrants,totalRevenuePaise:revAgg[0]?.total??0,invoiceCount:revAgg[0]?.count??0});
});
admin.get('/stores',async(req,res)=>{
 const {page,q,status}=pagination.extend({status:z.enum(['all','published','draft','suspended','pending','reviewed','needs_changes','domain_requests']).default('all')}).parse(req.query);
 const match:Record<string,unknown>={};if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{slug:regex},{'customDomain.host':regex},{'profile.name':regex},{'profile.licenseNumber':regex}]}
 if(status==='published'){match.published={$ne:null};match.moderation={$ne:'suspended'}}
 if(status==='draft'){match.published=null;match.moderation={$ne:'suspended'}}
 if(status==='suspended')match.moderation='suspended';
 if(status==='domain_requests')match['customDomain.status']='verified';
 if(status==='pending')match.review={$nin:['reviewed','needs_changes']};
 if(status==='reviewed'||status==='needs_changes')match.review=status;
 const [total,rows]=await Promise.all([Store.countDocuments(match),Store.aggregate([{$match:match},{$sort:{createdAt:-1,_id:-1}},{$skip:(page-1)*limit},{$limit:limit},{$project:{owner:1,slug:1,grant:1,'customDomain.host':1,'customDomain.status':1,'profile.name':1,'profile.template':1,'profile.phone':1,'profile.whatsapp':1,'profile.email':1,moderation:1,moderationReason:1,review:1,reviewReason:1,stockUpdatedAt:1,publishedAt:1,version:1,createdAt:1,hasPublished:{$ne:[{$ifNull:['$published',null]},null]},stockCount:{$size:{$ifNull:['$stock',[]]}}}},{$lookup:{from:User.collection.name,localField:'owner',foreignField:'_id',as:'ownerInfo',pipeline:[{$project:{name:1,email:1}}]}}])]);
 res.json({items:rows.map(asStore),total,page,limit});
});
admin.get('/stores/:id',async(req,res)=>{
 const s=await Store.findById(idOf(req)).lean();if(!s)throw fail(404,'Store not found.');
 const owner=await User.findById(s.owner).select('name email role disabledAt revision createdAt').lean();
 const b=await Billing.findOne({storeId:s._id}).select('status tier plan paidUntil -_id').lean();
 res.json({ ...asStore({...s,hasPublished:!!s.published,stockCount:s.stock.length,ownerInfo:owner?[owner]:[]}),automaticDomains,profile:{...s.profile,photo:s.profile?.photoConsent?s.profile.photo:''},owner:owner?asUser(owner):null,billing:b,stock:s.stock.slice(0,2000).map((r:any)=>({medicine:r.medicine,manufacturer:r.manufacturer,generic:r.generic,quantity:r.quantity})),publishedStockUpdatedAt:s.published?.stockUpdatedAt??null});
});
admin.post('/stores/:id/moderation',async(req,res)=>{
 const {version,action,reason}=moderationInput.parse(req.body),id=idOf(req);
 const s=await Store.findById(id).select('moderation review version publishedAt').lean();if(!s)throw fail(404,'Store not found.');
 if((s.version??0)!==version)throw fail(409,'Store changed. Refresh before continuing.');
 const safety=action==='suspend'||action==='restore';
 const field=safety?'moderation':'review';
 const before=safety?s.moderation??'active':s.review??'pending';
 const after=action==='suspend'?'suspended':action==='restore'?'active':action;
 if(before===after)throw fail(409,'This status is already applied.');
 // Atomic moderation and audit: owners cannot race a publication over this version change.
 const result=await Store.updateOne({_id:id,...revisionFilter('version',version)},{$set:{[field]:after,[safety?'moderationReason':'reviewReason']:reason},$inc:{version:1},$push:{adminEvents:{$each:[event(res,action,reason,before,after)],$slice:-500}}});
 if(!result.modifiedCount)throw fail(409,'Store changed. Refresh before continuing.');res.json({ok:true});
});
admin.get('/callbacks',async(req,res)=>{
 const {page,q,status}=pagination.extend({status:z.enum(['all','new','contacted']).default('all')}).parse(req.query);
 const match:Record<string,unknown>={};if(status!=='all')match.status=status;if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{name:regex},{phone:regex}]}
 const [total,rows]=await Promise.all([Callback.countDocuments(match),Callback.find(match).sort({requestedAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).lean()]);
 res.json({items:rows.map(c=>({id:String(c._id),name:c.name,phone:c.phone,status:c.status,requestedAt:c.requestedAt,handledBy:c.handledBy,handledAt:c.handledAt})),total,page,limit});
});
admin.post('/callbacks/:id/contacted',async(req,res)=>{
 const r=await Callback.updateOne({_id:idOf(req),status:'new'},{$set:{status:'contacted',handledBy:res.locals.user.name,handledAt:new Date()}});
 if(!r.modifiedCount)throw fail(409,'This request was already handled. Refresh the list.');res.json({ok:true});
});
admin.get('/plans',async(_req,res)=>{res.json(await getPlanSettings())});
admin.put('/plans',async(req,res)=>{const {revision,tiers,reason}=plansInput.parse(req.body);res.json(await savePlanSettings(revision,tiers,reason,res.locals.user))});
admin.post('/stores/:id/domain',async(req,res)=>{
 const {host,action,reason}=domainInput.parse(req.body),id=idOf(req);
 const s=await Store.findById(id).select('customDomain').lean(),d=s?.customDomain as any;
 if(!d?.host||d.host!==host)throw fail(409,'The domain changed. Refresh before continuing.');
 const note=event(res,action==='activate'?'domain_activated':'domain_removed',reason,`${d.host} (${d.status})`,action==='activate'?`${d.host} (active)`:'none');
 const $push={adminEvents:{$each:[note],$slice:-500}};
 if(action==='remove'){await detachDomain(id,d,{$push});res.json({ok:true});return}
 if(d.status!=='verified')throw fail(409,'Only a domain with confirmed ownership can be activated.');
 const r=await Store.updateOne({_id:id,'customDomain.host':host,'customDomain.status':'verified'},{$set:{'customDomain.status':'active','customDomain.message':''},$push});
 if(!r.modifiedCount)throw fail(409,'The domain changed. Refresh before continuing.');res.json({ok:true});
});
admin.get('/owners',async(req,res)=>{
 const {page,q,status}=pagination.extend({status:z.enum(['all','active','disabled']).default('all')}).parse(req.query);
 const match:Record<string,unknown>={role:{$ne:'superadmin'}};if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{name:regex},{email:regex}]}
 if(status==='active')match.disabledAt=null;if(status==='disabled')match.disabledAt={$ne:null};
 const [total,rows]=await Promise.all([User.countDocuments(match),User.aggregate([{$match:match},{$sort:{createdAt:-1,_id:-1}},{$skip:(page-1)*limit},{$limit:limit},{$project:{name:1,email:1,role:1,disabledAt:1,disableReason:1,revision:1,createdAt:1}},{$lookup:{from:Store.collection.name,localField:'_id',foreignField:'owner',as:'ownerStores',pipeline:[{$project:{'profile.phone':1,'profile.whatsapp':1}}]}}])]);
 res.json({items:rows.map(u=>{const phones=(u.ownerStores??[]).map((s:any)=>s.profile?.phone).filter(Boolean);const whatsapps=(u.ownerStores??[]).map((s:any)=>s.profile?.whatsapp).filter(Boolean);return {...asUser(u),storeCount:(u.ownerStores??[]).length,phone:phones[0]??'',whatsapp:whatsapps[0]??phones[0]??''}}),total,page,limit});
});
admin.post('/owners/:id/status',async(req,res)=>{
 const {revision,action,reason}=accountInput.parse(req.body),id=idOf(req);
 const u=await User.findOne({_id:id,role:{$ne:'superadmin'}}).select('disabledAt revision role').lean();if(!u)throw fail(404,'Owner account not found.');
 if((u.revision??0)!==revision)throw fail(409,'Account changed. Refresh before continuing.');
 const before=u.disabledAt?'disabled':'active',after=action==='disable'?'disabled':'active';if(before===after)throw fail(409,'This status is already applied.');
 // Do not alter published health information when disabling dashboard access.
 const result=await User.updateOne({_id:id,role:{$ne:'superadmin'},...revisionFilter('revision',revision)},{$set:{disabledAt:action==='disable'?new Date():null,disableReason:reason},$inc:{revision:1},$push:{adminEvents:{$each:[event(res,action,reason,before,after)],$slice:-500}}});
 if(!result.modifiedCount)throw fail(409,'Account changed. Refresh before continuing.');
 if(action==='disable'){try{await Session.deleteMany({userId:id})}catch{console.error('Session cleanup pending; account revision invalidates previous tokens.')}}
 res.json({ok:true});
});
admin.get('/billing',async(req,res)=>{
 const {page,q,status}=pagination.extend({status:z.enum(['all','active','grace','expired','uncertain','failed_webhook']).default('all')}).parse(req.query);
 if(status==='failed_webhook'){
  const match:Record<string,unknown>={outcome:'failed'};
  const [total,rows]=await Promise.all([BillingAudit.countDocuments(match),BillingAudit.find(match).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).lean()]);
  res.json({items:rows.map((r:any)=>({id:String(r._id),storeId:String(r.storeId),providerId:r.providerId,event:r.event,status:r.status,error:r.error??'',createdAt:r.createdAt})),total,page,limit});return;
 }
 const now=new Date(),graceCutoff=new Date(Date.now()-billingGraceDays*86400000);
 const match:Record<string,unknown>={};
 if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{providerId:regex},{tier:regex},{plan:regex},{status:regex}]}
 if(status==='active')match.paidUntil={$gt:now};
 if(status==='grace')match.paidUntil=billingGraceDays>0?{$lte:now,$gt:graceCutoff}:{$in:[]};
 if(status==='expired')match.paidUntil={$lte:graceCutoff};
 if(status==='uncertain')match.status={$in:['creating','uncertain']};
 const [total,rows]=await Promise.all([Billing.countDocuments(match),Billing.aggregate([{$match:match},{$sort:{updatedAt:-1,_id:-1}},{$skip:(page-1)*limit},{$limit:limit},{$lookup:{from:Store.collection.name,localField:'storeId',foreignField:'_id',as:'store',pipeline:[{$project:{slug:1,'profile.name':1}}]}},{$lookup:{from:User.collection.name,localField:'owner',foreignField:'_id',as:'ownerInfo',pipeline:[{$project:{name:1,email:1}}]}}])]);
 res.json({items:rows.map((b:any)=>({id:String(b._id),storeId:String(b.storeId),storeName:b.store?.[0]?.profile?.name??'Unknown',storeSlug:b.store?.[0]?.slug??'',ownerName:b.ownerInfo?.[0]?.name??'Unknown',ownerEmail:b.ownerInfo?.[0]?.email??'',tier:b.tier??null,amount:b.amount??null,pendingTier:b.pendingTier??null,plan:b.plan,pendingPlan:b.pendingPlan??null,status:b.status,providerId:b.providerId??null,attempt:b.attempt,paidUntil:b.paidUntil??null,paidCount:b.paidCount??0,cancelRequested:!!b.cancelRequested,accessState:subscriptionAccess(b.paidUntil,billingGraceDays).state,updatedAt:b.updatedAt})),total,page,limit});
});
admin.post('/billing/:storeId/reconcile',async(req,res)=>{
 const storeId=String(req.params.storeId);
 if(!/^[0-9a-f]{24}$/i.test(storeId))throw fail(404,'Store not found.');
 const {providerId}=z.object({providerId:z.string().regex(/^sub_[A-Za-z0-9]+$/).optional()}).strict().parse(req.body??{});
 const b=await Billing.findOne({storeId:new mongoose.Types.ObjectId(storeId)}).lean();
 if(!b)throw fail(404,'Billing record not found.');
 const target=providerId??b.providerId;
 if(!target)throw fail(400,'Provide a Razorpay subscription ID (sub_...) to reconcile an uncertain record.');
 const next=await reconcileSubscription(target,b.attempt);
 if(!next)throw fail(404,'No matching billing record found.');
 res.json({ok:true,status:next.status,paidUntil:next.paidUntil});
});
admin.post('/stores/:id/grant',async(req,res)=>{
 const {tier,until,reason}=grantInput.parse(req.body),id=idOf(req);
 const s=await Store.findById(id).select('grant profile.template version').lean();if(!s)throw fail(404,'Store not found.');
 const before=s.grant?.tier?`${s.grant.tier} until ${s.grant.until}`:'none';
 if(tier==='none'){
  await Store.updateOne({_id:id},{$unset:{grant:1},$inc:{version:1},$push:{adminEvents:{$each:[event(res,'grant_removed',reason,before,'none')],$slice:-500}}});
  res.json({ok:true});return;
 }
 const untilDate=until?new Date(until+'T23:59:59+05:30'):new Date(Date.now()+30*86400000);
 if(Number.isNaN(untilDate.getTime())||untilDate.getTime()<=Date.now())throw fail(400,'Choose a future expiry date.');
 const grant={tier,until:untilDate};
 await Store.updateOne({_id:id},{$set:{grant,'profile.template':tier},$inc:{version:1},$push:{adminEvents:{$each:[event(res,'grant_set',reason,before,`${tier} until ${untilDate.toISOString().slice(0,10)}`)],$slice:-500}}});
 res.json({ok:true,grant});
});
admin.post('/stores/:id/unpublish',async(req,res)=>{
 const {reason}=reasonOnly.parse(req.body),id=idOf(req);
 const s=await Store.findById(id).select('published').lean();if(!s)throw fail(404,'Store not found.');
 if(!s.published)throw fail(409,'Store is already unpublished.');
 await Store.updateOne({_id:id},{$set:{published:null},$inc:{version:1},$push:{adminEvents:{$each:[event(res,'force_unpublish',reason,'published','draft')],$slice:-500}}});
 res.json({ok:true});
});
admin.delete('/stores/:id',async(req,res)=>{
 const id=idOf(req);
 const s=await Store.findById(id).select('slug profile.name customDomain').lean();if(!s)throw fail(404,'Store not found.');
 const d=s.customDomain as any;
 if(d?.host){try{await detachDomain(id,d,{})}catch{/* proceed */}}
 await Promise.all([Store.deleteOne({_id:id}),Billing.deleteMany({storeId:id}),BillingAudit.deleteMany({storeId:id}),Invoice.deleteMany({storeId:id}),Visit.deleteMany({storeId:id}),StockAlert.deleteMany({storeId:id})]);
 res.json({ok:true,deleted:s.slug});
});
admin.post('/owners/:id/revoke-sessions',async(req,res)=>{
 const {reason}=reasonOnly.parse(req.body),id=idOf(req);
 const u=await User.findOne({_id:id,role:{$ne:'superadmin'}}).select('_id').lean();if(!u)throw fail(404,'Owner account not found.');
 await User.updateOne({_id:id},{$inc:{revision:1},$push:{adminEvents:{$each:[event(res,'revoke_sessions',reason,'active_sessions','revoked')],$slice:-500}}});
 const del=await Session.deleteMany({userId:id});
 res.json({ok:true,revoked:del.deletedCount??0});
});
admin.get('/invoices',async(req,res)=>{
 const {page,q}=pagination.parse(req.query);
 const match:Record<string,unknown>={};
 if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{number:regex},{providerId:regex},{'data.customer.name':regex},{'data.customer.email':regex},{'data.customer.gstin':regex}]}
 const [total,rows,rev]=await Promise.all([Invoice.countDocuments(match),Invoice.find(match).sort({issuedAt:-1,seq:-1}).skip((page-1)*limit).limit(limit).lean(),Invoice.aggregate([{$match:{fy:/^\d/}},{$group:{_id:null,total:{$sum:'$data.total'},count:{$sum:1}}}])]);
 res.json({items:rows.map((i:any)=>({id:String(i._id),number:i.number,fy:i.fy,storeId:String(i.storeId),storeName:i.data?.customer?.name??'',customerEmail:i.data?.customer?.email??'',gstin:i.data?.customer?.gstin??'',description:i.data?.item?.description??'',total:i.data?.total??0,issuedAt:i.issuedAt,emailedAt:i.emailedAt??null,providerId:i.providerId})),total,page,limit,summary:{revenuePaise:rev[0]?.total??0,count:rev[0]?.count??0}});
});
admin.get('/export/:kind',async(req,res)=>{
 const kind=String(req.params.kind);
 let csv='';
 if(kind==='stores'){
  const rows=await Store.find().sort({createdAt:-1}).limit(5000).lean() as any[];
  csv=toCsv(['Store ID','Name','Slug','Template','Published','Moderation','Review','Licence','Phone','Stock Count','Created'],rows.map(s=>[s._id,s.profile?.name,s.slug,s.profile?.template??'',s.published?'yes':'no',s.moderation,s.review,s.profile?.licenseNumber,s.profile?.phone,(s.stock??[]).length,s.createdAt?.toISOString()??'']));
 }else if(kind==='owners'){
  const [rows,stores]=await Promise.all([User.find({role:{$ne:'superadmin'}}).sort({createdAt:-1}).limit(5000).lean() as Promise<any[]>,Store.find().select('owner profile.phone profile.whatsapp').lean() as Promise<any[]>]);
  const byOwner=new Map<string,{phone:string;whatsapp:string;count:number}>();
  for(const s of stores){const k=String(s.owner),cur=byOwner.get(k)??{phone:'',whatsapp:'',count:0};cur.count++;if(!cur.phone&&s.profile?.phone)cur.phone=s.profile.phone;if(!cur.whatsapp&&s.profile?.whatsapp)cur.whatsapp=s.profile.whatsapp;byOwner.set(k,cur)}
  csv=toCsv(['User ID','Name','Email','Phone','WhatsApp','Stores','Status','Disable Reason','Joined'],rows.map(u=>{const c=byOwner.get(String(u._id));return [u._id,u.name,u.email,c?.phone??'',c?.whatsapp??'',c?.count??0,u.disabledAt?'disabled':'active',u.disableReason??'',u.createdAt?.toISOString()??'']}));
 }else if(kind==='subscriptions'){
  const rows=await Billing.find().sort({updatedAt:-1}).limit(5000).lean() as any[];
  csv=toCsv(['Store ID','Provider ID','Tier','Plan','Amount (INR)','Status','Paid Until','Paid Count','Cancel Requested'],rows.map(b=>[b.storeId,b.providerId??'',b.tier??'',b.plan,b.amount?b.amount/100:'',b.status,b.paidUntil?.toISOString()??'',b.paidCount??0,b.cancelRequested?'yes':'no']));
 }else if(kind==='invoices'){
  const rows=await Invoice.find().sort({issuedAt:-1}).limit(5000).lean() as any[];
  csv=toCsv(['Invoice Number','FY','Customer','Email','GSTIN','Total (INR)','Issued At','Emailed At','Provider ID'],rows.map(i=>[i.number,i.fy,i.data?.customer?.name??'',i.data?.customer?.email??'',i.data?.customer?.gstin??'',((i.data?.total??0)/100).toFixed(2),i.issuedAt?.toISOString()??'',i.emailedAt?.toISOString()??'',i.providerId]));
 }else throw fail(404,'Unknown export type.');
 res.setHeader('Content-Type','text/csv; charset=utf-8');
 res.setHeader('Content-Disposition',`attachment; filename="urbexon-${kind}-${new Date().toISOString().slice(0,10)}.csv"`);
 res.send(csv);
});
admin.get('/audit',async(req,res)=>{
 const {page,q}=pagination.parse(req.query);const match=q?{action:new RegExp(escapeRegex(q),'i')}:{};
 const pipeline=(kind:string,name:string)=>[{$unwind:'$adminEvents'},{$project:{entityKind:{$literal:kind},entityId:'$_id',entityName:name,action:'$adminEvents.action',reason:'$adminEvents.reason',actorName:'$adminEvents.actorName',before:'$adminEvents.before',after:'$adminEvents.after',at:'$adminEvents.at',eventId:'$adminEvents._id',_id:0}}];
 const rows=await Store.aggregate([...pipeline('store','$profile.name'),{$unionWith:{coll:User.collection.name,pipeline:pipeline('owner','$name')}},{$unionWith:{coll:PlanSettings.collection.name,pipeline:pipeline('settings','$name')}},{$match:match},{$sort:{at:-1,eventId:-1}},{$facet:{items:[{$skip:(page-1)*limit},{$limit:limit}],count:[{$count:'total'}]}}] as any[]);
 res.json({items:rows[0]?.items??[],total:rows[0]?.count?.[0]?.total??0,page,limit});
});
export default admin;

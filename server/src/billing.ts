import {randomUUID} from 'node:crypto';
import type {Request,Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Billing,BillingAudit,Store} from './models.js';
import {gstBreakup,hasPaidAccess,knownStatuses,paidThrough,safeCheckoutUrl,subscriptionAccess,terminal,validWebhook} from './billing-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const planKey=z.enum(['monthly','annual']);
type PlanKey=z.infer<typeof planKey>;
const positiveInt=(v:string|undefined,fallback:number)=>{const n=Number(v??fallback);if(!Number.isSafeInteger(n)||n<=0)throw new Error('Invalid billing amount');return n};
const plans={
 monthly:{label:'Monthly',amount:positiveInt(process.env.BILLING_MONTHLY_PAISE,29900),period:'monthly',interval:1,totalCount:12,id:process.env.RAZORPAY_MONTHLY_PLAN_ID??''},
 annual:{label:'Annual',amount:positiveInt(process.env.BILLING_ANNUAL_PAISE,299900),period:'yearly',interval:1,totalCount:3,id:process.env.RAZORPAY_ANNUAL_PLAN_ID??''}
} as const;
const enabled=process.env.BILLING_ENABLED==='true';
export const billingRequired=process.env.BILLING_REQUIRED==='true';
export const billingGraceDays=Math.max(0,Math.min(60,Math.floor(Number(process.env.BILLING_GRACE_DAYS??7)||0)));
export const billingAutoUnpublish=process.env.BILLING_AUTO_UNPUBLISH==='true';
const gstPercent=Math.max(0,Math.min(50,Number(process.env.BILLING_GST_PERCENT??18)||0));
const legalName=(process.env.BILLING_LEGAL_NAME??'Urbexon Software Solutions LLP').trim();
const legalGstin=(process.env.BILLING_GSTIN??'').trim();
const keyId=process.env.RAZORPAY_KEY_ID??'',secret=process.env.RAZORPAY_KEY_SECRET??'',webhookSecret=process.env.RAZORPAY_WEBHOOK_SECRET??'';
const ready=enabled&&!!keyId&&!!secret&&!!webhookSecret&&Object.values(plans).every(p=>/^plan_[A-Za-z0-9]+$/.test(p.id));
export function assertBillingConfig(){if((enabled||billingRequired)&&!ready)throw new Error('Billing enabled/required but Razorpay secrets or plan IDs are missing.');if(billingRequired&&!enabled)throw new Error('Enable billing before requiring payment.');if(enabled&&process.env.NODE_ENV==='production'&&!keyId.startsWith('rzp_live_')&&process.env.ALLOW_RAZORPAY_TEST_IN_PRODUCTION!=='true')throw new Error('Production billing requires live credentials. Override only for isolated staging.')}
export const billingConfig=()=>({enabled:ready,required:billingRequired,testMode:keyId.startsWith('rzp_test_'),graceDays:billingGraceDays,autoUnpublish:billingAutoUnpublish,gstPercent,plans:Object.entries(plans).map(([key,p])=>({key,label:p.label,amount:p.amount,period:p.period,totalCount:p.totalCount,currency:'INR'}))});
type Remote={id:string;plan_id:string;status:string;paid_count:number;current_end:number|null;quantity:number;short_url?:string|null;notes?:Record<string,string>};
const remoteSchema=z.object({id:z.string().regex(/^sub_[A-Za-z0-9]+$/),plan_id:z.string(),status:z.string().refine(x=>knownStatuses.has(x)&&!['creating','uncertain'].includes(x)),paid_count:z.number().int().nonnegative(),current_end:z.number().int().positive().nullable().optional().transform(x=>x??null),quantity:z.number().int().positive(),short_url:z.string().nullable().optional(),notes:z.record(z.string()).optional()}).passthrough();
async function provider<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 if(!ready)throw fail(503,'Subscription billing is not configured.');
 let r:globalThis.Response;
 try{r=await fetch('https://api.razorpay.com/v1'+path,{method,headers:{Authorization:'Basic '+Buffer.from(keyId+':'+secret).toString('base64'),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)})}catch{throw fail(503,'Payment gateway unavailable. Try again later.')}
 if(!r.ok)throw fail(502,'Payment gateway could not complete this request. Check billing status before retrying.');
 return await r.json() as T;
}
const validateRemote=(raw:unknown,planId:string):Remote=>{const r=remoteSchema.parse(raw);if(r.plan_id!==planId||r.quantity!==1)throw fail(409,'Gateway subscription does not match this plan. Contact support.');return r};
const summary=(b:any)=>{if(!b)return null;const access=subscriptionAccess(b.paidUntil,billingGraceDays);return {plan:b.plan,pendingPlan:b.pendingPlan??null,pendingPlanEffectiveAt:b.pendingPlanEffectiveAt??null,status:b.status,paidUntil:b.paidUntil,paidCount:b.paidCount,cancelRequested:b.cancelRequested,checkoutUrl:b.status==='created'?safeCheckoutUrl(b.checkoutUrl):null,active:hasPaidAccess(b.paidUntil),accessState:access.state,daysRemaining:access.daysRemaining,graceEndsAt:access.graceEndsAt,updatedAt:b.updatedAt}};
async function requireOwned(req:Request,res:Response){const id=String(req.params.id);if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');const s=await Store.findOne({_id:id,owner:res.locals.user._id}).select('_id owner').lean();if(!s)throw fail(404,'Store not found.');return s}
export async function assertCanPublish(store:any){if(!billingRequired||store.published)return;const b=await Billing.findOne({storeId:store._id}).lean();if(!hasPaidAccess(b?.paidUntil))throw fail(402,'Choose a paid subscription before launching or relaunching this website.');}
export async function isPublicBillingAllowed(storeId:mongoose.Types.ObjectId){
 if(!billingRequired||!billingAutoUnpublish)return true;
 const b=await Billing.findOne({storeId}).select('paidUntil').lean();
 return subscriptionAccess(b?.paidUntil,billingGraceDays).allowedWithGrace;
}
// Optimistic revision check prevents a stale provider response from overwriting a newer observation.
export async function reconcileSubscription(providerId:string,attemptHint?:string){
 for(let n=0;n<4;n++){
  const old=await Billing.findOne(attemptHint?{$or:[{providerId},{attempt:attemptHint,status:{$in:['creating','uncertain']}}]}:{providerId}).lean();
  if(!old)return null;
  const r=validateRemote(await provider('/subscriptions/'+encodeURIComponent(providerId)),old.planId);
  if(r.id!==providerId||r.notes?.urbexon_attempt!==old.attempt||r.notes?.urbexon_store!==String(old.storeId))throw fail(409,'Subscription ownership could not be verified.');
  if(old.providerId&&old.providerId!==providerId)throw fail(409,'A different subscription is already assigned.');
  const paidUntil=paidThrough(old.paidUntil??null,r,old.creditedCount);
  const creditedCount=(paidUntil?.getTime()??0)>(old.paidUntil?.getTime()??0)?r.paid_count:old.creditedCount;
  const next=await Billing.findOneAndUpdate({_id:old._id,attempt:old.attempt,revision:old.revision},{$set:{providerId,status:r.status,checkoutUrl:safeCheckoutUrl(r.short_url)||old.checkoutUrl,paidUntil,creditedCount,paidCount:Math.max(old.paidCount,r.paid_count),cancelRequested:terminal.has(r.status)?false:old.cancelRequested},$inc:{revision:1}},{new:true}).lean();
  if(next)return next;
 }
 throw fail(409,'Subscription changed during refresh. Retry.');
}
export async function getBilling(req:Request,res:Response){const s=await requireOwned(req,res);res.json({config:billingConfig(),billing:summary(await Billing.findOne({storeId:s._id}).lean())})}
export async function refreshBilling(req:Request,res:Response){const s=await requireOwned(req,res);const b=await Billing.findOne({storeId:s._id}).lean();const result=b?.providerId?await reconcileSubscription(b.providerId):b;res.json({config:billingConfig(),billing:summary(result)})}
export async function createBilling(req:Request,res:Response){
 if(!ready)throw fail(503,'Payment gateway is not configured.');
 const s=await requireOwned(req,res),{plan}=z.object({plan:planKey}).strict().parse(req.body);
 const p=plans[plan as PlanKey];
 const current=await Billing.findOne({storeId:s._id}).lean();
 if(current&&(!terminal.has(current.status)||hasPaidAccess(current.paidUntil))){
  if(current.plan===plan&&current.status==='created'&&safeCheckoutUrl(current.checkoutUrl)){res.json({config:billingConfig(),billing:summary(current)});return}
  throw fail(409,'A subscription already exists or is being reconciled. Refresh billing or contact support before creating another.');
 }
 // Check the real Razorpay plan against the exact server-defined price and billing interval.
 const planData=z.object({id:z.string(),period:z.string(),interval:z.number(),item:z.object({amount:z.number(),currency:z.string()})}).passthrough().parse(await provider('/plans/'+encodeURIComponent(p.id)));
 if(planData.id!==p.id||planData.period!==p.period||planData.interval!==p.interval||planData.item.amount!==p.amount||planData.item.currency!=='INR')throw fail(503,'Payment plan configuration mismatch. Contact support.');
 const attempt=randomUUID();
 let claimed;
 try{
  if(current){claimed=await Billing.findOneAndUpdate({_id:current._id,revision:current.revision,status:{$in:[...terminal]},$or:[{paidUntil:null},{paidUntil:{$lte:new Date()}}]},{$set:{plan,planId:p.id,attempt,status:'creating',checkoutUrl:null,paidUntil:null,paidCount:0,creditedCount:0,cancelRequested:false},$unset:{providerId:1},$inc:{revision:1}},{new:true}).lean()}
  else claimed=await Billing.create({storeId:s._id,owner:s.owner,plan,planId:p.id,attempt,status:'creating'});
 }catch(e:any){if(e?.code===11000)throw fail(409,'A subscription is already being created. Refresh billing.');throw e}
 if(!claimed)throw fail(409,'Billing changed. Refresh before continuing.');
 try{
  const r=validateRemote(await provider('/subscriptions','POST',{plan_id:p.id,total_count:p.totalCount,quantity:1,customer_notify:0,expire_by:Math.floor(Date.now()/1000)+86400,notes:{urbexon_store:String(s._id),urbexon_attempt:attempt},notify_info:{notify_email:res.locals.user.email}}),p.id);
  if(r.notes?.urbexon_attempt!==attempt||r.notes?.urbexon_store!==String(s._id))throw fail(502,'Gateway ownership confirmation missing.');
  const next=await Billing.findOneAndUpdate({storeId:s._id,attempt,status:{$in:['creating','uncertain']}},{$set:{providerId:r.id,status:r.status,checkoutUrl:safeCheckoutUrl(r.short_url),paidCount:r.paid_count,paidUntil:paidThrough(null,r),creditedCount:paidThrough(null,r)?r.paid_count:0},$inc:{revision:1}},{new:true}).lean();
  const result=next??await Billing.findOne({storeId:s._id,attempt}).lean();
  if(!result)throw fail(409,'Billing changed. Refresh status.');
  res.json({config:billingConfig(),billing:summary(result)});
 }catch(e){
  // Do not issue another create after a timeout: the provider may have accepted it.
  await Billing.updateOne({storeId:s._id,attempt,status:'creating'},{$set:{status:'uncertain'},$inc:{revision:1}});
  throw fail(503,'Subscription creation needs verification. Do not retry payment. Refresh status or contact support.');
 }
}
export async function cancelBilling(req:Request,res:Response){
 const s=await requireOwned(req,res),b=await Billing.findOne({storeId:s._id}).lean();if(!b?.providerId)throw fail(409,'No gateway subscription is available to cancel.');
 if(terminal.has(b.status)){res.json({config:billingConfig(),billing:summary(b)});return}
 if(b.cancelRequested){res.json({config:billingConfig(),billing:summary(b)});return}
 // Cancel only after explicit owner request. Pending authorization is cancelled immediately.
 const cancelAtCycleEnd=hasPaidAccess(b.paidUntil)?1:0;
 const r=validateRemote(await provider('/subscriptions/'+encodeURIComponent(b.providerId)+'/cancel','POST',{cancel_at_cycle_end:cancelAtCycleEnd}),b.planId);
 if(r.id!==b.providerId)throw fail(409,'Unexpected gateway subscription.');
 await Billing.updateOne({_id:b._id,attempt:b.attempt},{$set:{cancelRequested:!terminal.has(r.status)},$inc:{revision:1}});
 const next=await reconcileSubscription(b.providerId);res.json({config:billingConfig(),billing:summary(next)})
}
export async function handleWebhook(req:Request,res:Response){
 if(!ready){res.status(503).json({error:'Billing not configured.'});return}
 if(!Buffer.isBuffer(req.body)||!validWebhook(req.body,req.get('x-razorpay-signature'),webhookSecret)){res.status(401).json({error:'Invalid webhook signature.'});return}
 let event:any;try{event=JSON.parse(req.body.toString('utf8'))}catch{res.status(400).json({error:'Invalid webhook payload.'});return}
 const eventType=String(event?.event??''),id=event?.payload?.subscription?.entity?.id,attempt=event?.payload?.subscription?.entity?.notes?.urbexon_attempt,eventId=req.get('x-razorpay-event-id');
 if(!eventType.startsWith('subscription.')||typeof id!=='string'||!/^sub_[A-Za-z0-9]+$/.test(id)){res.json({received:true});return}
 if(!eventId||eventId.length>200){res.status(400).json({error:'Missing event ID.'});return}
 if(await BillingAudit.exists({eventId,outcome:{$ne:'failed'}})){res.json({received:true});return}
 try{
  const b=await reconcileSubscription(id,typeof attempt==='string'?attempt:undefined);
  if(b){
   await BillingAudit.updateOne({eventId},{$set:{storeId:b.storeId,providerId:id,event:eventType.slice(0,100),status:b.status,paidUntil:b.paidUntil,outcome:'processed',error:''}},{upsert:true});
  }
  res.json({received:true});
 }catch(e:any){
  const existing=await Billing.findOne({providerId:id}).select('storeId status paidUntil').lean();
  if(existing){
   await BillingAudit.updateOne({eventId},{$set:{storeId:existing.storeId,providerId:id,event:eventType.slice(0,100),status:existing.status,paidUntil:existing.paidUntil,outcome:'failed',error:String(e?.message??'Reconcile failed').slice(0,250)}},{upsert:true}).catch(()=>{});
  }
  throw e;
 }
}
export async function changePlan(req:Request,res:Response){
 if(!ready)throw fail(503,'Payment gateway is not configured.');
 const s=await requireOwned(req,res),{plan}=z.object({plan:planKey}).strict().parse(req.body);
 const b=await Billing.findOne({storeId:s._id}).lean();
 if(!b||!b.providerId||terminal.has(b.status))throw fail(409,'No active subscription is available to switch plans.');
 if(b.plan===plan&&!b.pendingPlan){res.json({config:billingConfig(),billing:summary(b)});return}
 if(b.cancelRequested)throw fail(409,'Cannot change plans while cancellation is pending.');
 const p=plans[plan as PlanKey];
 const planData=z.object({id:z.string(),period:z.string(),interval:z.number(),item:z.object({amount:z.number(),currency:z.string()})}).passthrough().parse(await provider('/plans/'+encodeURIComponent(p.id)));
 if(planData.id!==p.id||planData.period!==p.period||planData.interval!==p.interval||planData.item.amount!==p.amount||planData.item.currency!=='INR')throw fail(503,'Payment plan configuration mismatch. Contact support.');
 await provider('/subscriptions/'+encodeURIComponent(b.providerId),'PATCH',{plan_id:p.id,remaining_count:p.totalCount,schedule_change_at:'cycle_end'});
 const next=await Billing.findOneAndUpdate({_id:b._id,attempt:b.attempt,revision:b.revision},{$set:{pendingPlan:plan===b.plan?null:plan,pendingPlanEffectiveAt:plan===b.plan?null:(b.paidUntil??null)},$inc:{revision:1}},{new:true}).lean();
 if(!next)throw fail(409,'Subscription changed during plan switch. Refresh and retry.');
 res.json({config:billingConfig(),billing:summary(next)});
}
export async function getBillingReceipt(req:Request,res:Response){
 const id=String(req.params.id);
 if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');
 const s=await Store.findOne({_id:id,owner:res.locals.user._id}).lean();
 if(!s)throw fail(404,'Store not found.');
 const b=await Billing.findOne({storeId:s._id}).lean();
 if(!b||b.paidCount<1)throw fail(404,'No verified paid cycle is available for a receipt yet.');
 const p=plans[b.plan as PlanKey];
 const tax=gstBreakup(p.amount,gstPercent);
 const receiptNumber='URB-'+String(s._id).slice(-6).toUpperCase()+'-'+String(b.paidCount).padStart(3,'0');
 res.json({
  receiptNumber,
  issuedAt:new Date().toISOString(),
  merchant:{name:legalName,gstin:legalGstin||null},
  customer:{ownerName:res.locals.user.name,ownerEmail:res.locals.user.email,storeName:s.profile?.name??'',slug:s.slug,licenseNumber:s.profile?.licenseNumber??'',address:s.profile?.address??''},
  subscription:{providerId:b.providerId??null,plan:b.plan,planLabel:p.label,period:p.period,paidCount:b.paidCount,paidUntil:b.paidUntil,status:b.status},
  amounts:{currency:'INR',totalPaise:tax.totalPaise,basePaise:tax.basePaise,gstPaise:tax.gstPaise,gstPercent:tax.gstPercent}
 });
}
export async function listBillingHistory(req:Request,res:Response){const s=await requireOwned(req,res);const events=await BillingAudit.find({storeId:s._id}).sort({createdAt:-1}).limit(30).select('event status paidUntil outcome error createdAt -_id').lean();res.json(events)}

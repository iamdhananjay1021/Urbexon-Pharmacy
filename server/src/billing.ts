import {randomUUID} from 'node:crypto';
import type {Request,Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Billing,BillingAudit,GatewayPlan,Store} from './models.js';
import {isTier,tierCovers,tierIds,tierNames,type Cycle,type TierId} from './plans-core.js';
import {getPlanSettings,publicTiers} from './plans.js';
import {ensureInvoices,invoicesOf,invoiceSetupProblem} from './invoices.js';
import {states} from './invoice-core.js';
import {hasPaidAccess,knownStatuses,paidThrough,safeCheckoutUrl,subscriptionAccess,terminal,validWebhook} from './billing-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const planChoice=z.object({tier:z.enum(tierIds),plan:z.enum(['monthly','annual']),amount:z.number().int().positive()}).strict();
const cycleInfo={monthly:{label:'Monthly',period:'monthly',totalCount:12},annual:{label:'Annual',period:'yearly',totalCount:3}} as const;
const enabled=process.env.BILLING_ENABLED==='true';
export const billingRequired=process.env.BILLING_REQUIRED==='true';
export const billingGraceDays=Math.max(0,Math.min(60,Math.floor(Number(process.env.BILLING_GRACE_DAYS??7)||0)));
export const billingAutoUnpublish=process.env.BILLING_AUTO_UNPUBLISH==='true';
const gstPercent=Math.max(0,Math.min(50,Number(process.env.BILLING_GST_PERCENT??18)||0));
const keyId=process.env.RAZORPAY_KEY_ID??'',secret=process.env.RAZORPAY_KEY_SECRET??'',webhookSecret=process.env.RAZORPAY_WEBHOOK_SECRET??'';
const ready=enabled&&!!keyId&&!!secret&&!!webhookSecret;
const testKeys=keyId.startsWith('rzp_test_');
// Test and live payments may share a database. A record from the other mode never counts.
const sameMode=(b:any)=>b?.testMode==null||b.testMode===testKeys;
const current_=(b:any)=>b&&sameMode(b)?b:null;
export function assertBillingConfig(){if((enabled||billingRequired)&&!ready)throw new Error('Billing enabled/required but Razorpay secrets are missing.');if(billingRequired&&!enabled)throw new Error('Enable billing before requiring payment.');if(enabled&&process.env.NODE_ENV==='production'&&!keyId.startsWith('rzp_live_')&&process.env.ALLOW_RAZORPAY_TEST_IN_PRODUCTION!=='true')throw new Error('Production billing requires live credentials. Override only for isolated staging.')}
export const billingConfig=async()=>({enabled:ready,required:billingRequired,testMode:testKeys,keyId:ready?keyId:null,graceDays:billingGraceDays,autoUnpublish:billingAutoUnpublish,gstPercent,tiers:await publicTiers()});
type Remote={id:string;plan_id:string;status:string;paid_count:number;current_end:number|null;quantity:number;short_url?:string|null;payment_method?:unknown;notes?:Record<string,string>};
const remoteSchema=z.object({id:z.string().regex(/^sub_[A-Za-z0-9]+$/),plan_id:z.string(),status:z.string().refine(x=>knownStatuses.has(x)&&!['creating','uncertain'].includes(x)),paid_count:z.number().int().nonnegative(),current_end:z.number().int().positive().nullable().optional().transform(x=>x??null),quantity:z.number().int().positive(),short_url:z.string().nullable().optional(),notes:z.record(z.string(),z.string()).optional()}).passthrough();
async function provider<T=unknown>(path:string,method='GET',body?:unknown):Promise<T>{
 if(!ready)throw fail(503,'Subscription billing is not configured.');
 let r:globalThis.Response;
 try{r=await fetch('https://api.razorpay.com/v1'+path,{method,headers:{Authorization:'Basic '+Buffer.from(keyId+':'+secret).toString('base64'),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)})}catch{throw fail(503,'Payment gateway unavailable. Try again later.')}
 if(!r.ok)throw fail(502,'Payment gateway could not complete this request. Check billing status before retrying.');
 return await r.json() as T;
}
const validateRemote=(raw:unknown,...planIds:(string|null|undefined)[]):Remote=>{const r=remoteSchema.parse(raw);if(!planIds.includes(r.plan_id)||r.quantity!==1)throw fail(409,'Gateway subscription does not match this plan. Contact support.');return r};
/** Razorpay can change only card subscriptions; UPI and bank mandates have to be bought again. */
const switchable=(method:unknown)=>!method||method==='card';
const noSwitch='A UPI or bank autopay subscription cannot be switched. Cancel the renewal, then choose the new plan after your paid term ends.';
const summary=(b:any)=>{if(!b)return null;const access=subscriptionAccess(b.paidUntil,billingGraceDays);return {subscriptionId:b.status==='created'?b.providerId??null:null,canSwitch:switchable(b.paymentMethod),tier:b.tier??null,plan:b.plan,amount:b.amount??null,pendingTier:b.pendingTier??null,pendingPlan:b.pendingPlan??null,pendingPlanEffectiveAt:b.pendingPlanEffectiveAt??null,status:b.status,paidUntil:b.paidUntil,paidCount:b.paidCount,cancelRequested:b.cancelRequested,checkoutUrl:b.status==='created'?safeCheckoutUrl(b.checkoutUrl):null,active:hasPaidAccess(b.paidUntil),accessState:access.state,daysRemaining:access.daysRemaining,graceEndsAt:access.graceEndsAt,updatedAt:b.updatedAt}};
async function requireOwned(req:Request,res:Response){const id=String(req.params.id);if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');const s=await Store.findOne({_id:id,owner:res.locals.user._id}).select('_id owner').lean();if(!s)throw fail(404,'Store not found.');return s}
/** A free plan given by the super-admin. It counts like a paid term that ends at `until`. */
export const grantOf=(grant:any):{tier:TierId;until:Date}|null=>{const until=new Date(grant?.until??NaN);return grant&&isTier(grant.tier)&&Number.isFinite(until.getTime())?{tier:grant.tier,until}:null};
const activeGrant=(grant:any)=>{const g=grantOf(grant);return g&&subscriptionAccess(g.until,billingGraceDays).allowedWithGrace?{tier:g.tier,until:g.until}:null};
const respond=async(b:any,storeId:unknown)=>{const st=await Store.findById(storeId).select('grant profile.template').lean() as any;return {config:await billingConfig(),billing:summary(current_(b)),grant:activeGrant(st?.grant),storeTemplate:st?.profile?.template??null}};
const highest=(tiers:TierId[]):TierId|null=>tiers.sort((a,b)=>tierIds.indexOf(b)-tierIds.indexOf(a))[0]??null;
/** The best plan a pharmacy holds now, from its subscription or a free grant. */
async function entitlement(storeId:any){
 const [b,s]=await Promise.all([Billing.findOne({storeId}).lean() as Promise<any>,Store.findById(storeId).select('grant').lean() as Promise<any>]);
 // Subscriptions sold before separate plans existed included every design, so they count as Premium.
 const sources:{tier:TierId;until:Date|null}[]=current_(b)?[{tier:isTier(b.tier)?b.tier:'premium',until:b.paidUntil??null}]:[];
 const grant=grantOf(s?.grant);if(grant)sources.push(grant);
 return {
  current:highest(sources.filter(x=>hasPaidAccess(x.until)).map(x=>x.tier)),
  withGrace:highest(sources.filter(x=>subscriptionAccess(x.until,billingGraceDays).allowedWithGrace).map(x=>x.tier))
 };
}
export async function assertCanPublish(store:any){
 if(!billingRequired)return;
 const access=await entitlement(store._id);
 if(!store.published&&!access.current)throw fail(402,'Choose a paid subscription before launching or relaunching this website.');
 // A site that went live without a plan, or whose plan has run out, stays as it is but takes no more updates.
 if(store.published&&!access.withGrace)throw fail(402,'Choose a paid subscription to publish updates to this website.');
 const template=store.profile?.template??'starter';
 const tier=access.withGrace;
 if(!tier||!tierCovers(tier,template))throw fail(402,`The ${tierNames[isTier(template)?template:'starter']} design needs the ${tierNames[isTier(template)?template:'starter']} plan. Upgrade in Subscription or choose another design in Appearance.`);
}
/** The plan a pharmacy is on. Without enforced billing, the chosen design stands in for it. */
export async function planTier(store:any):Promise<TierId|null>{
 if(!billingRequired){const t=store.published?.profile?.template??store.profile?.template;return isTier(t)?t:'premium'}
 return (await entitlement(store._id)).current;
}
export async function customDomainAllowed(storeId:mongoose.Types.ObjectId):Promise<{allowed:boolean;reason:string}>{
 const own=((await Store.findById(storeId).select('features').lean())?.features as {customDomain?:boolean}|undefined)?.customDomain;
 if(own===true)return {allowed:true,reason:''};
 if(own===false)return {allowed:false,reason:'A custom domain is switched off for this pharmacy. Contact Urbexon support.'};
 if(!billingRequired)return {allowed:true,reason:''};
 const {tiers}=await getPlanSettings(),tier=(await entitlement(storeId)).withGrace;
 if(tier&&tiers[tier].customDomain)return {allowed:true,reason:''};
 const names=tierIds.filter(id=>tiers[id].customDomain).map(id=>tierNames[id]);
 return {allowed:false,reason:names.length?`A custom domain is included with ${names.join(' and ')}. Upgrade in Subscription to connect yours.`:'Custom domains are not available right now.'};
}
export async function isPublicBillingAllowed(storeId:mongoose.Types.ObjectId){
 if(!billingRequired||!billingAutoUnpublish)return true;
 return !!(await entitlement(storeId)).withGrace;
}
// Optimistic revision check prevents a stale provider response from overwriting a newer observation.
export async function reconcileSubscription(providerId:string,attemptHint?:string){
 for(let n=0;n<4;n++){
  const old=await Billing.findOne(attemptHint?{$or:[{providerId},{attempt:attemptHint,status:{$in:['creating','uncertain']}}]}:{providerId}).lean();
  if(!old)return null;
  const r=validateRemote(await provider('/subscriptions/'+encodeURIComponent(providerId)),old.planId,old.pendingPlanId);
  const switched=!!old.pendingPlanId&&r.plan_id===old.pendingPlanId;
  if(r.id!==providerId||r.notes?.urbexon_attempt!==old.attempt||r.notes?.urbexon_store!==String(old.storeId))throw fail(409,'Subscription ownership could not be verified.');
  if(old.providerId&&old.providerId!==providerId)throw fail(409,'A different subscription is already assigned.');
  const paidUntil=paidThrough(old.paidUntil??null,r,old.creditedCount);
  const creditedCount=(paidUntil?.getTime()??0)>(old.paidUntil?.getTime()??0)?r.paid_count:old.creditedCount;
  const next=await Billing.findOneAndUpdate({_id:old._id,attempt:old.attempt,revision:old.revision},{$set:{providerId,status:r.status,checkoutUrl:safeCheckoutUrl(r.short_url)||old.checkoutUrl,paidUntil,creditedCount,paidCount:Math.max(old.paidCount,r.paid_count),paymentMethod:typeof r.payment_method==='string'?r.payment_method:old.paymentMethod??null,cancelRequested:terminal.has(r.status)?false:old.cancelRequested,...(switched?{tier:old.pendingTier,plan:old.pendingPlan,planId:old.pendingPlanId,amount:old.pendingAmount,pendingTier:null,pendingPlan:null,pendingPlanId:null,pendingAmount:null,pendingPlanEffectiveAt:null}:{})},$inc:{revision:1}},{new:true}).lean();
  if(next){
   // Automatically align the store's design template with the newly paid/switched subscription tier.
   if(isTier(next.tier)&&(switched||creditedCount>old.creditedCount)&&hasPaidAccess(next.paidUntil)){
    await Store.updateOne({_id:next.storeId,'profile.template':{$ne:next.tier}},{$set:{'profile.template':next.tier},$inc:{version:1}}).catch(()=>{});
   }
   await ensureInvoices(next);
   return next;
  }
 }
 throw fail(409,'Subscription changed during refresh. Retry.');
}
export async function getBilling(req:Request,res:Response){const s=await requireOwned(req,res);res.json(await respond(await Billing.findOne({storeId:s._id}).lean(),s._id))}
export async function refreshBilling(req:Request,res:Response){const s=await requireOwned(req,res);const b=await Billing.findOne({storeId:s._id}).lean();const result=b?.providerId?await reconcileSubscription(b.providerId):b;res.json(await respond(result,s._id))}
/** Finds the gateway plan for this exact price, creating it the first time the price is sold. */
async function gatewayPlan(tier:TierId,cycle:Cycle,amount:number){
 const key={keyId,tier,cycle,amount},c=cycleInfo[cycle];
 let id=(await GatewayPlan.findOne(key).lean())?.planId;
 const shape=z.object({id:z.string().regex(/^plan_[A-Za-z0-9]+$/),period:z.string(),interval:z.number(),item:z.object({amount:z.number(),currency:z.string()})}).passthrough();
 const p=shape.parse(id?await provider('/plans/'+encodeURIComponent(id)):await provider('/plans','POST',{period:c.period,interval:1,item:{name:`Urbexon Pharmacy ${tierNames[tier]} (${c.label})`,amount,currency:'INR'}}));
 if((id&&p.id!==id)||p.period!==c.period||p.interval!==1||p.item.amount!==amount||p.item.currency!=='INR')throw fail(503,'Payment plan configuration mismatch. Contact support.');
 if(!id){
  // Two first buyers may race; both gateway plans have the same price, so either is valid.
  try{await GatewayPlan.create({...key,planId:p.id})}catch(e:any){if(e?.code!==11000)throw e}
 }
 return p.id;
}
async function chosenPlan(body:unknown){
 const {tier,plan,amount}=planChoice.parse(body),{tiers}=await getPlanSettings();
 // The price the owner agreed to must still be the current price.
 if(tiers[tier][plan]!==amount)throw fail(409,'Plan prices were updated. Refresh to see the current price.');
 return {tier,plan,amount,totalCount:cycleInfo[plan].totalCount};
}
export async function createBilling(req:Request,res:Response){
 if(!ready)throw fail(503,'Payment gateway is not configured.');
 const s=await requireOwned(req,res),{tier,plan,amount,totalCount}=await chosenPlan(req.body);
 let current=await Billing.findOne({storeId:s._id}).lean() as any;
 // An unfinished checkout expires at the gateway without telling us; ask before reusing its link.
 if(current&&sameMode(current)&&current.status==='created'&&current.providerId)current=await reconcileSubscription(current.providerId);
 if(current&&sameMode(current)&&(!terminal.has(current.status)||hasPaidAccess(current.paidUntil))){
  if(current.tier===tier&&current.plan===plan&&current.amount===amount&&current.status==='created'&&safeCheckoutUrl(current.checkoutUrl)){res.json(await respond(current,s._id));return}
  throw fail(409,current.status==='created'?'A payment for another plan is waiting. Cancel that subscription first, then choose again.':'A subscription already exists or is being reconciled. Refresh billing or contact support before creating another.');
 }
 const planId=await gatewayPlan(tier,plan,amount);
 const attempt=randomUUID();
 let claimed;
 try{
  if(current){claimed=await Billing.findOneAndUpdate({_id:current._id,revision:current.revision,...(sameMode(current)?{status:{$in:[...terminal]},$or:[{paidUntil:null},{paidUntil:{$lte:new Date()}}]}:{})},{$set:{tier,plan,planId,amount,pendingTier:null,pendingPlan:null,pendingPlanId:null,pendingAmount:null,pendingPlanEffectiveAt:null,attempt,status:'creating',checkoutUrl:null,paidUntil:null,paidCount:0,creditedCount:0,cancelRequested:false,paymentMethod:null,testMode:testKeys},$unset:{providerId:1},$inc:{revision:1}},{new:true}).lean()}
  else claimed=await Billing.create({storeId:s._id,owner:s.owner,tier,plan,planId,amount,attempt,status:'creating',testMode:testKeys});
 }catch(e:any){if(e?.code===11000)throw fail(409,'A subscription is already being created. Refresh billing.');throw e}
 if(!claimed)throw fail(409,'Billing changed. Refresh before continuing.');
 try{
  const r=validateRemote(await provider('/subscriptions','POST',{plan_id:planId,total_count:totalCount,quantity:1,customer_notify:0,expire_by:Math.floor(Date.now()/1000)+86400,notes:{urbexon_store:String(s._id),urbexon_attempt:attempt},notify_info:{notify_email:res.locals.user.email}}),planId);
  if(r.notes?.urbexon_attempt!==attempt||r.notes?.urbexon_store!==String(s._id))throw fail(502,'Gateway ownership confirmation missing.');
  const next=await Billing.findOneAndUpdate({storeId:s._id,attempt,status:{$in:['creating','uncertain']}},{$set:{providerId:r.id,status:r.status,checkoutUrl:safeCheckoutUrl(r.short_url),paidCount:r.paid_count,paidUntil:paidThrough(null,r),creditedCount:paidThrough(null,r)?r.paid_count:0},$inc:{revision:1}},{new:true}).lean();
  const result=next??await Billing.findOne({storeId:s._id,attempt}).lean();
  if(!result)throw fail(409,'Billing changed. Refresh status.');
  await ensureInvoices(result);
  res.json(await respond(result,s._id));
 }catch(e){
  // Do not issue another create after a timeout: the provider may have accepted it.
  await Billing.updateOne({storeId:s._id,attempt,status:'creating'},{$set:{status:'uncertain'},$inc:{revision:1}});
  throw fail(503,'Subscription creation needs verification. Do not retry payment. Refresh status or contact support.');
 }
}
const paymentProof=z.object({razorpay_payment_id:z.string().regex(/^pay_[A-Za-z0-9]+$/),razorpay_subscription_id:z.string().regex(/^sub_[A-Za-z0-9]+$/),razorpay_signature:z.string().max(200)}).strict();
/** Checkout's success callback. The signature proves Razorpay sent it; the paid term still comes from Razorpay itself. */
export async function verifyPayment(req:Request,res:Response){
 if(!ready)throw fail(503,'Payment gateway is not configured.');
 const s=await requireOwned(req,res),p=paymentProof.parse(req.body);
 const b=current_(await Billing.findOne({storeId:s._id}).lean());
 if(!b||b.providerId!==p.razorpay_subscription_id)throw fail(400,'This payment does not belong to this pharmacy.');
 if(!validWebhook(Buffer.from(p.razorpay_payment_id+'|'+b.providerId),p.razorpay_signature,secret))throw fail(400,'Payment could not be verified. Do not pay again; refresh the status.');
 // If Razorpay is slow right now, the webhook or a refresh records the term.
 const next=await reconcileSubscription(b.providerId).catch(()=>b);
 res.json(await respond(next,s._id));
}
export async function cancelBilling(req:Request,res:Response){
 const s=await requireOwned(req,res),b=await Billing.findOne({storeId:s._id}).lean();if(!b?.providerId)throw fail(409,'No gateway subscription is available to cancel.');
 if(terminal.has(b.status)){res.json(await respond(b,s._id));return}
 if(b.cancelRequested){res.json(await respond(b,s._id));return}
 // Cancel only after explicit owner request. Pending authorization is cancelled immediately.
 const cancelAtCycleEnd=hasPaidAccess(b.paidUntil)?1:0;
 const r=validateRemote(await provider('/subscriptions/'+encodeURIComponent(b.providerId)+'/cancel','POST',{cancel_at_cycle_end:cancelAtCycleEnd}),b.planId,b.pendingPlanId);
 if(r.id!==b.providerId)throw fail(409,'Unexpected gateway subscription.');
 await Billing.updateOne({_id:b._id,attempt:b.attempt},{$set:{cancelRequested:!terminal.has(r.status)},$inc:{revision:1}});
 const next=await reconcileSubscription(b.providerId);res.json(await respond(next,s._id))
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
 const s=await requireOwned(req,res),{tier,plan,amount,totalCount}=await chosenPlan(req.body);
 const b=await Billing.findOne({storeId:s._id}).lean();
 if(!b||!b.providerId||terminal.has(b.status))throw fail(409,'No active subscription is available to switch plans.');
 const same=b.tier===tier&&b.plan===plan;
 if(same&&!b.pendingPlanId){res.json(await respond(b,s._id));return}
 if(b.cancelRequested)throw fail(409,'Cannot change plans while cancellation is pending.');
 const remote=await provider<{payment_method?:string}>('/subscriptions/'+encodeURIComponent(b.providerId));
 if(!switchable(remote.payment_method)){await Billing.updateOne({_id:b._id},{$set:{paymentMethod:remote.payment_method}});throw fail(409,noSwitch)}
 // Returning to the current plan keeps the price already agreed for it.
 const planId=same?b.planId:await gatewayPlan(tier,plan,amount);
 try{await provider('/subscriptions/'+encodeURIComponent(b.providerId),'PATCH',{plan_id:planId,remaining_count:totalCount,schedule_change_at:'cycle_end'})}
 catch(e:any){if(e?.status!==502)throw e;throw fail(409,'Razorpay could not switch this subscription. If you pay by UPI or bank autopay, cancel the renewal and choose the new plan after your paid term ends.')}
 const next=await Billing.findOneAndUpdate({_id:b._id,attempt:b.attempt,revision:b.revision},{$set:same?{pendingTier:null,pendingPlan:null,pendingPlanId:null,pendingAmount:null,pendingPlanEffectiveAt:null}:{pendingTier:tier,pendingPlan:plan,pendingPlanId:planId,pendingAmount:amount,pendingPlanEffectiveAt:b.paidUntil??null},$inc:{revision:1}},{new:true}).lean();
 if(!next)throw fail(409,'Subscription changed during plan switch. Refresh and retry.');
 res.json(await respond(next,s._id));
}
export async function getInvoices(req:Request,res:Response){
 const s=await requireOwned(req,res);
 // Issues anything that failed while the payment was being processed.
 await ensureInvoices(current_(await Billing.findOne({storeId:s._id}).lean()));
 const details=(await Store.findById(s._id).select("billingDetails").lean() as any)?.billingDetails??{};
 res.json({invoices:await invoicesOf(s._id,testKeys),details:{gstin:details.gstin??"",state:details.state??""},states,waiting:!!invoiceSetupProblem()});
}
export async function listBillingHistory(req:Request,res:Response){const s=await requireOwned(req,res);const events=await BillingAudit.find({storeId:s._id}).sort({createdAt:-1}).limit(30).select('event status paidUntil outcome error createdAt -_id').lean();res.json(events)}

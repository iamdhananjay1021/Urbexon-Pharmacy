import {Router,type Request,type Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Store,Visit,StockAlert} from './models.js';
import {billingRequired,customDomainAllowed,grantOf,planTier} from './billing.js';
import {addDomain,domainView,verifyDomain} from './custom-domain.js';
import {getPlanSettings} from './plans.js';
import {normalizePhone} from './phone.js';
import {escapeRegex} from './admin-core.js';
import {counterFor,emptyExtras,eventTypes,extrasSchema,istDay,lastDays} from './features-core.js';
import {effectiveFeatures,featureIds,featureNames,noFeatures,tierIds,tierNames,type FeatureFlags} from './plans-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const reportDays=30,openAlertCap=500;
const idPattern=/^[A-Za-z0-9-]{1,80}$/;

export async function storeFeatures(store:any):Promise<FeatureFlags>{
 const tier=await planTier(store);
 const plan=tier?(await getPlanSettings()).tiers[tier]:noFeatures();
 return effectiveFeatures(plan,store.features);
}
export const extrasOf=(store:any)=>({...emptyExtras(),...(store.extras??{})});

/* ---------- public website ---------- */
async function liveStore(req:Request){
 const slug=String(req.params.slug);if(!idPattern.test(slug))throw fail(404,'Pharmacy not found.');
 const s=await Store.findOne({slug,published:{$ne:null},moderation:{$ne:'suspended'}}).select('_id published features').lean();
 if(!s)throw fail(404,'Pharmacy not found.');return s as any;
}
const eventInput=z.object({type:z.enum(eventTypes),medicineId:z.string().regex(idPattern).optional()}).strict();
export async function recordEvent(req:Request,res:Response){
 const {type,medicineId}=eventInput.parse(req.body),s=await liveStore(req);
 if((await storeFeatures(s)).report){
  const inc:Record<string,number>={[counterFor[type]]:1};
  if(type==='medicine'){if(!medicineId||!s.published.stock.some((r:any)=>r.id===medicineId)){res.status(204).end();return}inc['medicines.'+medicineId]=1}
  const day=istDay(),filter={storeId:s._id,day},update={$inc:inc,$setOnInsert:{expireAt:new Date(Date.now()+400*86400000)}};
  // Two first visits of the day can race to create the row; the retry then finds it.
  try{await Visit.updateOne(filter,update,{upsert:true})}catch(e:any){if(e?.code!==11000)throw e;await Visit.updateOne(filter,update)}
 }
 res.status(204).end();
}
const alertInput=z.object({medicineId:z.string().regex(idPattern),name:z.string().trim().max(60),phone:z.string().max(20),consent:z.literal(true)}).strict();
export async function requestAlert(req:Request,res:Response){
 const input=alertInput.parse(req.body),s=await liveStore(req);
 if(!(await storeFeatures(s)).alerts)throw fail(404,'Stock alerts are not available for this pharmacy.');
 const phone=normalizePhone(input.phone);if(!phone)throw fail(422,'Enter a 10 digit Indian mobile number.');
 const item=s.published.stock.find((r:any)=>r.id===input.medicineId);
 if(!item)throw fail(404,'This medicine is no longer listed.');
 if(item.quantity>0)throw fail(409,'This medicine is in stock now.');
 if(await StockAlert.countDocuments({storeId:s._id,status:'new'})>=openAlertCap)throw fail(429,'Please call the pharmacy for this medicine.');
 try{await StockAlert.create({storeId:s._id,medicineId:item.id,medicine:item.medicine,name:input.name,phone,expireAt:new Date(Date.now()+90*86400000)})}
 catch(e:any){if(e?.code!==11000)throw e}
 res.status(201).json({ok:true});
}

/* ---------- shared reporting ---------- */
async function report(store:any){
 const days=lastDays(reportDays);
 const rows=await Visit.find({storeId:store._id,day:{$gte:days[0]}}).lean() as any[];
 const byDay=new Map(rows.map(r=>[r.day,r]));
 const totals={views:0,qrScans:0,calls:0,whatsapp:0,directions:0,medicineViews:0};
 const medicines=new Map<string,number>();
 for(const r of rows){
  for(const k of Object.keys(totals) as (keyof typeof totals)[])totals[k]+=r[k]??0;
  for(const [id,n] of Object.entries(r.medicines??{}))medicines.set(id,(medicines.get(id)??0)+Number(n));
 }
 const names=new Map<string,string>([...(store.published?.stock??[]),...(store.stock??[])].map((r:any)=>[r.id,r.medicine]));
 return {days:days.map(day=>({day,views:byDay.get(day)?.views??0})),totals,top:[...medicines].filter(([id])=>names.has(id)).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([id,views])=>({medicine:names.get(id)!,views}))};
}
const asAlert=(a:any)=>({id:String(a._id),medicine:a.medicine,name:a.name,phone:a.phone,status:a.status,createdAt:a.createdAt});
const alertsOf=async(storeId:unknown)=>(await StockAlert.find({storeId}).sort({status:-1,createdAt:-1}).limit(200).lean()).map(asAlert);
const idParam=(v:unknown)=>{const id=String(v);if(!/^[0-9a-f]{24}$/i.test(id))throw fail(404,'Record not found.');return new mongoose.Types.ObjectId(id)};

/* ---------- pharmacy owner ---------- */
async function owned(req:Request,res:Response){
 const s=await Store.findOne({_id:idParam(req.params.id),owner:res.locals.user._id}).select('profile.template published stock features extras').lean();
 if(!s)throw fail(404,'Store not found.');return s as any;
}
const need=(on:boolean,id:keyof FeatureFlags)=>{if(!on)throw fail(402,`Your plan does not include the ${featureNames[id]}.`)};
export async function getGrowth(req:Request,res:Response){
 const s=await owned(req,res),features=await storeFeatures(s);
 res.json({features,extras:extrasOf(s),report:features.report?await report(s):null,alerts:features.alerts?await alertsOf(s._id):[]});
}
export async function getFeatures(req:Request,res:Response){res.json(await storeFeatures(await owned(req,res)))}
export async function saveExtras(req:Request,res:Response){
 const s=await owned(req,res),next=extrasSchema.parse(req.body),features=await storeFeatures(s),before=extrasOf(s);
 if(!features.offers)need(JSON.stringify(next.offers)===JSON.stringify(before.offers),'offers');
 const timing=(v:typeof next)=>JSON.stringify([v.openTime,v.closeTime,v.closedDays,v.closedUntil,v.closedNote]);
 if(!features.openStatus)need(timing(next)===timing(before),'openStatus');
 await Store.updateOne({_id:s._id,owner:res.locals.user._id},{$set:{extras:next}});res.json(next);
}
export async function finishAlert(req:Request,res:Response){
 const s=await owned(req,res);need((await storeFeatures(s)).alerts,'alerts');
 const r=await StockAlert.updateOne({_id:idParam(req.params.alertId),storeId:s._id,status:'new'},{$set:{status:'informed'}});
 if(!r.modifiedCount)throw fail(409,'This request was already handled. Refresh the list.');res.json({ok:true});
}
export async function deleteAlert(req:Request,res:Response){
 const s=await owned(req,res);
 await StockAlert.deleteOne({_id:idParam(req.params.alertId),storeId:s._id});res.json({ok:true});
}

/* ---------- super-admin ---------- */
export const adminGrowth=Router();
const reason=z.string().trim().min(5).max(500);
const note=(res:Response,action:string,why:string,before:string,after:string)=>({adminEvents:{$each:[{actor:res.locals.user._id,actorName:res.locals.user.name,action,reason:why,before,after,at:new Date()}],$slice:-500}});
const adminStore=async(req:Request)=>{const s=await Store.findById(idParam(req.params.id)).select('slug profile.name profile.template published stock features extras grant customDomain').lean();if(!s)throw fail(404,'Store not found.');return s as any};
adminGrowth.get('/growth',async(req,res)=>{
 const {page,q}=z.object({page:z.coerce.number().int().min(1).max(10000).default(1),q:z.string().trim().max(100).default('')}).parse(req.query);
 const limit=20,match:Record<string,unknown>={};
 if(q){const regex=new RegExp(escapeRegex(q),'i');match.$or=[{slug:regex},{'profile.name':regex}]}
 const [total,stores]=await Promise.all([Store.countDocuments(match),Store.find(match).sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).select('slug profile.name').lean()]);
 const ids=stores.map(s=>s._id),since=lastDays(reportDays)[0];
 const [visits,alerts]=await Promise.all([
  Visit.aggregate([{$match:{storeId:{$in:ids},day:{$gte:since}}},{$group:{_id:'$storeId',views:{$sum:'$views'},calls:{$sum:'$calls'},whatsapp:{$sum:'$whatsapp'}}}]),
  StockAlert.aggregate([{$match:{storeId:{$in:ids},status:'new'}},{$group:{_id:'$storeId',open:{$sum:1}}}])
 ]);
 const of=(list:any[],id:unknown)=>list.find(x=>String(x._id)===String(id));
 res.json({items:stores.map((s:any)=>({id:String(s._id),slug:s.slug,name:s.profile?.name??'',views:of(visits,s._id)?.views??0,calls:of(visits,s._id)?.calls??0,whatsapp:of(visits,s._id)?.whatsapp??0,openAlerts:of(alerts,s._id)?.open??0})),total,page,limit});
});
adminGrowth.get('/stores/:id/growth',async(req,res)=>{
 const s=await adminStore(req);
 res.json({id:String(s._id),name:s.profile?.name??'',slug:s.slug,features:{...await storeFeatures(s),customDomain:(await customDomainAllowed(s._id)).allowed},domain:(await domainView(s._id)).domain,grant:grantOf(s.grant),billingRequired,override:s.features??{},extras:extrasOf(s),report:await report(s),alerts:await alertsOf(s._id)});
});
const featureInput=z.object({feature:z.enum([...featureIds,'customDomain']),value:z.boolean().nullable(),reason}).strict();
adminGrowth.put('/stores/:id/features',async(req,res)=>{
 const {feature,value,reason:why}=featureInput.parse(req.body),s=await adminStore(req);
 const label=(v:unknown)=>v===true?'on':v===false?'off':'plan default';
 const before=label(s.features?.[feature]),after=label(value);
 if(before===after)throw fail(409,'This setting is already applied.');
 const change=value===null?{$unset:{['features.'+feature]:1}}:{$set:{['features.'+feature]:value}};
 await Store.updateOne({_id:s._id},{...change,$push:note(res,'feature_'+feature,why,before,after)});
 res.json({ok:true});
});
// A free plan for trials, cash payments and clients taken on before billing. It never touches Razorpay.
const grantInput=z.object({tier:z.enum(tierIds).nullable(),until:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),reason}).strict();
adminGrowth.put('/stores/:id/grant',async(req,res)=>{
 const {tier,until,reason:why}=grantInput.parse(req.body),s=await adminStore(req),old=grantOf(s.grant);
 const brief=(g:{tier:keyof typeof tierNames;until:Date}|null)=>g?tierNames[g.tier]+' till '+istDay(g.until):'none';
 if(!tier){
  if(!old)throw fail(409,'This pharmacy has no free plan.');
  await Store.updateOne({_id:s._id},{$unset:{grant:1},$push:note(res,'plan_grant_removed',why,brief(old),'none')});
  res.json({ok:true});return;
 }
 const end=new Date(until+'T23:59:59.999+05:30');
 if(!until||!Number.isFinite(end.getTime())||istDay(end)!==until)throw fail(422,'Choose a valid end date.');
 if(end.getTime()<Date.now())throw fail(422,'The end date cannot be in the past.');
 if(end.getTime()>Date.now()+5*366*86400000)throw fail(422,'A free plan can run for at most 5 years.');
 await Store.updateOne({_id:s._id},{$set:{grant:{tier,until:end}},$push:note(res,'plan_granted',why,brief(old),brief({tier,until:end}))});
 res.json({ok:true});
});
// Ownership proof by DNS still applies: an administrator cannot hand a domain to the wrong pharmacy.
adminGrowth.post('/stores/:id/domain/add',async(req,res)=>{
 const {domain,reason:why}=z.object({domain:z.string().max(300),reason}).strict().parse(req.body),s=await adminStore(req);
 const added=await addDomain(s,domain);
 await Store.updateOne({_id:s._id},{$push:note(res,'domain_added',why,'none',added.domain?.host??domain)});
 res.status(201).json(added);
});
adminGrowth.post('/stores/:id/domain/check',async(req,res)=>{res.json(await verifyDomain(await adminStore(req)))});
adminGrowth.put('/stores/:id/extras',async(req,res)=>{
 const {extras,reason:why}=z.object({extras:extrasSchema,reason}).strict().parse(req.body),s=await adminStore(req);
 const brief=(x:any)=>[x.offers.map((o:any)=>o.title).join(', '),x.openTime&&x.openTime+'-'+x.closeTime,x.closedUntil&&'closed till '+x.closedUntil].filter(Boolean).join('; ').slice(0,900)||'none';
 await Store.updateOne({_id:s._id},{$set:{extras},$push:note(res,'offers_hours_edited',why,brief(extrasOf(s)),brief(extras))});
 res.json(extras);
});
adminGrowth.post('/stores/:id/offers/clear',async(req,res)=>{
 const {reason:why}=z.object({reason}).strict().parse(req.body),s=await adminStore(req),extras=extrasOf(s);
 if(!extras.offers.length&&!extras.closedNote)throw fail(409,'There is no owner text to remove.');
 const before=[...extras.offers.map((o:any)=>o.title),extras.closedNote].filter(Boolean).join('; ').slice(0,900);
 await Store.updateOne({_id:s._id},{$set:{'extras.offers':[],'extras.closedNote':''},$push:note(res,'offers_removed',why,before,'none')});
 res.json({ok:true});
});
adminGrowth.post('/stores/:id/alerts/:alertId/delete',async(req,res)=>{
 const {reason:why}=z.object({reason}).strict().parse(req.body),s=await adminStore(req);
 const a=await StockAlert.findOneAndDelete({_id:idParam(req.params.alertId),storeId:s._id}).lean() as any;
 if(!a)throw fail(404,'Request not found.');
 // The audit entry deliberately keeps no customer name or number.
 await Store.updateOne({_id:s._id},{$push:note(res,'stock_alert_deleted',why,a.medicine,'deleted')});
 res.json({ok:true});
});

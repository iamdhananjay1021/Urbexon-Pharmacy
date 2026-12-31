import {Billing,ReminderLog,Store,User} from './models.js';
import {brand,mailReady,sendMail} from './mail.js';
import {reminderMail} from './mail-core.js';

const DAY=86400000;
const COOLDOWN=7*DAY;
const MAX_PER_RUN=50;

export async function runAutoReminders():Promise<{sent:number;failed:number;skipped:number}>{
 if(!mailReady())return {sent:0,failed:0,skipped:0};
 const now=new Date(),soon=new Date(now.getTime()+7*DAY),staleCut=new Date(now.getTime()-7*DAY),coolCut=new Date(now.getTime()-COOLDOWN);
 const origin=(process.env.APP_ORIGIN??'https://pharmacy.urbexon.in').trim().replace(/\/+$/,'');
 const br=brand(origin);

 let sent=0,failed=0,skipped=0;

 const [expBillings,staleStores,recentLogs]=await Promise.all([
  Billing.find({paidUntil:{$gt:now,$lte:soon}}).select('storeId owner paidUntil').limit(MAX_PER_RUN).lean() as Promise<any[]>,
  Store.find({published:{$ne:null},$or:[{'published.stockUpdatedAt':null},{'published.stockUpdatedAt':{$lt:staleCut}}]}).select('_id owner profile.name').limit(MAX_PER_RUN).lean() as Promise<any[]>,
  ReminderLog.find({sentAt:{$gt:coolCut}}).select('storeId kind').lean() as Promise<any[]>
 ]);

 const cooled=new Set(recentLogs.map(l=>`${l.storeId}:${l.kind}`));
 const expStoreIds=expBillings.map(b=>b.storeId);
 const ownerIds=[...new Set([...expBillings.map(b=>String(b.owner)),...staleStores.map(s=>String(s.owner))])];

 const [expStores,owners]=await Promise.all([
  expStoreIds.length?Store.find({_id:{$in:expStoreIds}}).select('profile.name').lean() as Promise<any[]>:Promise.resolve([]),
  ownerIds.length?User.find({_id:{$in:ownerIds},disabledAt:null}).select('name email').lean() as Promise<any[]>:Promise.resolve([])
 ]);

 const expNameMap=new Map(expStores.map(s=>[String(s._id),s.profile?.name??'your pharmacy']));
 const ownerMap=new Map(owners.map(o=>[String(o._id),o]));

 // 1. Expiring subscription reminders (cooldown: 7 days per store)
 for(const b of expBillings){
  if(sent>=MAX_PER_RUN)break;
  const key=`${b.storeId}:expiring`;
  if(cooled.has(key)){skipped++;continue}
  const o=ownerMap.get(String(b.owner));
  if(!o?.email){skipped++;continue}
  const storeName=expNameMap.get(String(b.storeId))??'your pharmacy';
  const expStr=new Date(b.paidUntil).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
  const ok=await sendMail({name:o.name??'',email:o.email},reminderMail(br,o.name??'',{
   subject:`Renewal reminder for ${storeName} — expires ${expStr}`,
   title:'Your pharmacy plan is expiring soon',
   lines:[
    `Your website subscription for ${storeName} expires on ${expStr}.`,
    'Renew now to keep your pharmacy website, live stock, and QR code running without interruption.'
   ],
   ctaLabel:'Renew subscription',
   ctaUrl:`${origin}/?tab=Subscription&store=${encodeURIComponent(String(b.storeId))}`
  }));
  if(ok){
   sent++;
   cooled.add(key);
   await ReminderLog.updateOne({storeId:b.storeId,kind:'expiring'},{$set:{sentAt:new Date()}},{upsert:true});
  }else failed++;
 }

 // 2. Stale medicine stock reminders (cooldown: 7 days per store)
 for(const s of staleStores){
  if(sent>=MAX_PER_RUN)break;
  const key=`${s._id}:stale_stock`;
  if(cooled.has(key)){skipped++;continue}
  const o=ownerMap.get(String(s.owner));
  if(!o?.email){skipped++;continue}
  const storeName=s.profile?.name??'your pharmacy';
  const ok=await sendMail({name:o.name??'',email:o.email},reminderMail(br,o.name??'',{
   subject:`Reminder: update medicine stock for ${storeName}`,
   title:'Keep your medicine stock fresh',
   lines:[
    `The published medicine stock for ${storeName} has not been updated in over 7 days.`,
    'Refreshing your stock keeps customers informed and helps your website stay compliant.'
   ],
   ctaLabel:'Update stock now',
   ctaUrl:`${origin}/?tab=${encodeURIComponent('Medicine stock')}&store=${encodeURIComponent(String(s._id))}`
  }));
  if(ok){
   sent++;
   cooled.add(key);
   await ReminderLog.updateOne({storeId:s._id,kind:'stale_stock'},{$set:{sentAt:new Date()}},{upsert:true});
  }else failed++;
 }

 return {sent,failed,skipped};
}

let started=false;
export function startAutoReminders(){
 if(started)return;
 started=true;
 if((process.env.AUTO_REMINDERS_ENABLED??'false').trim().toLowerCase()!=='true')return;
 const tick=()=>{
  void runAutoReminders()
   .then(r=>{if(r.sent||r.failed)console.log(`Auto reminders: sent=${r.sent} failed=${r.failed} skipped=${r.skipped}`)})
   .catch(e=>console.error('Auto reminders error:',e?.message));
 };
 // Initial check 2 minutes after boot, then every 6 hours (7-day DB cooldown prevents duplicates).
 setTimeout(tick,2*60_000).unref();
 setInterval(tick,6*60*60_000).unref();
 console.log('Auto daily reminders scheduler enabled.');
}

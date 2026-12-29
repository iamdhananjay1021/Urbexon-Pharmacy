import {createHmac,timingSafeEqual} from 'node:crypto';
export const terminal=new Set(['cancelled','completed','expired']);
export const knownStatuses=new Set(['creating','uncertain','created','authenticated','active','pending','halted','paused','cancelled','completed','expired']);
export function validWebhook(raw:Buffer,signature:string|undefined,secret:string){
 if(!secret||!signature||!/^[a-f0-9]{64}$/i.test(signature))return false;
 const expected=createHmac('sha256',secret).update(raw).digest();
 return timingSafeEqual(expected,Buffer.from(signature,'hex'));
}
export function safeCheckoutUrl(value:unknown):string|null {
 if(typeof value!=='string')return null;
 try{const u=new URL(value);const h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(h==='rzp.io'||h==='razorpay.com'||h.endsWith('.razorpay.com'))?u.href:null}catch{return null}
}
export function paidThrough(previous:Date|null,remote:{status:string;paid_count:number;current_end:number|null},oldPaidCount=0){
 const old=previous?.getTime()??0;
 // An authorization-only event does not buy a billing cycle.
 const valid=Number.isInteger(remote.paid_count)&&remote.paid_count>0&&(remote.paid_count>oldPaidCount||!previous)&&typeof remote.current_end==='number'&&Number.isFinite(remote.current_end)&&remote.current_end>0;
 // Pending/paused/cancelled snapshots cannot extend already-earned access.
 const canExtend=valid&&(['active','completed'].includes(remote.status)||(remote.status==='cancelled'&&remote.paid_count>oldPaidCount));
 const end=canExtend?remote.current_end!*1000:0;
 return old||end?new Date(Math.max(old,end)):null;
}
export function hasPaidAccess(paidUntil:Date|null|undefined,now=Date.now()){return !!paidUntil&&Number.isFinite(paidUntil.getTime())&&paidUntil.getTime()>now}
export type SubscriptionAccessState='none'|'active'|'grace'|'expired';
export function subscriptionAccess(paidUntil:Date|null|undefined,graceDays=7,now=Date.now()):{state:SubscriptionAccessState;allowedWithGrace:boolean;daysRemaining:number;graceEndsAt:string|null}{
 const safeGrace=Number.isFinite(graceDays)&&graceDays>=0?Math.floor(graceDays):0;
 if(!paidUntil||!Number.isFinite(paidUntil.getTime()))return {state:'none',allowedWithGrace:false,daysRemaining:0,graceEndsAt:null};
 const end=paidUntil.getTime();
 const graceEnd=end+safeGrace*86400000;
 if(end>now)return {state:'active',allowedWithGrace:true,daysRemaining:Math.ceil((end-now)/86400000),graceEndsAt:safeGrace>0?new Date(graceEnd).toISOString():null};
 if(safeGrace>0&&graceEnd>now)return {state:'grace',allowedWithGrace:true,daysRemaining:Math.ceil((graceEnd-now)/86400000),graceEndsAt:new Date(graceEnd).toISOString()};
 return {state:'expired',allowedWithGrace:false,daysRemaining:0,graceEndsAt:safeGrace>0?new Date(graceEnd).toISOString():null};
}
export function isExpiringSoon(paidUntil:Date|null|undefined,withinDays=7,now=Date.now()){
 if(!paidUntil||!Number.isFinite(paidUntil.getTime()))return false;
 const diff=paidUntil.getTime()-now;
 return diff>0&&diff<=Math.max(1,withinDays)*86400000;
}
export function gstBreakup(totalPaise:number,gstPercent=18){
 const safeTotal=Number.isSafeInteger(totalPaise)&&totalPaise>=0?totalPaise:0;
 const rate=Number.isFinite(gstPercent)&&gstPercent>=0&&gstPercent<=50?gstPercent:0;
 if(rate===0)return {totalPaise:safeTotal,basePaise:safeTotal,gstPaise:0,gstPercent:0};
 const basePaise=Math.round(safeTotal/(1+rate/100));
 return {totalPaise:safeTotal,basePaise,gstPaise:safeTotal-basePaise,gstPercent:rate};
}

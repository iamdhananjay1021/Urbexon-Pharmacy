import {runtime,type Tier,type TierId} from './types';
// Shown only if the server has not sent prices; the admin panel controls the live values.
const fallback:Tier[]=[
 {id:'starter',name:'Starter',monthly:49900,annual:399900,customDomain:false,qr:true},
 {id:'pro',name:'Pro',monthly:99900,annual:799900,customDomain:false,qr:true},
 {id:'premium',name:'Premium',monthly:199900,annual:1499900,customDomain:true,report:true,qr:true,alerts:true,offers:true,openStatus:true}
];
export const currentTiers=()=>runtime.billing?.tiers?.length?runtime.billing.tiers:fallback;
export const money=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0,maximumFractionDigits:2}).format(paise/100);
export const yearlySaving=(t:Pick<Tier,'monthly'|'annual'>)=>Math.max(0,t.monthly*12-t.annual);
export const tierCopy:Record<TierId,{desc:string;points:string[]}>={
 starter:{desc:'A clear, classic page that puts licence and stock first.',points:['Starter design','Licence and pharmacist details','Searchable stock table','Logo and banner']},
 pro:{desc:'A shop-style layout for stores with a wider medicine range.',points:['Everything in Starter','Pro design','Product cards and category filters','Announcement notice strip']},
 premium:{desc:'A polished, white-label website that feels like your own brand.',points:['Everything in Pro','Premium design','Multi-medicine WhatsApp list','English and Hindi, with live map']}
};
const featurePoints=[['qr','Counter QR poster'],['report','Visitor report'],['alerts','Out-of-stock alerts'],['offers','Offers and services banner'],['openStatus','Open/closed badge'],['customDomain','Your own domain name']] as const;
export const tierPoints=(t:Tier)=>[...tierCopy[t.id].points,...featurePoints.filter(([key])=>t[key]).map(([,label])=>label)];

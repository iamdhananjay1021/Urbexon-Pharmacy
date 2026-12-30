export const featureIds=['report','qr','alerts','offers','openStatus'] as const;
export type FeatureId=(typeof featureIds)[number];
export type FeatureFlags=Record<FeatureId,boolean>;
export const featureNames:Record<FeatureId,string>={report:'visitor report',qr:'QR poster',alerts:'stock alerts',offers:'offers banner',openStatus:'open/closed badge'};
export const noFeatures=():FeatureFlags=>({report:false,qr:false,alerts:false,offers:false,openStatus:false});
/** A super-admin setting for one pharmacy wins over its plan. */
export function effectiveFeatures(plan:Partial<FeatureFlags>|null|undefined,override:Partial<FeatureFlags>|null|undefined):FeatureFlags{
 const out=noFeatures();
 for(const id of featureIds){const own=override?.[id];out[id]=typeof own==='boolean'?own:!!plan?.[id]}
 return out;
}
export const tierIds=['starter','pro','premium'] as const;
export type TierId=(typeof tierIds)[number];
export const cycles=['monthly','annual'] as const;
export type Cycle=(typeof cycles)[number];
export type TierSetting={monthly:number;annual:number;customDomain:boolean}&FeatureFlags;
export type TierSettings=Record<TierId,TierSetting>;
export const tierNames:Record<TierId,string>={starter:'Starter',pro:'Pro',premium:'Premium'};
// Amounts are in paise. Used until an administrator saves prices in the admin panel.
export const defaultTiers:TierSettings={
 starter:{monthly:49900,annual:399900,customDomain:false,report:false,qr:true,alerts:false,offers:false,openStatus:false},
 pro:{monthly:99900,annual:799900,customDomain:false,report:false,qr:true,alerts:false,offers:false,openStatus:false},
 premium:{monthly:199900,annual:1599900,customDomain:true,report:true,qr:true,alerts:true,offers:true,openStatus:true}
};
export const isTier=(v:unknown):v is TierId=>tierIds.includes(v as TierId);
/** A higher plan includes every design below it. */
export const tierCovers=(plan:TierId,template:unknown)=>tierIds.indexOf(plan)>=(isTier(template)?tierIds.indexOf(template):0);
const rupees=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN');
export const describeTier=(id:TierId,t:TierSetting)=>`${tierNames[id]} ${rupees(t.monthly)}/month, ${rupees(t.annual)}/year, custom domain ${t.customDomain?'on':'off'}, features: ${featureIds.filter(f=>t[f]).map(f=>featureNames[f]).join(', ')||'none'}`;
export function describeChange(before:TierSettings,after:TierSettings){
 const changed=tierIds.filter(id=>describeTier(id,before[id])!==describeTier(id,after[id]));
 return {changed:changed.length>0,before:changed.map(id=>describeTier(id,before[id])).join('; '),after:changed.map(id=>describeTier(id,after[id])).join('; ')};
}

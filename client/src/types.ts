export type Doctor={name:string;speciality:string;timing:string};
export type WebsiteTemplate='starter'|'pro'|'premium';
export type Profile={name:string;slug:string;address:string;phone:string;whatsapp?:string;email?:string;hours?:string;announcement?:string;googleReviewUrl?:string;doctors?:Doctor[];licenseNumber:string;licenseHolder:string;pharmacist:string;registration:string;photo:string;logo?:string;bannerImage?:string;photoConsent:boolean;hospital:boolean;theme:'sage'|'ink'|'blue';template?:WebsiteTemplate;about:string};
export const DEFAULT_CATEGORIES=['Tablets','Capsules','Syrups & Gels','ORS & Care','Vitamins','First Aid','Baby Care','Diabetes Care','Essentials'];
export type Stock={id:string;medicine:string;manufacturer:string;generic:string;category?:string;batch?:string;expiry?:string;mrp?:number|null;quantity:number;purchasePrice:number|null;salePrice:number|null;image?:string};
export type Store={id:string;profile:Profile;stock:Stock[];stockUpdatedAt:string|null;publishedAt:string|null;published:boolean;moderation:'active'|'suspended';moderationReason:string;review:'pending'|'reviewed'|'needs_changes';reviewReason:string;customDomain?:string|null;version:number};
export type User={name:string;email:string;role:'owner'|'superadmin'};
export const emptyProfile=(name='',slug=''):Profile=>({name,slug,address:'',phone:'',whatsapp:'',email:'',hours:'',announcement:'',googleReviewUrl:'',doctors:[],licenseNumber:'',licenseHolder:'',pharmacist:'',registration:'',photo:'',logo:'',bannerImage:'',photoConsent:false,hospital:false,theme:'sage',template:'premium',about:''});
export const emptyStock=(category=''):Stock=>({id:crypto.randomUUID(),medicine:'',manufacturer:'',generic:'',category,batch:'',expiry:'',mrp:null,quantity:0,purchasePrice:null,salePrice:null,image:''});
export function slugify(s:string){return s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48).replace(/-$/,'')}
export const dateLabel=(s:string|null)=>s?new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(s)):'Not updated';
export const fresh=(s:string|null)=>!!s&&Date.now()-new Date(s).getTime()<=7*86400000;
export type TierId=WebsiteTemplate;
export type Cycle='monthly'|'annual';
export type Tier={id:TierId;name:string;monthly:number;annual:number;customDomain:boolean;report?:boolean;qr?:boolean;alerts?:boolean;offers?:boolean;openStatus?:boolean};
export type BillingConfig={enabled:boolean;required:boolean;testMode:boolean;keyId?:string|null;graceDays?:number;autoUnpublish?:boolean;gstPercent?:number;tiers?:Tier[]};
export type RuntimeConfig={adminOrigin:string;baseDomain:string|null;tenantSlug:string|null;unknownHost?:boolean;supportPhone?:string|null;supportEmail?:string|null;businessAddress?:string|null;legalName?:string;billing?:BillingConfig;cloudinaryEnabled?:boolean;firebase?:{apiKey:string;authDomain:string;projectId:string;appId:string}|null};
export let runtime:RuntimeConfig={adminOrigin:window.location.origin,baseDomain:null,tenantSlug:null};
export function configureRuntime(config:RuntimeConfig){runtime=config}
export function publicUrl(slug:string,customDomain?:string|null){if(customDomain)return 'https://'+customDomain+'/';const u=new URL(runtime.adminOrigin);return runtime.baseDomain?u.protocol+'//'+slug+'.'+runtime.baseDomain+(u.port?':'+u.port:'')+'/':u.origin+'/p/'+slug}
export function displayAddress(slug:string){return runtime.baseDomain?slug+'.'+runtime.baseDomain:'/p/'+slug}

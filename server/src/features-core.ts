import {z} from 'zod';
const time=z.string().regex(/^(?:(?:[01]\d|2[0-3]):[0-5]\d)?$/,'Use a time like 09:00');
const text=(max:number)=>z.string().trim().max(max);
export const extrasSchema=z.object({
 offers:z.array(z.object({title:text(60).min(1,'Give the offer a title'),detail:text(140)}).strict()).max(4),
 openTime:time,closeTime:time,
 closedDays:z.array(z.number().int().min(0).max(6)).max(7),
 closedUntil:z.string().regex(/^(?:\d{4}-\d{2}-\d{2})?$/,'Choose a valid date'),
 closedNote:text(120)
}).strict().refine(v=>!v.openTime===!v.closeTime,{message:'Enter both opening and closing time',path:['closeTime']});
export type Extras=z.infer<typeof extrasSchema>;
export const emptyExtras=():Extras=>({offers:[],openTime:'',closeTime:'',closedDays:[],closedUntil:'',closedNote:''});
export const eventTypes=['view','qr','call','whatsapp','directions','medicine'] as const;
export const counterFor={view:'views',qr:'qrScans',call:'calls',whatsapp:'whatsapp',directions:'directions',medicine:'medicineViews'} as const;
/** Calendar day in India, so a report day matches the shop's day. */
export const istDay=(at=new Date())=>new Date(at.getTime()+330*60_000).toISOString().slice(0,10);
export const lastDays=(n:number,now=new Date())=>Array.from({length:n},(_,i)=>istDay(new Date(now.getTime()-(n-1-i)*86400000)));

import type {Request,Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Invoice,Store,User} from './models.js';
import {amountInWords,fiscalYear,gstinPattern,invoiceNumber,placeOfSupply,states,taxSplit} from './invoice-core.js';
import {isTier,tierNames} from './plans-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const env=(name:string,fallback='')=>(process.env[name]??'').trim()||fallback;

function supplier(){
 const gstin=env('BILLING_GSTIN').toUpperCase(),signature=env('INVOICE_SIGNATURE_URL');
 return {name:env('BILLING_LEGAL_NAME','Urbexon Software Solutions LLP'),address:env('BUSINESS_ADDRESS'),gstin,state:gstin.slice(0,2),phone:env('SUPPORT_PHONE'),email:env('SUPPORT_EMAIL'),
  sac:env('BILLING_SAC','998315'),signatory:env('INVOICE_SIGNATORY'),signature:signature.startsWith('https://')?signature:''};
}
/** A wrong or incomplete GST setup must not be frozen into an invoice. */
export function invoiceSetupProblem(){
 const s=supplier();
 if(!s.gstin)return '';
 if(!gstinPattern.test(s.gstin)||!states[s.state])return 'BILLING_GSTIN is not a valid GSTIN.';
 return s.address?'':'BUSINESS_ADDRESS is required on a GST invoice.';
}

async function issue(b:any,cycle:number){
 const key={providerId:b.providerId,cycle};
 if(await Invoice.exists(key))return;
 const store=await Store.findById(b.storeId).select('slug profile published billingDetails').lean() as any,owner=await User.findById(b.owner).select('name email').lean() as any;
 if(!store)return;
 const from=supplier(),profile=store.published?.profile??store.profile??{},details=store.billingDetails??{};
 const percent=from.gstin?Math.max(0,Math.min(50,Number(env('BILLING_GST_PERCENT','18'))||0)):0;
 const place=from.gstin?placeOfSupply({gstin:details.gstin,state:details.state,address:profile.address},from.state):'';
 const at=new Date(),test=b.testMode===true,year=fiscalYear(at),fy=(test?'T':'')+year;
 const data={supplier:from,
  customer:{name:profile.name??'',contact:owner?.name??'',email:owner?.email??'',phone:profile.phone??'',address:profile.address??'',gstin:details.gstin??'',licenseNumber:profile.licenseNumber??''},
  item:{description:'Pharmacy website subscription — '+(isTier(b.tier)?tierNames[b.tier as keyof typeof tierNames]+' plan':'website plan')+', '+(b.plan==='annual'?'yearly':'monthly'),detail:'Website: '+store.slug+' · billing cycle '+cycle},
  placeOfSupply:place?{code:place,name:states[place]}:null,percent,...taxSplit(b.amount,percent,place===from.state),total:b.amount,words:amountInWords(b.amount),
  payment:{method:'Razorpay'+(b.paymentMethod?' ('+String(b.paymentMethod).toUpperCase()+')':''),reference:b.providerId}};
 // The next number is taken only by the insert itself, so a failure never leaves a hole in the series.
 for(let attempt=0;attempt<8;attempt++){
  const last=await Invoice.findOne({fy}).sort({seq:-1}).select('seq').lean() as any,seq=(last?.seq??0)+1;
  try{await Invoice.create({fy,seq,number:invoiceNumber(year,seq,test),storeId:b.storeId,...key,issuedAt:at,data});return}
  catch(e:any){if(e?.code!==11000)throw e;if(await Invoice.exists(key))return}
 }
 throw new Error('Could not number the invoice.');
}
/** One invoice for every paid cycle. A failure here never blocks payment processing; the next look retries it. */
export async function ensureInvoices(b:any){
 if(!b?.providerId||!b.amount||!b.creditedCount)return;
 const problem=invoiceSetupProblem();
 if(problem){console.error('Invoice not issued:',problem);return}
 try{
  const have=new Set((await Invoice.find({providerId:b.providerId}).select('cycle').lean()).map((x:any)=>x.cycle));
  for(let cycle=1;cycle<=b.creditedCount;cycle++)if(!have.has(cycle))await issue(b,cycle);
 }catch(e:any){console.error('Invoice could not be issued.',e?.message)}
}
export const invoicesOf=async(storeId:unknown,test:boolean)=>(await Invoice.find({storeId,fy:test?/^T/:/^\d/}).sort({issuedAt:-1,seq:-1}).limit(120).lean()).map((i:any)=>({number:i.number,issuedAt:i.issuedAt,...i.data}));

const detailsInput=z.object({gstin:z.string().trim().toUpperCase().refine(v=>!v||(gstinPattern.test(v)&&!!states[v.slice(0,2)]),'Enter a valid 15 character GSTIN.'),state:z.string().refine(v=>!v||!!states[v],'Choose a state.')}).strict();
export async function saveBillingDetails(req:Request,res:Response){
 const id=String(req.params.id);
 if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');
 const next=detailsInput.parse(req.body);
 const r=await Store.updateOne({_id:id,owner:res.locals.user._id},{$set:{billingDetails:next}});
 if(!r.matchedCount)throw fail(404,'Store not found.');
 res.json(next);
}

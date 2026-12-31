import type {Request,Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Invoice,Store,User} from './models.js';
import {amountInWords,fiscalYear,gstinPattern,invoiceNumber,placeOfSupply,states,taxSplit} from './invoice-core.js';
import {isTier,tierNames} from './plans-core.js';
import {brand,mailReady,sendMail} from './mail.js';
import {invoiceMail} from './mail-core.js';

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
 const dayLabel=at.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
 // The next number is taken only by the insert itself, so a failure never leaves a hole in the series.
 for(let attempt=0;attempt<8;attempt++){
  const last=await Invoice.findOne({fy}).sort({seq:-1}).select('seq').lean() as any,seq=(last?.seq??0)+1;
  const num=invoiceNumber(year,seq,test);
  try{
   const created=await Invoice.create({fy,seq,number:num,storeId:b.storeId,...key,issuedAt:at,data});
   if(owner?.email&&!test)void emailInvoice(created,{name:owner.name??'',email:owner.email},dayLabel);
   return;
  }
  catch(e:any){if(e?.code!==11000)throw e;if(await Invoice.exists(key))return}
 }
 throw new Error('Could not number the invoice.');
}
async function emailInvoice(inv:any,owner:{name:string;email:string},dayLabel?:string):Promise<boolean>{
 if(!mailReady()||!owner.email)return false;
 const claimed=await Invoice.findOneAndUpdate({_id:inv._id,emailedAt:null},{$set:{emailedAt:new Date()}},{new:true}).lean() as any;
 if(!claimed)return false;
 const d=claimed.data??{};
 const origin=(process.env.APP_ORIGIN??'https://pharmacy.urbexon.in').trim().replace(/\/+$/,'');
 const dateStr=dayLabel??new Date(claimed.issuedAt).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
 const ok=await sendMail(owner,invoiceMail(brand(origin),owner.name,{
  number:claimed.number,
  issuedAt:dateStr,
  description:d.item?.description??'Pharmacy website subscription',
  totalPaise:d.total??0,
  taxablePaise:d.taxable??0,
  cgstPaise:d.cgst??0,
  sgstPaise:d.sgst??0,
  igstPaise:d.igst??0,
  percent:d.percent??0,
  reference:d.payment?.reference??claimed.providerId,
  storeId:String(claimed.storeId)
 }));
 if(!ok)await Invoice.updateOne({_id:inv._id},{$set:{emailedAt:null}});
 return ok;
}
/** One invoice for every paid cycle. A failure here never blocks payment processing; the next look retries it. */
export async function ensureInvoices(b:any){
 if(!b?.providerId||!b.amount||!b.creditedCount)return;
 const problem=invoiceSetupProblem();
 if(problem){console.error('Invoice not issued:',problem);return}
 try{
  const existing=await Invoice.find({providerId:b.providerId}).select('cycle emailedAt issuedAt number data storeId providerId').lean() as any[];
  const have=new Set(existing.map(x=>x.cycle));
  for(let cycle=1;cycle<=b.creditedCount;cycle++)if(!have.has(cycle))await issue(b,cycle);
  if(mailReady()&&b.testMode!==true){
   const pending=existing.filter(x=>!x.emailedAt);
   if(pending.length){
    const owner=await User.findById(b.owner).select('name email').lean() as any;
    if(owner?.email)for(const inv of pending)void emailInvoice(inv,{name:owner.name??'',email:owner.email});
   }
  }
 }catch(e:any){console.error('Invoice could not be issued.',e?.message)}
}
export const invoicesOf=async(storeId:unknown,test:boolean)=>(await Invoice.find({storeId,fy:test?/^T/:/^\d/}).sort({issuedAt:-1,seq:-1}).limit(120).lean()).map((i:any)=>({number:i.number,issuedAt:i.issuedAt,emailedAt:i.emailedAt??null,...i.data}));

export async function resendInvoiceEmail(req:Request,res:Response){
 const id=String(req.params.id),number=decodeURIComponent(String(req.params.number??''));
 if(!mongoose.isValidObjectId(id)||!number)throw fail(404,'Invoice not found.');
 if(!mailReady())throw fail(503,'Email service is not configured yet. Please download the invoice directly.');
 const s=await Store.findOne({_id:id,owner:res.locals.user._id}).select('_id').lean();
 if(!s)throw fail(404,'Store not found.');
 const inv=await Invoice.findOne({storeId:s._id,number}).lean() as any;
 if(!inv)throw fail(404,'Invoice not found.');
 const d=inv.data??{};
 const origin=(process.env.APP_ORIGIN??'https://pharmacy.urbexon.in').trim().replace(/\/+$/,'');
 const dateStr=new Date(inv.issuedAt).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
 const ok=await sendMail({name:res.locals.user.name,email:res.locals.user.email},invoiceMail(brand(origin),res.locals.user.name,{
  number:inv.number,issuedAt:dateStr,description:d.item?.description??'Pharmacy website subscription',
  totalPaise:d.total??0,taxablePaise:d.taxable??0,cgstPaise:d.cgst??0,sgstPaise:d.sgst??0,igstPaise:d.igst??0,
  percent:d.percent??0,reference:d.payment?.reference??inv.providerId,storeId:String(inv.storeId)
 }));
 if(!ok)throw fail(502,'Could not send email right now. Please try again or download the invoice.');
 await Invoice.updateOne({_id:inv._id},{$set:{emailedAt:new Date()}});
 res.json({ok:true,message:'Invoice '+inv.number+' sent to '+res.locals.user.email});
}

const detailsInput=z.object({gstin:z.string().trim().toUpperCase().refine(v=>!v||(gstinPattern.test(v)&&!!states[v.slice(0,2)]),'Enter a valid 15 character GSTIN.'),state:z.string().refine(v=>!v||!!states[v],'Choose a state.')}).strict();
export async function saveBillingDetails(req:Request,res:Response){
 const id=String(req.params.id);
 if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');
 const next=detailsInput.parse(req.body);
 const r=await Store.updateOne({_id:id,owner:res.locals.user._id},{$set:{billingDetails:next}});
 if(!r.matchedCount)throw fail(404,'Store not found.');
 res.json(next);
}

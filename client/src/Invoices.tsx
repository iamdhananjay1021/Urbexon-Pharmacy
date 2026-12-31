import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,Check,Download,Eye,Mail,MapPin,Phone,Printer,Send,X} from 'lucide-react';
import {api} from './api';
import {dateLabel} from './types';
import Logo from './Logo';
import {useToast} from './Toast';

export type Invoice={number:string;issuedAt:string;emailedAt?:string|null;
 supplier:{name:string;address:string;gstin:string;state:string;phone:string;email:string;sac:string;signatory:string;signature:string};
 customer:{name:string;contact:string;email:string;phone:string;address:string;gstin:string;licenseNumber:string};
 item:{description:string;detail:string};placeOfSupply:{code:string;name:string}|null;percent:number;taxable:number;cgst:number;sgst:number;igst:number;total:number;words:string;
 payment:{method:string;reference:string}};
type Data={invoices:Invoice[];details:{gstin:string;state:string};states:Record<string,string>;waiting:boolean};
const rupees=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=(at:string)=>new Date(at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const esc=(s:string)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

export function downloadInvoiceHtml(inv:Invoice){
 const {supplier:from,customer:to}=inv,taxed=!!from.gstin&&inv.percent>0,half=inv.percent/2;
 const host=typeof window!=='undefined'?window.location.host:'pharmacy.urbexon.in';
 const taxRows=taxed
  ? `<p><span>Taxable value</span><b>${esc(rupees(inv.taxable))}</b></p>`+(inv.igst>0
    ? `<p><span>IGST (${inv.percent}%)</span><b>${esc(rupees(inv.igst))}</b></p>`
    : `<p><span>CGST (${half}%)</span><b>${esc(rupees(inv.cgst))}</b></p><p><span>SGST (${half}%)</span><b>${esc(rupees(inv.sgst))}</b></p>`)
  : '';
 const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${taxed?'Tax Invoice':'Receipt'} ${esc(inv.number)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:24px;background:#f4f7f6;font-family:Arial,Helvetica,sans-serif;color:#1d2a26;font-size:13px;line-height:1.55}
.toolbar{max-width:794px;margin:0 auto 14px;display:flex;justify-content:flex-end;gap:10px}
.toolbar button{padding:9px 16px;border-radius:8px;border:0;background:#125c49;color:#fff;font-weight:700;cursor:pointer;font-size:13px}
.inv{max-width:794px;margin:0 auto;background:#fff;border:1px solid #dfe7e3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
p{margin:0}h3{margin:0 0 4px;font-size:13px;color:#1f9d74}
.top{display:flex;justify-content:space-between;gap:24px;padding-right:40px}
.brand{background:#0f4032;color:#fff;padding:32px 72px 32px 40px;min-width:340px;clip-path:polygon(0 0,100% 0,80% 100%,0 100%)}
.brand strong{display:block;font-size:24px;line-height:1.1}.brand small{font-size:10px;letter-spacing:2px;color:#a9dfd0}
.title{padding-top:26px;text-align:right}.title h2{margin:0 0 8px;font-size:28px;color:#1f9d74}
.title dl{display:grid;grid-template-columns:auto auto;gap:2px 14px;margin:0;font-size:12px;justify-content:end}
.title dt{font-weight:700;text-align:left}.title dd{margin:0}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:32px;padding:24px 40px}
.parties section>strong{display:block;font-size:18px;margin-bottom:2px}.parties section:last-child{text-align:right}
table{width:calc(100% - 80px);margin:0 40px;border-collapse:separate;border-spacing:3px 0}
th{background:#0f4032;color:#fff;padding:12px 10px;font-size:11px;text-transform:uppercase;text-align:center}
th:nth-child(-n+2){background:#1f9d74}th:nth-child(2){text-align:left}
td{background:#f4f7f6;padding:14px 10px;text-align:center}td:nth-child(2){text-align:left}
td small{display:block;color:#5a6e65}
.bottom{display:flex;justify-content:space-between;gap:28px;padding:20px 40px 8px}
.bottom p{display:flex;justify-content:space-between;gap:16px;padding:3px 0}
.pay{min-width:260px}.pay p{justify-content:flex-start}.pay span{min-width:74px;color:#5a6e65}
.totals{min-width:240px}.total{background:#1f9d74;color:#fff;padding:12px 14px;margin-top:8px;font-size:16px;font-weight:700}
.words{padding:8px 40px 0;font-weight:600}.words span{color:#5a6e65;font-weight:400}
.sign{display:flex;justify-content:space-between;align-items:flex-end;gap:32px;padding:26px 40px 28px}
.sign section{max-width:360px}.sign>div{text-align:center;min-width:210px}
.sign img{max-width:170px;max-height:56px}.sign>div p{border-top:1px solid #c5d3cc;padding-top:6px;margin-top:40px}
.foot{display:flex;justify-content:space-between;align-items:center;gap:16px;background:#0f4032;color:#fff;padding:18px 40px;font-size:12px}
@media print{@page{size:A4;margin:0}body{padding:0;background:#fff}.toolbar{display:none}.inv{border:0}}
</style></head><body>
<div class="toolbar"><button onclick="window.print()">Print / Save as PDF</button></div>
<article class="inv">
 <header class="top">
  <div class="brand"><strong>urbexon.</strong><small>PHARMACY</small></div>
  <div class="title"><h2>${taxed?'TAX INVOICE':'RECEIPT'}</h2>
   <dl><dt>Number</dt><dd>${esc(inv.number)}</dd><dt>Date</dt><dd>${esc(day(inv.issuedAt))}</dd>${inv.placeOfSupply?`<dt>Place of supply</dt><dd>${esc(inv.placeOfSupply.name)} (${esc(inv.placeOfSupply.code)})</dd><dt>Reverse charge</dt><dd>No</dd>`:''}</dl>
  </div>
 </header>
 <div class="parties">
  <section><h3>Invoice to</h3><strong>${esc(to.name)}</strong>${to.contact?`<p>${esc(to.contact)}</p>`:''}${to.address?`<p>${esc(to.address)}</p>`:''}${to.phone?`<p>Phone: ${esc(to.phone)}</p>`:''}${to.email?`<p>Email: ${esc(to.email)}</p>`:''}${to.gstin?`<p><b>GSTIN: ${esc(to.gstin)}</b></p>`:''}${to.licenseNumber?`<p>Drug licence: ${esc(to.licenseNumber)}</p>`:''}</section>
  <section><h3>Invoice from</h3><strong>${esc(from.name)}</strong>${from.address?`<p>${esc(from.address)}</p>`:''}${from.phone?`<p>Phone: ${esc(from.phone)}</p>`:''}${from.email?`<p>Email: ${esc(from.email)}</p>`:''}${from.gstin?`<p><b>GSTIN: ${esc(from.gstin)}</b></p>`:''}</section>
 </div>
 <table><thead><tr><th>No.</th><th>Description</th>${taxed?'<th>SAC</th>':''}<th>Rate</th><th>Qty</th><th>Amount</th></tr></thead>
 <tbody><tr><td>01</td><td><strong>${esc(inv.item.description)}</strong><small>${esc(inv.item.detail)}</small></td>${taxed?`<td>${esc(from.sac)}</td>`:''}<td>${esc(rupees(inv.taxable))}</td><td>1</td><td>${esc(rupees(inv.taxable))}</td></tr></tbody></table>
 <div class="bottom">
  <section class="pay"><h3>Payment</h3><p><span>Status</span><b>Paid</b></p><p><span>Method</span><b>${esc(inv.payment.method)}</b></p><p><span>Reference</span><b>${esc(inv.payment.reference)}</b></p></section>
  <section class="totals">${taxRows}<p class="total"><span>Total</span><b>${esc(rupees(inv.total))}</b></p></section>
 </div>
 <p class="words"><span>Amount in words:</span> ${esc(inv.words)}</p>
 <div class="sign">
  <section><h3>Terms</h3><p>Subscription fee for website hosting and management. Cancellation and refunds follow our policy at ${esc(host)}/refund-policy.</p></section>
  <div>${from.signature?`<img src="${esc(from.signature)}" alt="Signature"/>`:''}<p>${from.signatory?`<b>${esc(from.signatory)}</b><br/>`:''}Authorised signatory<br/>for ${esc(from.name)}</p></div>
 </div>
 <footer class="foot"><div>${esc([from.phone,from.email,host].filter(Boolean).join(' · '))}</div><strong>Thank you for your business</strong></footer>
</article></body></html>`;
 const safeName=inv.number.replace(/[^a-zA-Z0-9_-]/g,'-');
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;a.download=`urbexon-invoice-${safeName}.html`;
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}

export function InvoiceSheet({inv}:{inv:Invoice}){
 const {supplier:from,customer:to}=inv,taxed=!!from.gstin&&inv.percent>0,half=inv.percent/2;
 return <article className="inv">
  <header className="inv-top">
   <div className="inv-brand"><Logo light/></div>
   <div className="inv-title"><h2>{taxed?'TAX INVOICE':'RECEIPT'}</h2>
    <dl><dt>Number</dt><dd>{inv.number}</dd><dt>Date</dt><dd>{day(inv.issuedAt)}</dd>{inv.placeOfSupply&&<><dt>Place of supply</dt><dd>{inv.placeOfSupply.name} ({inv.placeOfSupply.code})</dd><dt>Reverse charge</dt><dd>No</dd></>}</dl>
   </div>
  </header>
  <div className="inv-parties">
   <section><h3>Invoice to</h3><strong>{to.name}</strong>{to.contact&&<p>{to.contact}</p>}{to.address&&<p>{to.address}</p>}{to.phone&&<p>Phone: {to.phone}</p>}{to.email&&<p>Email: {to.email}</p>}{to.gstin&&<p><b>GSTIN: {to.gstin}</b></p>}{to.licenseNumber&&<p>Drug licence: {to.licenseNumber}</p>}</section>
   <section><h3>Invoice from</h3><strong>{from.name}</strong>{from.address&&<p>{from.address}</p>}{from.phone&&<p>Phone: {from.phone}</p>}{from.email&&<p>Email: {from.email}</p>}{from.gstin&&<p><b>GSTIN: {from.gstin}</b></p>}</section>
  </div>
  <table className="inv-items"><thead><tr><th>No.</th><th>Description</th>{taxed&&<th>SAC</th>}<th>Rate</th><th>Qty</th><th>Amount</th></tr></thead>
   <tbody><tr><td>01</td><td><strong>{inv.item.description}</strong><small>{inv.item.detail}</small></td>{taxed&&<td>{from.sac}</td>}<td>{rupees(inv.taxable)}</td><td>1</td><td>{rupees(inv.taxable)}</td></tr></tbody></table>
  <div className="inv-bottom">
   <section className="inv-pay"><h3>Payment</h3><p><span>Status</span><b>Paid</b></p><p><span>Method</span><b>{inv.payment.method}</b></p><p><span>Reference</span><b>{inv.payment.reference}</b></p></section>
   <section className="inv-totals">
    {taxed&&<><p><span>Taxable value</span><b>{rupees(inv.taxable)}</b></p>
     {inv.igst>0?<p><span>IGST ({inv.percent}%)</span><b>{rupees(inv.igst)}</b></p>:<><p><span>CGST ({half}%)</span><b>{rupees(inv.cgst)}</b></p><p><span>SGST ({half}%)</span><b>{rupees(inv.sgst)}</b></p></>}</>}
    <p className="inv-total"><span>Total</span><b>{rupees(inv.total)}</b></p>
   </section>
  </div>
  <p className="inv-words"><span>Amount in words:</span> {inv.words}</p>
  <div className="inv-sign">
   <section><h3>Terms</h3><p>Subscription fee for website hosting and management. Cancellation and refunds follow our policy at {window.location.host}/refund-policy.</p></section>
   <div>{from.signature?<img src={from.signature} alt="Signature"/>:<span/>}<p>{from.signatory&&<b>{from.signatory}</b>}Authorised signatory<br/>for {from.name}</p></div>
  </div>
  <footer className="inv-foot">
   <div>{from.phone&&<span><Phone size={13}/>{from.phone}</span>}{from.email&&<span><Mail size={13}/>{from.email}</span>}<span><MapPin size={13}/>{window.location.host}</span></div>
   <strong>Thank you for your business</strong>
  </footer>
 </article>;
}

export default function Invoices({path,refreshKey}:{path:string;refreshKey:string}){
 const toast=useToast();
 const [data,setData]=useState<Data|null>(null),[open,setOpen]=useState<Invoice|null>(null),[draft,setDraft]=useState({gstin:'',state:''}),[error,setError]=useState(''),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false),[emailing,setEmailing]=useState('');
 const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
 useEffect(()=>{let current=true;setOpen(null);api<Data>(path+'/invoices').then(d=>{if(current){setData(d);setDraft(d.details)}}).catch(e=>{if(current)setError(message(e))});return()=>{current=false}},[path,refreshKey]);
 useEffect(()=>{
  if(!open)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(null)};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[open]);
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');setSaved(false);
  try{
   setDraft(await api<Data['details']>(path+'/details','PUT',draft));
   setSaved(true);
   toast.success('Billing details saved. New invoices will use these.');
  }catch(e){
   const msg=message(e);setError(msg);toast.error(msg);
  }finally{setBusy(false)}
 }
 async function sendEmail(inv:Invoice){
  setEmailing(inv.number);
  try{
   const res=await api<{ok:boolean;message:string}>(path+'/invoices/'+encodeURIComponent(inv.number)+'/email','POST',{});
   toast.success(res.message||'Invoice sent to your email.');
   const now=new Date().toISOString();
   setData(prev=>prev?{...prev,invoices:prev.invoices.map(x=>x.number===inv.number?{...x,emailedAt:now}:x)}:prev);
   setOpen(prev=>prev&&prev.number===inv.number?{...prev,emailedAt:now}:prev);
  }catch(e){
   toast.error(message(e));
  }finally{setEmailing('')}
 }
 function download(inv:Invoice){
  downloadInvoiceHtml(inv);
  toast.success('Invoice '+inv.number+' downloaded.');
 }
 const problem=error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>;
 if(!data)return <section className="card">{problem||<Loader label="Loading invoices…"/>}</section>;
 return <>
  <section className="card" id="invoices-section"><h2>Invoices</h2><p>One invoice for every payment. Download anytime or send a copy to your email.</p>
   {problem}
   <form className="inv-details" onSubmit={save}>
    <label className="field"><span>Your GSTIN (optional)</span><input maxLength={15} value={draft.gstin} onChange={e=>{setSaved(false);setDraft({...draft,gstin:e.target.value.toUpperCase()})}} autoCapitalize="characters" spellCheck={false}/></label>
    <label className="field"><span>State</span><select value={draft.state} onChange={e=>{setSaved(false);setDraft({...draft,state:e.target.value})}}><option value="">Take from address</option>{Object.entries(data.states).sort((a,b)=>a[1].localeCompare(b[1])).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
    <button className="btn secondary" disabled={busy}>Save details</button>
   </form>
   {saved&&<p className="tiny" role="status"><Check size={14}/> Saved. New invoices will use these.</p>}
   {data.waiting&&data.invoices.length===0&&<p className="tiny muted spaced">Invoices are being set up. Yours will appear here shortly after payment.</p>}
   {data.invoices.length===0?<p className="muted spaced">No invoice yet.</p>:<div className="table-wrap spaced"><table><thead><tr><th>Number</th><th>Date</th><th>Amount</th><th>Email</th><th>Actions</th></tr></thead><tbody>{data.invoices.map(i=><tr key={i.number}><td><strong>{i.number}</strong></td><td>{dateLabel(i.issuedAt)}</td><td>{rupees(i.total)}</td><td>{i.emailedAt?<span className="inv-mail-badge"><Check size={12}/> Sent</span>:<span className="tiny muted">Not sent</span>}</td><td><div className="inv-row-actions"><button type="button" className="btn secondary btn-sm" onClick={()=>setOpen(i)}><Eye size={14}/> View</button><button type="button" className="btn secondary btn-sm" onClick={()=>download(i)}><Download size={14}/> Download</button><button type="button" className="btn secondary btn-sm" disabled={emailing===i.number} onClick={()=>void sendEmail(i)}><Send size={14}/> {emailing===i.number?'Sending…':'Email'}</button></div></td></tr>)}</tbody></table></div>}
  </section>
  {open&&<div className="ux-modal-backdrop receipt" role="dialog" aria-modal="true" aria-label={'Invoice '+open.number} onClick={e=>{if(e.target===e.currentTarget)setOpen(null)}}>
   <div className="ux-modal ux-modal-lg">
    <div className="ux-modal-head inv-actions">
     <div><h3>Invoice {open.number}</h3><p className="tiny muted">{dateLabel(open.issuedAt)} · {rupees(open.total)}</p></div>
     <div className="actions">
      <button type="button" className="btn primary btn-sm" onClick={()=>window.print()}><Printer size={15}/> Print / PDF</button>
      <button type="button" className="btn secondary btn-sm" onClick={()=>download(open)}><Download size={15}/> Download</button>
      <button type="button" className="btn secondary btn-sm" disabled={emailing===open.number} onClick={()=>void sendEmail(open)}><Send size={15}/> {emailing===open.number?'Sending…':'Email me'}</button>
      <button type="button" className="icon-btn" aria-label="Close invoice" onClick={()=>setOpen(null)}><X size={18}/></button>
     </div>
    </div>
    <div className="ux-modal-body inv-scroll"><InvoiceSheet inv={open}/></div>
   </div>
  </div>}
 </>;
}

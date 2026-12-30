import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,Check,Mail,MapPin,Phone,Printer} from 'lucide-react';
import {api} from './api';
import {dateLabel} from './types';
import Logo from './Logo';

export type Invoice={number:string;issuedAt:string;
 supplier:{name:string;address:string;gstin:string;state:string;phone:string;email:string;sac:string;signatory:string;signature:string};
 customer:{name:string;contact:string;email:string;phone:string;address:string;gstin:string;licenseNumber:string};
 item:{description:string;detail:string};placeOfSupply:{code:string;name:string}|null;percent:number;taxable:number;cgst:number;sgst:number;igst:number;total:number;words:string;
 payment:{method:string;reference:string}};
type Data={invoices:Invoice[];details:{gstin:string;state:string};states:Record<string,string>;waiting:boolean};
const rupees=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=(at:string)=>new Date(at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});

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
 const [data,setData]=useState<Data|null>(null),[open,setOpen]=useState<Invoice|null>(null),[draft,setDraft]=useState({gstin:'',state:''}),[error,setError]=useState(''),[saved,setSaved]=useState(false),[busy,setBusy]=useState(false);
 const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
 useEffect(()=>{let current=true;setOpen(null);api<Data>(path+'/invoices').then(d=>{if(current){setData(d);setDraft(d.details)}}).catch(e=>{if(current)setError(message(e))});return()=>{current=false}},[path,refreshKey]);
 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');setSaved(false);
  try{setDraft(await api<Data['details']>(path+'/details','PUT',draft));setSaved(true)}catch(e){setError(message(e))}finally{setBusy(false)}
 }
 const problem=error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>;
 if(!data)return <section className="card">{problem||<Loader label="Loading invoices…"/>}</section>;
 return <>
  <section className="card"><h2>Invoices</h2><p>One invoice for every payment. Set your details before paying: an issued invoice does not change.</p>
   {problem}
   <form className="inv-details" onSubmit={save}>
    <label className="field"><span>Your GSTIN (optional)</span><input maxLength={15} value={draft.gstin} onChange={e=>{setSaved(false);setDraft({...draft,gstin:e.target.value.toUpperCase()})}} autoCapitalize="characters" spellCheck={false}/></label>
    <label className="field"><span>State</span><select value={draft.state} onChange={e=>{setSaved(false);setDraft({...draft,state:e.target.value})}}><option value="">Take from address</option>{Object.entries(data.states).sort((a,b)=>a[1].localeCompare(b[1])).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
    <button className="btn secondary" disabled={busy}>Save details</button>
   </form>
   {saved&&<p className="tiny" role="status"><Check size={14}/> Saved. New invoices will use these.</p>}
   {data.waiting&&data.invoices.length===0&&<p className="tiny muted spaced">Invoices are being set up. Yours will appear here shortly after payment.</p>}
   {data.invoices.length===0?<p className="muted spaced">No invoice yet.</p>:<div className="table-wrap spaced"><table><thead><tr><th>Number</th><th>Date</th><th>Amount</th><th>Action</th></tr></thead><tbody>{data.invoices.map(i=><tr key={i.number}><td>{i.number}</td><td>{dateLabel(i.issuedAt)}</td><td>{rupees(i.total)}</td><td><button type="button" className="btn secondary" onClick={()=>setOpen(i)}>View</button></td></tr>)}</tbody></table></div>}
  </section>
  {open&&<section className="inv-view receipt">
   <div className="actions inv-actions"><button type="button" className="btn primary" onClick={()=>window.print()}><Printer size={16}/> Print or save PDF</button><button type="button" className="btn secondary" onClick={()=>setOpen(null)}>Close</button></div>
   <div className="inv-scroll"><InvoiceSheet inv={open}/></div>
  </section>}
 </>;
}

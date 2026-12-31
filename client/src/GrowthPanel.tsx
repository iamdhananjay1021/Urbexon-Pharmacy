import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,Lock,MessageCircle,Phone,Plus,Trash2,X} from 'lucide-react';
import {api} from './api';
import {dateLabel,type Store} from './types';
import type {Timing} from './openStatus';
import type {Offer} from './StoreExtras';
import {useToast} from './Toast';

export type Features={report:boolean;qr:boolean;alerts:boolean;offers:boolean;openStatus:boolean};
export type Extras=Timing&{offers:Offer[]};
export type Report={days:{day:string;views:number}[];totals:{views:number;qrScans:number;calls:number;whatsapp:number;directions:number;medicineViews:number};top:{medicine:string;views:number}[]};
export type AlertRow={id:string;medicine:string;name:string;phone:string;status:'new'|'informed';createdAt:string};
type Data={features:Features;extras:Extras;report:Report|null;alerts:AlertRow[]};
const errText=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export function ReportView({report}:{report:Report}){
 const t=report.totals,max=Math.max(1,...report.days.map(d=>d.views));
 const tiles:[string,number][]=[['Website visits',t.views],['From counter QR',t.qrScans],['Call taps',t.calls],['WhatsApp taps',t.whatsapp],['Direction taps',t.directions],['Medicines opened',t.medicineViews]];
 return <>
  <div className="gp-tiles">{tiles.map(([label,n])=><div key={label}><strong>{n.toLocaleString('en-IN')}</strong><span>{label}</span></div>)}</div>
  <div className="gp-bars" role="img" aria-label={`Visits per day, last 30 days. ${t.views} in total, ${max} on the busiest day.`}>{report.days.map(d=><i key={d.day} title={`${d.day}: ${d.views}`} style={{height:Math.max(3,d.views/max*100)+'%'}}/>)}</div>
  <p className="tiny muted">Visits per day, last 30 days.</p>
  {report.top.length>0&&<div className="table-wrap spaced"><table><thead><tr><th>Most opened medicine</th><th>Times</th></tr></thead><tbody>{report.top.map(m=><tr key={m.medicine}><td>{m.medicine}</td><td>{m.views}</td></tr>)}</tbody></table></div>}
 </>;
}
function Locked({onUpgrade}:{onUpgrade:()=>void}){
 return <div className="gp-locked"><Lock size={18}/><span>Not included in your plan.</span><button type="button" className="btn secondary" onClick={onUpgrade}>See plans</button></div>;
}
export function NoticeFields({draft,set}:{draft:Extras;set:(patch:Partial<Extras>)=>void}){
 const setOffer=(i:number,patch:Partial<Offer>)=>set({offers:draft.offers.map((o,n)=>n===i?{...o,...patch}:o)});
 return <>
     {draft.offers.map((o,i)=><div className="gp-offer" key={i}>
      <label className="field"><span>Title</span><input required maxLength={60} value={o.title} onChange={e=>setOffer(i,{title:e.target.value})} placeholder="Free BP check"/></label>
      <label className="field"><span>Detail (optional)</span><input maxLength={140} value={o.detail} onChange={e=>setOffer(i,{detail:e.target.value})} placeholder="Every Sunday, 10 AM to 1 PM"/></label>
      <button type="button" className="icon-btn" aria-label="Remove offer" onClick={()=>set({offers:draft.offers.filter((_,n)=>n!==i)})}><Trash2 size={16}/></button>
     </div>)}
     {draft.offers.length<4&&<button type="button" className="btn secondary spaced" onClick={()=>set({offers:[...draft.offers,{title:'',detail:''}]})}><Plus size={16}/> Add notice</button>}
 </>;
}
export function HoursFields({draft,set}:{draft:Extras;set:(patch:Partial<Extras>)=>void}){
 return <>
     <div className="form-grid spaced">
      <label className="field"><span>Opens at</span><input type="time" value={draft.openTime} onChange={e=>set({openTime:e.target.value})}/><small>Same opening and closing time means 24 hours.</small></label>
      <label className="field"><span>Closes at</span><input type="time" value={draft.closeTime} onChange={e=>set({closeTime:e.target.value})}/></label>
     </div>
     <fieldset className="gp-days"><legend>Weekly off</legend>{weekdays.map((d,i)=><label key={d}><input type="checkbox" checked={draft.closedDays.includes(i)} onChange={e=>set({closedDays:e.target.checked?[...draft.closedDays,i]:draft.closedDays.filter(x=>x!==i)})}/><span>{d}</span></label>)}</fieldset>
     <div className="form-grid spaced">
      <label className="field"><span>Holiday: closed till (optional)</span><input type="date" value={draft.closedUntil} onChange={e=>set({closedUntil:e.target.value})}/></label>
      <label className="field"><span>Holiday note (optional)</span><input maxLength={120} value={draft.closedNote} onChange={e=>set({closedNote:e.target.value})} placeholder="Closed for Holi"/></label>
     </div>
 </>;
}
export default function GrowthPanel({store,onUpgrade}:{store:Store;onUpgrade:()=>void}){
 const toast=useToast();
 const [data,setData]=useState<Data|null>(null),[draft,setDraft]=useState<Extras|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[delTarget,setDelTarget]=useState<AlertRow|null>(null);
 const base='/stores/'+store.id;
 async function load(keepDraft=false){setError('');try{const d=await api<Data>(base+'/growth');setData(d);if(!keepDraft)setDraft(d.extras)}catch(e){setError(errText(e))}}
 useEffect(()=>{void load()},[store.id]);
 async function save(e:FormEvent){
  e.preventDefault();if(!draft)return;setBusy(true);setError('');setNotice('');
  try{
   setDraft(await api<Extras>(base+'/extras','PUT',draft));
   const msg=store.published?'Saved. Your website shows it now.':'Saved. It will show once your website is published.';
   setNotice(msg);toast.success(msg);
  }
  catch(x){const msg=errText(x);setError(msg);toast.error(msg)}finally{setBusy(false)}
 }
 async function act(path:string,method:'POST'|'DELETE',successMsg:string){
  setBusy(true);setError('');
  try{await api(base+path,method,method==='POST'?{}:undefined);await load(true);toast.success(successMsg)}
  catch(x){const msg=errText(x);setError(msg);toast.error(msg)}finally{setBusy(false)}
 }
 if(!data||!draft)return <div className="card">{error?<><p role="alert">{error}</p><button type="button" className="btn secondary spaced" onClick={()=>void load()}>Retry</button></>:<Loader/>}</div>;
 const set=(patch:Partial<Extras>)=>{setDraft({...draft,...patch});setNotice('')};
 const f=data.features;
 const waLink=(a:AlertRow)=>'https://wa.me/91'+a.phone+'?text='+encodeURIComponent(`Hello${a.name?' '+a.name:''}, ${a.medicine} is now available at ${store.profile.name}.`);
 return <div className="form-stack">
  {error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>}
  <section className="card"><h2>Visitor report</h2><p>Counts only. Visitors are never identified.</p>{data.report?<ReportView report={data.report}/>:<Locked onUpgrade={onUpgrade}/>}</section>
  <section className="card"><h2>Stock alerts</h2><p>Customers waiting for a medicine that was out of stock. Requests are removed after 90 days.</p>
   {!f.alerts?<Locked onUpgrade={onUpgrade}/>:data.alerts.length===0?<p className="muted spaced">No requests yet. The “Notify me” button appears on out-of-stock medicines.</p>:
   <ul className="gp-alerts">{data.alerts.map(a=><li key={a.id}>
    <div><strong>{a.medicine}</strong><small>{a.name||'Name not given'} · +91 {a.phone} · {dateLabel(a.createdAt)}</small></div>
    <div className="gp-alert-actions">{a.status==='new'?<>
      <a className="btn secondary" href={'tel:+91'+a.phone}><Phone size={15}/> Call</a>
      <a className="btn secondary" href={waLink(a)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> WhatsApp</a>
      <button type="button" className="btn primary" disabled={busy} onClick={()=>void act('/alerts/'+a.id+'/informed','POST','Marked as informed.')}>Mark informed</button>
     </>:<span className="status live"><span/>Informed</span>}
     <button type="button" className="icon-btn" aria-label={'Delete request for '+a.medicine} disabled={busy} onClick={()=>setDelTarget(a)}><Trash2 size={16}/></button>
    </div></li>)}</ul>}
  </section>
  <form className="form-stack" onSubmit={save}>
   <section className="card"><h2>Offers and services</h2><p>Up to 4 short notices at the top of your website, such as a free BP check or your home delivery area. Do not advertise medicines.</p>
    {!f.offers?<Locked onUpgrade={onUpgrade}/>:<NoticeFields draft={draft} set={set}/>}
   </section>
   <section className="card"><h2>Opening hours</h2><p>Shows “Open now” or “Closed now” on your website, in India time.</p>
    {!f.openStatus?<Locked onUpgrade={onUpgrade}/>:<HoursFields draft={draft} set={set}/>}
   </section>
   {(f.offers||f.openStatus)&&<div className="actions">{notice&&<span className="gp-saved" role="status">{notice}</span>}<button className="btn primary" disabled={busy}>{busy?'Saving…':'Save offers and hours'}</button></div>}
  </form>
  {delTarget&&<div className="ux-modal-backdrop" role="dialog" aria-modal="true" aria-label="Delete alert" onClick={e=>{if(e.target===e.currentTarget)setDelTarget(null)}}>
   <div className="ux-modal">
    <div className="ux-modal-head"><h3>Delete stock alert?</h3><button type="button" className="icon-btn" aria-label="Close" onClick={()=>setDelTarget(null)}><X size={18}/></button></div>
    <div className="ux-modal-body"><p>Remove the alert request for <strong>{delTarget.medicine}</strong>?</p></div>
    <div className="ux-modal-foot"><button type="button" className="btn secondary" onClick={()=>setDelTarget(null)}>Cancel</button><button type="button" className="btn danger" onClick={()=>{const id=delTarget.id;setDelTarget(null);void act('/alerts/'+id,'DELETE','Stock alert deleted.')}}>Delete</button></div>
   </div>
  </div>}
 </div>;
}

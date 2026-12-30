import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,ChevronLeft,ChevronRight,Search,Trash2,X} from 'lucide-react';
import {api} from './api';
import {dateLabel,publicUrl,type TierId} from './types';
import {HoursFields,NoticeFields,ReportView,type AlertRow,type Extras,type Features,type Report} from './GrowthPanel';

type Row={id:string;slug:string;name:string;views:number;calls:number;whatsapp:number;openAlerts:number};
type List={items:Row[];total:number;page:number;limit:number};
type Switches=Features&{customDomain:boolean};
type Domain={host:string;status:'pending'|'verified'|'active';message:string;records:{type:string;name:string;value:string}[]}|null;
type Grant={tier:TierId;until:string}|null;
type Detail={grant:Grant;billingRequired:boolean;id:string;name:string;slug:string;domain:Domain;features:Switches;override:Partial<Switches>;extras:Extras;report:Report;alerts:AlertRow[]};
// Dates are chosen and shown in Indian time.
const indiaDay=(at:number)=>new Date(at+330*60_000).toISOString().slice(0,10);
const names:[keyof Switches,string][]=[['customDomain','Custom domain'],['report','Visitor report'],['qr','QR poster'],['alerts','Stock alerts'],['offers','Offers banner'],['openStatus','Open/closed badge']];
const errText=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

export default function AdminGrowth(){
 const [list,setList]=useState<List|null>(null),[page,setPage]=useState(1),[q,setQ]=useState(''),[draft,setDraft]=useState(''),[detail,setDetail]=useState<Detail|null>(null),[reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[host,setHost]=useState(''),[edit,setEdit]=useState<Extras|null>(null),[plan,setPlan]=useState<{tier:TierId;until:string}>({tier:'premium',until:''});
 const show=(d:Detail)=>{setDetail(d);setEdit(d.extras);setPlan({tier:d.grant?.tier??'premium',until:indiaDay(d.grant?Date.parse(d.grant.until):Date.now()+30*86400000)})};
 async function load(){setError('');try{setList(await api<List>('/admin/growth?'+new URLSearchParams({page:String(page),q})))}catch(e){setError(errText(e))}}
 useEffect(()=>{void load()},[page,q]);
 async function open(id:string){setError('');setReason('');setHost('');try{show(await api<Detail>('/admin/stores/'+id+'/growth'))}catch(e){setError(errText(e))}}
 async function change(path:string,method:'PUT'|'POST',body:object){
  if(!detail)return;
  if(reason.trim().length<5){setError('Write a reason of at least 5 characters first. It goes into the audit log.');return}
  setBusy(true);setError('');
  try{await api('/admin/stores/'+detail.id+path,method,{...body,reason});show(await api<Detail>('/admin/stores/'+detail.id+'/growth'));await load()}
  catch(e){setError(errText(e))}finally{setBusy(false)}
 }
 // Looking up DNS changes no setting, so it needs no reason.
 async function check(){
  if(!detail)return;setBusy(true);setError('');
  try{await api('/admin/stores/'+detail.id+'/domain/check','POST',{});show(await api<Detail>('/admin/stores/'+detail.id+'/growth'))}
  catch(e){setError(errText(e))}finally{setBusy(false)}
 }
 function search(e:FormEvent){e.preventDefault();setPage(1);setQ(draft.trim())}
 const problem=error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>;
 return <div className="form-stack">
  {!detail&&problem}
  <section className="card">
   <form className="search" onSubmit={search}><Search size={16}/><input aria-label="Search pharmacies" placeholder="Search pharmacy name or address" value={draft} onChange={e=>setDraft(e.target.value)}/></form>
   {!list?<Loader/>:list.items.length===0?<p className="muted spaced">No pharmacy found.</p>:<div className="table-wrap spaced"><table><thead><tr><th>Pharmacy</th><th>Visits (30 days)</th><th>Calls</th><th>WhatsApp</th><th>Open alerts</th><th>Action</th></tr></thead><tbody>{list.items.map(r=><tr key={r.id}><td><strong>{r.name}</strong><small className="table-secondary">{r.slug}</small></td><td>{r.views}</td><td>{r.calls}</td><td>{r.whatsapp}</td><td>{r.openAlerts}</td><td><button type="button" className="btn secondary" onClick={()=>void open(r.id)}>Manage</button></td></tr>)}</tbody></table></div>}
   {list&&list.total>list.limit&&<div className="admin-pagination"><span>Page {list.page} of {Math.ceil(list.total/list.limit)}</span><div><button type="button" className="btn secondary" aria-label="Previous page" disabled={page<=1} onClick={()=>setPage(page-1)}><ChevronLeft size={17}/></button><button type="button" className="btn secondary" aria-label="Next page" disabled={page*list.limit>=list.total} onClick={()=>setPage(page+1)}><ChevronRight size={17}/></button></div></div>}
  </section>
  {detail&&<div className="admin-overlay" role="dialog" aria-modal="true" aria-label="Pharmacy features"><div className="admin-drawer">
   <header><div><h2>{detail.name}</h2><p><a className="text-link" href={publicUrl(detail.slug)} target="_blank" rel="noreferrer">{detail.slug}</a></p></div><button type="button" className="icon-btn" aria-label="Close" onClick={()=>setDetail(null)}><X/></button></header>
   <div className="drawer-body">
    {problem}
    <label className="field"><span>Reason for your change</span><input maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="For example, free trial for one month"/></label>
    <form className="card" onSubmit={e=>{e.preventDefault();void change('/grant','PUT',plan)}}><h3>Free plan</h3>
     <p className="tiny">For a trial, a cash payment or an older client. It does not stop a Razorpay charge the owner already has.{!detail.billingRequired&&' Paid plans are not enforced yet, so this has no effect until BILLING_REQUIRED is on.'}</p>
     <p>{detail.grant?<><strong>{detail.grant.tier.replace(/^./,c=>c.toUpperCase())}</strong> {Date.parse(detail.grant.until)>Date.now()?'until':'ended on'} {dateLabel(detail.grant.until)}</>:'No free plan given.'}</p>
     <div className="gp-domain">
      <label className="field"><span>Plan</span><select value={plan.tier} onChange={e=>setPlan({...plan,tier:e.target.value as TierId})}><option value="starter">Starter</option><option value="pro">Pro</option><option value="premium">Premium</option></select></label>
      <label className="field"><span>Free until</span><input type="date" required min={indiaDay(Date.now())} value={plan.until} onChange={e=>setPlan({...plan,until:e.target.value})}/></label>
     </div>
     <div className="admin-action-list spaced"><button className="btn primary" disabled={busy}>{detail.grant?'Update free plan':'Give free plan'}</button>
      {detail.grant&&<button type="button" className="btn danger" disabled={busy} onClick={()=>{if(window.confirm('Remove the free plan from '+detail.name+'?'))void change('/grant','PUT',{tier:null,until:null})}}>Remove</button>}</div>
    </form>
    <section className="card"><h3>Features for this pharmacy</h3><p className="tiny">“Plan default” follows the Plans tab.</p>
     {names.map(([id,label])=><label className="gp-feature" key={id}><span>{label}<small>{detail.features[id]?'On now':'Off now'}</small></span>
      <select disabled={busy} value={detail.override[id]===undefined?'plan':detail.override[id]?'on':'off'} onChange={e=>void change('/features','PUT',{feature:id,value:e.target.value==='plan'?null:e.target.value==='on'})}><option value="plan">Plan default</option><option value="on">Always on</option><option value="off">Always off</option></select></label>)}
    </section>
    <section className="card"><h3>Custom domain</h3>
     {!detail.domain?<form className="gp-domain" onSubmit={e=>{e.preventDefault();void change('/domain/add','POST',{domain:host})}}>
       <label className="field"><span>Add a domain for this pharmacy</span><input required maxLength={300} value={host} onChange={e=>setHost(e.target.value)} placeholder="balajimedical.com" autoCapitalize="none" spellCheck={false}/></label>
       <button className="btn primary" disabled={busy||!detail.features.customDomain}>Add domain</button>
       {!detail.features.customDomain&&<p className="tiny">Set Custom domain to “Always on” above first.</p>}
     </form>:<>
       <p><strong className="dm-host">{detail.domain.host}</strong> · {detail.domain.status}{!detail.features.customDomain&&' · switched off'}</p>
       {detail.domain.message&&<p className="tiny">{detail.domain.message}</p>}
       <div className="table-wrap spaced"><table><thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead><tbody>{detail.domain.records.map(r=><tr key={r.type+r.name+r.value}><td>{r.type}</td><td><code>{r.name}</code></td><td><code className="gp-value">{r.value}</code></td></tr>)}</tbody></table></div>
       <div className="admin-action-list spaced">
        <button type="button" className="btn secondary" disabled={busy} onClick={()=>void check()}>Check records</button>
        {detail.domain.status==='verified'&&<button type="button" className="btn primary" disabled={busy} onClick={()=>void change('/domain','POST',{host:detail.domain!.host,action:'activate'})}>Activate</button>}
        <button type="button" className="btn danger" disabled={busy} onClick={()=>{if(window.confirm('Remove '+detail.domain!.host+'?'))void change('/domain','POST',{host:detail.domain!.host,action:'remove'})}}>Remove domain</button>
       </div></>}
    </section>
    {edit&&<form className="card" onSubmit={e=>{e.preventDefault();void change('/extras','PUT',{extras:edit})}}><h3>Edit offers and hours</h3>
     <NoticeFields draft={edit} set={patch=>setEdit({...edit,...patch})}/>
     <HoursFields draft={edit} set={patch=>setEdit({...edit,...patch})}/>
     <button className="btn primary spaced" disabled={busy}>Save for this pharmacy</button>
    </form>}
    <section className="card"><h3>Owner's notices</h3>{detail.extras.offers.length===0&&!detail.extras.closedNote?<p className="muted">Nothing written by the owner.</p>:<>
      <ul className="gp-notes">{detail.extras.offers.map((o,i)=><li key={i}><strong>{o.title}</strong> {o.detail}</li>)}{detail.extras.closedNote&&<li><strong>Holiday note:</strong> {detail.extras.closedNote}</li>}</ul>
      <button type="button" className="btn danger spaced" disabled={busy} onClick={()=>void change('/offers/clear','POST',{})}>Remove this text</button></>}
    </section>
    <section className="card"><h3>Stock alert requests</h3>{detail.alerts.length===0?<p className="muted">No requests.</p>:<ul className="gp-alerts">{detail.alerts.map(a=><li key={a.id}><div><strong>{a.medicine}</strong><small>{a.name||'Name not given'} · +91 {a.phone} · {dateLabel(a.createdAt)} · {a.status==='new'?'Waiting':'Informed'}</small></div><button type="button" className="icon-btn" aria-label={'Delete request for '+a.medicine} disabled={busy} onClick={()=>void change('/alerts/'+a.id+'/delete','POST',{})}><Trash2 size={16}/></button></li>)}</ul>}</section>
    <section className="card"><h3>Visitor report</h3><ReportView report={detail.report}/></section>
   </div>
  </div></div>}
 </div>;
}

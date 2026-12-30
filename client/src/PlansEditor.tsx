import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle} from 'lucide-react';
import {api} from './api';
import {dateLabel,type TierId} from './types';
import {money,yearlySaving} from './plans';
const flags=[['customDomain','Custom domain'],['report','Visitor report'],['qr','QR poster'],['alerts','Stock alerts'],['offers','Offers banner'],['openStatus','Open/closed badge']] as const;
type Flags=Record<typeof flags[number][0],boolean>;
type Setting={monthly:number;annual:number}&Flags;
type Data={revision:number;tiers:Record<TierId,Setting>;updatedAt:string|null};
type Draft=Record<TierId,{monthly:string;annual:string}&Flags>;
const pick=(t:Flags)=>Object.fromEntries(flags.map(([k])=>[k,t[k]])) as Flags;
const ids:[TierId,string][]=[['starter','Starter'],['pro','Pro'],['premium','Premium']];
const toDraft=(t:Data['tiers'])=>Object.fromEntries(ids.map(([id])=>[id,{monthly:String(t[id].monthly/100),annual:String(t[id].annual/100),...pick(t[id])}])) as Draft;
const paise=(v:string)=>Math.round(Number(v)*100);
export default function PlansEditor({onSaved}:{onSaved:(msg:string)=>void}){
 const [data,setData]=useState<Data|null>(null),[draft,setDraft]=useState<Draft|null>(null),[reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const show=(d:Data)=>{setData(d);setDraft(toDraft(d.tiers))};
 async function load(){setError('');try{show(await api<Data>('/admin/plans'))}catch(e){setError(e instanceof Error?e.message:'Something went wrong.')}}
 useEffect(()=>{void load()},[]);
 const set=(id:TierId,patch:Partial<Draft[TierId]>)=>setDraft(d=>d&&{...d,[id]:{...d[id],...patch}});
 async function save(e:FormEvent){
  e.preventDefault();if(!data||!draft)return;setBusy(true);setError('');
  try{
   const tiers=Object.fromEntries(ids.map(([id])=>[id,{monthly:paise(draft[id].monthly),annual:paise(draft[id].annual),...pick(draft[id])}]));
   show(await api<Data>('/admin/plans','PUT',{revision:data.revision,tiers,reason}));setReason('');onSaved('Plans saved. Prices and features are live now.');
  }catch(e){setError(e instanceof Error?e.message:'Something went wrong.')}finally{setBusy(false)}
 }
 if(!data||!draft)return <div className="card">{error?<><p role="alert">{error}</p><button className="btn secondary spaced" onClick={()=>void load()}>Retry</button></>:<Loader label="Loading plans…"/>}</div>;
 const changed=JSON.stringify(toDraft(data.tiers))!==JSON.stringify(draft);
 return <form className="form-stack" onSubmit={save}>
  {error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>}
  <div className="pe-grid">{ids.map(([id,name])=>{const t=draft[id],m=paise(t.monthly),a=paise(t.annual),off=yearlySaving({monthly:m||0,annual:a||0});return <fieldset className="card pe-card" key={id}><legend>{name}</legend>
   <label className="field"><span>Monthly price (₹)</span><input type="number" inputMode="numeric" required min={1} max={100000} step={1} value={t.monthly} onChange={e=>set(id,{monthly:e.target.value})}/></label>
   <label className="field"><span>Yearly price (₹)</span><input type="number" inputMode="numeric" required min={1} max={100000} step={1} value={t.annual} onChange={e=>set(id,{annual:e.target.value})}/></label>
   <p className="tiny muted">{off>0?'Yearly buyers save '+money(off)+'.':'Yearly costs the same as or more than 12 months.'}</p>
   {(m>1500000||a>1500000)&&<p className="tiny" role="alert">Above ₹15,000, autopay asks the buyer to approve every charge.</p>}
   {flags.map(([key,label])=><label className="pe-check" key={key}><input type="checkbox" checked={t[key]} onChange={e=>set(id,{[key]:e.target.checked})}/><span>{label}</span></label>)}
  </fieldset>})}</div>
  <section className="card"><h2>Save changes</h2><p>New prices apply to new subscriptions and plan changes; current subscribers keep the price they agreed to. Feature switches apply to every pharmacy on the plan at once.</p>
   <label className="field spaced"><span>Reason</span><input required minLength={5} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="For example, festival offer"/></label>
   <div className="actions spaced"><button type="button" className="btn secondary" disabled={busy||!changed} onClick={()=>setDraft(toDraft(data.tiers))}>Undo changes</button><button className="btn primary" disabled={busy||!changed||reason.trim().length<5}>{busy?'Saving…':'Save plans'}</button></div>
   {data.updatedAt&&<p className="tiny muted spaced">Last changed {dateLabel(data.updatedAt)}.</p>}</section>
 </form>
}

import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,Check,Clock,Copy,ExternalLink,Globe,RefreshCw} from 'lucide-react';
import {api} from './api';
import {dateLabel,type Store} from './types';
type RecordRow={type:string;name:string;value:string;purpose:string;optional?:boolean};
type Data={automatic:boolean;allowed:boolean;reason:string;domain:{host:string;status:'pending'|'verified'|'active';message:string;checkedAt:string|null;records:RecordRow[]}|null};
const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
const steps=['Add records','Confirm ownership','Website live'];
export default function DomainPanel({store,onActive,onUpgrade}:{store:Store;onActive:(host:string|null)=>void;onUpgrade:()=>void}){
 const [data,setData]=useState<Data|null>(null),[value,setValue]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[copied,setCopied]=useState('');
 const path='/stores/'+store.id+'/domain';
 const apply=(d:Data)=>{setData(d);onActive(d.domain?.status==='active'?d.domain.host:null)};
 async function run(work:()=>Promise<Data>){setBusy(true);setError('');try{apply(await work())}catch(e){setError(message(e))}finally{setBusy(false)}}
 useEffect(()=>{void run(()=>api<Data>(path))},[store.id]);
 const add=(e:FormEvent)=>{e.preventDefault();void run(async()=>{const d=await api<Data>(path,'POST',{domain:value});setValue('');return d})};
 async function copy(v:string){try{await navigator.clipboard.writeText(v);setCopied(v)}catch{setError('Copy the value manually.')}}
 if(!data)return <div className="card">{error?<><p role="alert">{error}</p><button className="btn secondary spaced" disabled={busy} onClick={()=>void run(()=>api<Data>(path))}>Retry</button></>:<Loader label="Loading domain settings…"/>}</div>;
 const d=data.domain,step=d?.status==='active'?3:d?.status==='verified'?2:d?1:0;
 return <div className="form-stack">
  {error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>}
  {!data.allowed&&<div className="notice warning"><AlertCircle size={18}/><span>{data.reason}</span><button type="button" className="text-link" onClick={onUpgrade}>View plans</button></div>}
  {!d?<section className="card"><div className="card-head"><div><h2>Use your own domain</h2><p>Customers can open your website at an address like balajimedical.com. Buy the domain from any seller first, such as GoDaddy, Hostinger or Namecheap.</p></div><Globe size={21}/></div>
   <form className="dm-add" onSubmit={add}><label className="field"><span>Your domain</span><input required value={value} maxLength={300} placeholder="balajimedical.com" autoCapitalize="none" spellCheck={false} disabled={!data.allowed} onChange={e=>setValue(e.target.value)}/></label><button className="btn primary" disabled={busy||!data.allowed}>{busy?'Adding…':'Add domain'}</button></form></section>
  :<section className="card"><div className="card-head"><div><h2 className="dm-host">{d.host}</h2><p>{d.status==='active'?'Your website is live on this domain.':'Finish these steps to open your website on this domain.'}</p></div>{d.status==='active'&&<a className="btn secondary" href={'https://'+d.host} target="_blank" rel="noreferrer">Open <ExternalLink size={16}/></a>}</div>
   <ol className="dm-steps">{steps.map((s,i)=><li key={s} className={i<step?'done':i===step?'now':''} aria-current={i===step?'step':undefined}><span>{i<step?<Check size={14}/>:i+1}</span>{s}</li>)}</ol>
   {d.message&&<div className="notice"><Clock size={18}/><span>{d.message}{d.checkedAt?' Last checked '+dateLabel(d.checkedAt)+'.':''}</span></div>}
   <h3 className="dm-sub">DNS records</h3><p className="tiny muted">{d.status==='active'?'Keep these records in place so your website stays online.':'Sign in where you bought the domain, open DNS settings and add these records. Remove any older A or CNAME record with the same name.'}</p>
   <div className="dm-records">{d.records.map(r=><div className="dm-record" key={r.type+r.name+r.value}><div><small>Type</small><strong>{r.type}</strong></div><div><small>Name</small><code>{r.name}</code></div><div className="dm-value"><small>Value</small><code>{r.value}</code></div><button type="button" className="btn secondary" aria-label={'Copy value of '+r.type+' record '+r.name} onClick={()=>void copy(r.value)}>{copied===r.value?<Check size={16}/>:<Copy size={16}/>} {copied===r.value?'Copied':'Copy'}</button><p>{r.purpose}{r.optional?' (recommended)':''}</p></div>)}</div>
   <div className="actions spaced"><button type="button" className="btn secondary" disabled={busy} onClick={()=>{if(window.confirm('Remove '+d.host+'? Your website will stop opening on this domain.'))void run(()=>api<Data>(path,'DELETE'))}}>Remove domain</button><button type="button" className="btn primary" disabled={busy||!data.allowed} onClick={()=>void run(()=>api<Data>(path+'/check','POST',{}))}><RefreshCw size={16}/> {busy?'Checking…':d.status==='active'?'Check again':'Check records'}</button></div>
   {!data.automatic&&d.status!=='active'&&<p className="tiny muted spaced">After ownership is confirmed, the Urbexon team connects your domain.</p>}
  </section>}
 </div>
}

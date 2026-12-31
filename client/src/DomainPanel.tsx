import Loader from './Loader';
import {useEffect,useState,type FormEvent} from 'react';
import {AlertCircle,Check,Clock,Copy,ExternalLink,Globe,MessageCircle,PhoneCall,RefreshCw,Sparkles,X} from 'lucide-react';
import {api} from './api';
import {dateLabel,runtime,type Store} from './types';
import {useToast} from './Toast';

type RecordRow={type:string;name:string;value:string;purpose:string;optional?:boolean};
type Data={automatic:boolean;allowed:boolean;reason:string;domain:{host:string;status:'pending'|'verified'|'active';message:string;checkedAt:string|null;records:RecordRow[]}|null};
const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
const steps=['Add records','Confirm ownership','Website live'];
const domainPackages=[
 {ext:'.in' as const,price:'₹1,500',label:'Best for Indian pharmacies',note:'1 year registration + DNS & SSL setup'},
 {ext:'.com' as const,price:'₹2,000',label:'Global brand trust',note:'1 year registration + DNS & SSL setup'},
];

export default function DomainPanel({store,onActive,onUpgrade}:{store:Store;onActive:(host:string|null)=>void;onUpgrade:()=>void}){
 const toast=useToast();
 const [data,setData]=useState<Data|null>(null),[value,setValue]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[copied,setCopied]=useState(''),[confirmRemove,setConfirmRemove]=useState(false);
 const [buyExt,setBuyExt]=useState<'.in'|'.com'>('.in'),[buyName,setBuyName]=useState(()=>store.profile.slug),[buyPhone,setBuyPhone]=useState(()=>store.profile.phone.replace(/[^0-9]/g,'').slice(-10)),[buyBusy,setBuyBusy]=useState(false),[buyDone,setBuyDone]=useState('');
 const path='/stores/'+store.id+'/domain';
 const apply=(d:Data)=>{setData(d);onActive(d.domain?.status==='active'?d.domain.host:null)};
 async function run(work:()=>Promise<Data>,successMsg?:string){
  setBusy(true);setError('');
  try{
   const res=await work();
   apply(res);
   if(successMsg)toast.success(successMsg);
  }catch(e){
   const msg=message(e);setError(msg);toast.error(msg);
  }finally{setBusy(false)}
 }
 useEffect(()=>{void run(()=>api<Data>(path))},[store.id]);
 const add=(e:FormEvent)=>{e.preventDefault();void run(async()=>{const d=await api<Data>(path,'POST',{domain:value});setValue('');return d},'Domain added. Please add the DNS records shown below.')};
 async function requestDomain(e:FormEvent){
  e.preventDefault();
  const cleanName=buyName.toLowerCase().trim().replace(/[^a-z0-9-]/g,'').replace(/^-|-$/g,'');
  const cleanPhone=buyPhone.replace(/[^0-9]/g,'').slice(-10);
  if(!cleanName){toast.error('Enter a valid domain name (letters, numbers, hyphens).');return}
  if(!/^[6-9]\d{9}$/.test(cleanPhone)){toast.error('Enter a valid 10-digit Indian mobile number.');return}
  const full=cleanName+buyExt,price=buyExt==='.in'?'₹1,500/yr':'₹2,000/yr';
  setBuyBusy(true);setBuyDone('');
  try{
   await api('/callbacks','POST',{name:`[Domain ${full} · ${price}] ${store.profile.name}`.slice(0,80),phone:cleanPhone});
   const msg=`Request sent for ${full} (${price}). Our team will call you shortly to confirm availability and complete setup.`;
   setBuyDone(msg);toast.success(msg,'Domain request received');
  }catch(err){toast.error(message(err))}
  finally{setBuyBusy(false)}
 }
 const cleanBuyName=buyName.toLowerCase().trim().replace(/[^a-z0-9-]/g,'').replace(/^-|-$/g,'')||store.profile.slug;
 const supportDigits=(runtime.supportPhone??'').replace(/[^0-9]/g,'');
 const supportWa=supportDigits?`https://wa.me/${supportDigits.length===10?'91'+supportDigits:supportDigits}?text=${encodeURIComponent(`Hello Urbexon, I want to buy the domain ${cleanBuyName}${buyExt} (${buyExt==='.in'?'₹1,500':'₹2,000'}/year) for ${store.profile.name}.`)}`:'';
 async function copy(v:string){try{await navigator.clipboard.writeText(v);setCopied(v);toast.success('DNS record value copied.')}catch{const msg='Copy the value manually.';setError(msg);toast.error(msg)}}
 if(!data)return <div className="card">{error?<><p role="alert">{error}</p><button className="btn secondary spaced" disabled={busy} onClick={()=>void run(()=>api<Data>(path))}>Retry</button></>:<Loader label="Loading domain settings…"/>}</div>;
 const d=data.domain,step=d?.status==='active'?3:d?.status==='verified'?2:d?1:0;
 return <div className="form-stack">
  {error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>}
  {!data.allowed&&<div className="notice warning"><AlertCircle size={18}/><span>{data.reason}</span><button type="button" className="text-link" onClick={onUpgrade}>View plans</button></div>}
  {!d?<><section className="card"><div className="card-head"><div><h2>Already own a domain?</h2><p>Connect a domain you bought from GoDaddy, Hostinger or Namecheap (e.g. balajimedical.com).</p></div><Globe size={21}/></div>
   <form className="dm-add" onSubmit={add}><label className="field"><span>Your domain</span><input required value={value} maxLength={300} placeholder="balajimedical.com" autoCapitalize="none" spellCheck={false} disabled={!data.allowed} onChange={e=>setValue(e.target.value)}/></label><button className="btn primary" disabled={busy||!data.allowed}>{busy?'Adding…':'Add domain'}</button></form></section>
   <section className="card dm-buy-card">
    <div className="card-head"><div><span className="dm-buy-kicker"><Sparkles size={13}/> Managed domain service</span><h2>Don’t have a domain? Get one from Urbexon</h2><p>Pay once a year — we register, configure DNS, enable SSL, and connect it to your pharmacy website.</p></div></div>
    <div className="dm-packages">
     {domainPackages.map(pkg=><button key={pkg.ext} type="button" className={'dm-pkg '+(buyExt===pkg.ext?'active':'')} onClick={()=>setBuyExt(pkg.ext)}>
      <div className="dm-pkg-top"><strong>{pkg.ext}</strong><span>{pkg.price} <small>/ year</small></span></div>
      <p>{pkg.label}</p>
      <small>{pkg.note}</small>
     </button>)}
    </div>
    {buyDone&&<div className="notice success spaced" role="status"><Check size={18}/><span>{buyDone}</span></div>}
    <form className="dm-buy-form" onSubmit={requestDomain}>
     <label className="field"><span>Desired domain name</span>
      <div className="input-prefix"><input required value={buyName} maxLength={48} onChange={e=>setBuyName(e.target.value.toLowerCase())} placeholder="balajimedical"/><span>{buyExt}</span></div>
     </label>
     <label className="field"><span>Your mobile number</span><input required type="tel" maxLength={10} value={buyPhone} onChange={e=>setBuyPhone(e.target.value.replace(/[^0-9]/g,''))} placeholder="9876543210"/></label>
     <div className="actions">
      <button className="btn primary" disabled={buyBusy}><PhoneCall size={15}/> {buyBusy?'Sending…':`Request ${cleanBuyName}${buyExt} (${buyExt==='.in'?'₹1,500':'₹2,000'}/yr)`}</button>
      {supportWa&&<a className="btn secondary" href={supportWa} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> Ask on WhatsApp</a>}
     </div>
    </form>
   </section></>
  :<section className="card"><div className="card-head"><div><h2 className="dm-host">{d.host}</h2><p>{d.status==='active'?'Your website is live on this domain.':'Finish these steps to open your website on this domain.'}</p></div>{d.status==='active'&&<a className="btn secondary" href={'https://'+d.host} target="_blank" rel="noreferrer">Open <ExternalLink size={16}/></a>}</div>
   <ol className="dm-steps">{steps.map((s,i)=><li key={s} className={i<step?'done':i===step?'now':''} aria-current={i===step?'step':undefined}><span>{i<step?<Check size={14}/>:i+1}</span>{s}</li>)}</ol>
   {d.message&&<div className="notice"><Clock size={18}/><span>{d.message}{d.checkedAt?' Last checked '+dateLabel(d.checkedAt)+'.':''}</span></div>}
   <h3 className="dm-sub">DNS records</h3><p className="tiny muted">{d.status==='active'?'Keep these records in place so your website stays online.':'Sign in where you bought the domain, open DNS settings and add these records. Remove any older A or CNAME record with the same name.'}</p>
   <div className="dm-records">{d.records.map(r=><div className="dm-record" key={r.type+r.name+r.value}><div><small>Type</small><strong>{r.type}</strong></div><div><small>Name</small><code>{r.name}</code></div><div className="dm-value"><small>Value</small><code>{r.value}</code></div><button type="button" className="btn secondary" aria-label={'Copy value of '+r.type+' record '+r.name} onClick={()=>void copy(r.value)}>{copied===r.value?<Check size={16}/>:<Copy size={16}/>} {copied===r.value?'Copied':'Copy'}</button><p>{r.purpose}{r.optional?' (recommended)':''}</p></div>)}</div>
   <div className="actions spaced"><button type="button" className="btn secondary" disabled={busy} onClick={()=>setConfirmRemove(true)}>Remove domain</button><button type="button" className="btn primary" disabled={busy||!data.allowed} onClick={()=>void run(()=>api<Data>(path+'/check','POST',{}),'DNS records checked.')}><RefreshCw size={16}/> {busy?'Checking…':d.status==='active'?'Check again':'Check records'}</button></div>
   {!data.automatic&&d.status!=='active'&&<p className="tiny muted spaced">After ownership is confirmed, the Urbexon team connects your domain.</p>}
  </section>}
  {confirmRemove&&d&&<div className="ux-modal-backdrop" role="dialog" aria-modal="true" aria-label="Remove domain" onClick={e=>{if(e.target===e.currentTarget)setConfirmRemove(false)}}>
   <div className="ux-modal">
    <div className="ux-modal-head"><h3>Remove {d.host}?</h3><button type="button" className="icon-btn" aria-label="Close" onClick={()=>setConfirmRemove(false)}><X size={18}/></button></div>
    <div className="ux-modal-body"><p>Your website will stop opening on this custom domain. You can still access it via your Urbexon address.</p></div>
    <div className="ux-modal-foot"><button type="button" className="btn secondary" onClick={()=>setConfirmRemove(false)}>Cancel</button><button type="button" className="btn danger" onClick={()=>{setConfirmRemove(false);void run(()=>api<Data>(path,'DELETE'),'Domain removed.')}}>Remove domain</button></div>
   </div>
  </div>}
 </div>
}

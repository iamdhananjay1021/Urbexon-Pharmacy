import {useEffect,useState,type FormEvent} from 'react';
import {Bell,CheckCircle2,Gift,X} from 'lucide-react';
import {api} from './api';
import {openStatus,type Timing} from './openStatus';
import type {Lang} from './StorefrontParts';

export type Offer={title:string;detail:string};
type EventType='view'|'qr'|'call'|'whatsapp'|'directions'|'medicine';
export const track=(slug:string,type:EventType,medicineId?:string)=>{
 void fetch('/api/public/'+encodeURIComponent(slug)+'/event',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({type,medicineId})}).catch(()=>{});
};
/** Counts one visit per browser tab, and taps on call, WhatsApp and directions links. */
export function useVisitTracking(slug:string,on:boolean){
 useEffect(()=>{
  if(!on)return;
  const key='ux-seen-'+slug;
  try{
   if(!sessionStorage.getItem(key)){
    sessionStorage.setItem(key,'1');track(slug,'view');
    if(new URLSearchParams(window.location.search).get('src')==='qr')track(slug,'qr');
   }
  }catch{track(slug,'view')}
  const onClick=(e:MouseEvent)=>{
   const href=(e.target as Element|null)?.closest?.('a')?.getAttribute('href')??'';
   if(href.startsWith('tel:'))track(slug,'call');
   else if(href.startsWith('https://wa.me/'))track(slug,'whatsapp');
   else if(href.startsWith('https://www.google.com/maps'))track(slug,'directions');
  };
  document.addEventListener('click',onClick,true);
  return()=>document.removeEventListener('click',onClick,true);
 },[slug,on]);
}
export function StoreNotices({timing,offers,lang='en'}:{timing:Timing|null|undefined;offers:Offer[];lang?:Lang}){
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{const id=window.setInterval(()=>setNow(new Date()),60_000);return()=>window.clearInterval(id)},[]);
 const status=openStatus(timing,now,lang);
 if(!status&&!offers.length)return null;
 return (
  <div className="sf-notices">
   <div className="sf-notices-wrap">
    {status&&<p className={'sf-open '+(status.open?'yes':'no')}><i aria-hidden="true"/><strong>{status.label}</strong>{status.note&&<span>{status.note}</span>}</p>}
    {offers.length>0&&<ul className="sf-offers">{offers.map((o,i)=><li key={i}><Gift size={18} aria-hidden="true"/><div><strong>{o.title}</strong>{o.detail&&<small>{o.detail}</small>}</div></li>)}</ul>}
   </div>
  </div>
 );
}
export function AlertDialog({slug,store,medicine,lang='en',onClose}:{slug:string;store:string;medicine:{id:string;medicine:string};lang?:Lang;onClose:()=>void}){
 const [name,setName]=useState(''),[phone,setPhone]=useState(''),[agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 const hi=lang==='hi';
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[onClose]);
 async function send(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{await api('/public/'+encodeURIComponent(slug)+'/alert','POST',{medicineId:medicine.id,name,phone,consent:true});setDone(true)}
  catch(x){setError(x instanceof Error?x.message:'Something went wrong.')}
  finally{setBusy(false)}
 }
 return (
  <div className="wn-modal-backdrop" role="dialog" aria-modal="true" aria-label={hi?'स्टॉक आने पर बताएँ':'Tell me when it is back'} onClick={onClose}>
   <div className="wn-modal single" onClick={e=>e.stopPropagation()}>
    <button type="button" className="wn-modal-close" aria-label="Close" onClick={onClose}><X size={19}/></button>
    <div className="wn-modal-body">
     <h2>{hi?'स्टॉक आने पर बताएँ':'Tell me when it is back'}</h2>
     <p><strong>{medicine.medicine}</strong></p>
     {done?<>
      <p className="sf-done" role="status"><CheckCircle2 size={20}/>{hi?`${store} को आपकी जानकारी मिल गई। दवा आने पर वे संपर्क करेंगे।`:`${store} has your request. They will contact you when it arrives.`}</p>
      <button type="button" className="sf-btn solid" onClick={onClose}>{hi?'ठीक है':'Done'}</button>
     </>:<form className="sf-form" onSubmit={send}>
      <label className="field"><span>{hi?'आपका नाम':'Your name'}</span><input maxLength={60} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label>
      <label className="field"><span>{hi?'मोबाइल नंबर':'Mobile number'}</span><input required inputMode="tel" autoComplete="tel" maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)}/></label>
      <label className="sf-consent"><input type="checkbox" required checked={agree} onChange={e=>setAgree(e.target.checked)}/><span>{hi?`इस दवा के लिए ${store} मुझे कॉल या WhatsApp कर सकता है।`:`${store} may call or WhatsApp me about this medicine.`}</span></label>
      {error&&<p className="sf-error" role="alert">{error}</p>}
      <button type="submit" className="sf-btn solid" disabled={busy}><Bell size={16}/>{busy?(hi?'भेज रहे हैं…':'Sending…'):(hi?'मुझे बताएँ':'Notify me')}</button>
     </form>}
    </div>
   </div>
  </div>
 );
}

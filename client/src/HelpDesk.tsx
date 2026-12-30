import {useEffect,useRef,useState,type FormEvent} from 'react';
import {AlertCircle,Check,PhoneCall,X} from 'lucide-react';
import {api} from './api';
import {runtime} from './types';
const send=(phone:string,name='')=>api<{ok:boolean}>('/callbacks','POST',{phone,name});
const errText=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
const pattern='[0-9+ \\-]{10,16}';
export function HelpDialog({open,onClose}:{open:boolean;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open){setDone(false);setError('');d.showModal()}else if(!open&&d.open)d.close()},[open]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');
  try{await send(String(f.get('phone')),String(f.get('name')));setDone(true)}catch(e){setError(errText(e))}finally{setBusy(false)}
 }
 return <dialog ref={ref} className="hd-dialog" aria-labelledby="hd-title" onClose={onClose} onClick={e=>{if(e.target===ref.current)onClose()}}>
  <div className="hd-head"><h2 id="hd-title">How can we help?</h2><button type="button" className="hd-close" aria-label="Close" onClick={onClose}><X size={22}/></button></div>
  <div className="hd-body">{done?<div className="hd-done" role="status"><span><Check size={26}/></span><h3>Request received</h3><p>We will call you to help set up your pharmacy website.</p><button type="button" className="hd-submit" onClick={onClose}>Done</button></div>
  :<><h3>Get help with your pharmacy website</h3><p>Our team will call to understand your needs.</p>
   <form onSubmit={submit}>{error&&<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>}
    <input name="name" aria-label="Name" placeholder="Name" maxLength={100} autoComplete="name"/>
    <input name="phone" type="tel" inputMode="tel" aria-label="Phone number" placeholder="Phone No.*" required pattern={pattern} title="Enter a 10-digit mobile number" autoComplete="tel"/>
    <button className="hd-submit" disabled={busy}>{busy?'Sending…':'Submit'}</button></form></>}</div>
 </dialog>
}
const key='urbexon-help-closed';
const wasClosed=()=>{try{return sessionStorage.getItem(key)==='1'}catch{return false}};
export function HelpBar({onOpen}:{onOpen:()=>void}){
 const [closed,setClosed]=useState(wasClosed),[busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 const support=runtime.supportPhone;
 if(closed)return null;
 const close=()=>{setClosed(true);try{sessionStorage.setItem(key,'1')}catch{/* storage can be blocked */}};
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');try{await send(String(f.get('phone')));setDone(true)}catch(e){setError(errText(e))}finally{setBusy(false)}}
 return <aside className="hd-bar" aria-label="Request a call back"><div className="lp-wrap hd-bar-in">
  <p><PhoneCall size={24}/><span><strong>Need help?</strong> {support?<>Call us at <a href={'tel:'+support.replace(/[^\d+]/g,'')}>{support}</a> or get a call back.</>:'Leave your number and we will call you.'}</span></p>
  {done?<strong className="hd-bar-done" role="status"><Check size={18}/> We will call you soon.</strong>:<>
   <form onSubmit={submit}><div className="hd-phone"><span>+91</span><input name="phone" type="tel" inputMode="tel" aria-label="Phone number" placeholder="Enter phone number" required pattern={pattern} title="Enter a 10-digit mobile number" autoComplete="tel-national"/></div><button className="hd-submit" disabled={busy}>{busy?'Sending…':'Get a free call back'}</button>{error&&<small role="alert">{error}</small>}</form>
   <button type="button" className="hd-submit hd-mobile" onClick={onOpen}>Get a call back</button></>}
  <button type="button" className="hd-bar-close" aria-label="Close help bar" onClick={close}><X size={22}/></button>
 </div></aside>
}

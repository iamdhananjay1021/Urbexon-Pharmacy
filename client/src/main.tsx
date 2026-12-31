import Loader from './Loader';
import React,{useEffect,useState,useRef,type FormEvent,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,ArrowRight,LayoutDashboard,Globe,Package,Palette,QrCode,LogOut,Plus,Check,ChevronDown,ExternalLink,Menu,X,Search,Store as StoreIcon,ShieldCheck,Clock,Copy,Download,Trash2,Upload,AlertCircle,RefreshCw,CreditCard,User as UserIcon,Lock,Eye,EyeOff,Mail,TrendingUp,FileText} from 'lucide-react';
import QRCode from 'qrcode';
import {api,ApiError,uploadImageFile} from './api';
import {emptyProfile,emptyStock,slugify,dateLabel,fresh,publicUrl,runtime,configureRuntime,type RuntimeConfig,type Profile,type Stock,type Store,type User} from './types';
import {parseCsv} from './csv';
import BillingPanel from './BillingPanel';
import DomainPanel from './DomainPanel';
import GrowthPanel,{type Features} from './GrowthPanel';
import AdminPanel from './AdminPanel';
import PublicStorefront from './PublicStorefront';
import LandingPage from './LandingPage';
import LegalPages,{legalPage} from './LegalPages';
import Logo from './Logo';
import GoogleButton from './GoogleButton';
import {ToastProvider,useToast} from './Toast';
import PosterStudio from './PosterStudio';
import StockManager from './StockManager';
import './style.css';

const Brand=()=> <div className="brand"><Logo/></div>;
function ErrorBox({error}:{error:string}){return error?<div className="notice error" role="alert"><AlertCircle size={18}/><span>{error}</span></div>:null}
function Field({label,children,hint}:{label:string;children:ReactNode;hint?:string}){return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
function Btn({children,kind='primary',...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{kind?:string}){return <button className={'btn '+kind} {...props}>{children}</button>}
const fmtErr=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
function Auth({onUser,initialMode='login',onBack}:{onUser:(u:User)=>void;initialMode?:'login'|'signup';onBack?:()=>void}){
 const toast=useToast();
 const resetToken=new URLSearchParams(window.location.search).get('reset')??'';
 const [mode,setMode]=useState<'login'|'signup'|'otp'|'forgot'|'reset'>(resetToken?'reset':initialMode);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[devUrl,setDevUrl]=useState(''),[busy,setBusy]=useState(false),[showPw,setShowPw]=useState(false);
 const [pendingEmail,setPendingEmail]=useState(''),[otpCode,setOtpCode]=useState(''),[cooldown,setCooldown]=useState(0);
 useEffect(()=>{if(cooldown<=0)return;const t=window.setTimeout(()=>setCooldown(c=>c-1),1000);return()=>window.clearTimeout(t)},[cooldown]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('');setDevUrl('');
  const f=new FormData(e.currentTarget);
  try{
   if(mode==='forgot'){
    const r=await api<{ok:boolean;message:string;devResetUrl?:string}>('/auth/forgot-password','POST',{email:f.get('email')});
    setNotice(r.message);if(r.devResetUrl)setDevUrl(r.devResetUrl);
   }else if(mode==='reset'){
    const r=await api<{ok:boolean;message:string}>('/auth/reset-password','POST',{token:resetToken,password:f.get('password')});
    setNotice(r.message);window.history.replaceState({},'','/');setMode('login');
   }else if(mode==='otp'){
    const u=await api<User>('/auth/verify-otp','POST',{email:pendingEmail,code:otpCode.trim()});
    toast.success('Email verified! Welcome to Urbexon Pharmacy.');
    onUser(u);
   }else if(mode==='signup'){
    const res=await api<(User&{otpRequired?:false})|{otpRequired:true;email:string;message:string}>('/auth/register','POST',{name:f.get('name'),email:f.get('email'),password:f.get('password')});
    if('otpRequired' in res&&res.otpRequired){
     setPendingEmail(res.email);setOtpCode('');setCooldown(30);setNotice(res.message);setMode('otp');
     toast.success('Verification code sent to '+res.email);
    }else{
     onUser(res as User);
    }
   }else{
    onUser(await api<User>('/auth/login','POST',{email:f.get('email'),password:f.get('password')}));
   }
  }catch(e){const m=fmtErr(e);setError(m);toast.error(m)}finally{setBusy(false)}
 }
 async function resendOtp(){
  if(cooldown>0||busy||!pendingEmail)return;
  setBusy(true);setError('');
  try{
   const r=await api<{ok:boolean;message:string}>('/auth/resend-otp','POST',{email:pendingEmail});
   setNotice(r.message);setCooldown(30);toast.success(r.message);
  }catch(e){const m=fmtErr(e);setError(m);toast.error(m)}finally{setBusy(false)}
 }
 const signup=mode==='signup';
 return <div className="ax-bg">{busy&&(mode==='login'||mode==='signup'||mode==='otp')&&<Loader overlay label={mode==='otp'?'Verifying code…':mode==='signup'?'Sending verification code…':'Signing you in…'}/>}
  <div className="ax-card">
   <div className="ax-left">
    <div className="ax-top">
     {(mode==='forgot'||mode==='otp'||onBack)&&<button type="button" className="ax-back" onClick={()=>{if(mode==='otp'){setMode('signup');setError('');setNotice('')}else if(mode==='forgot'){setMode('login');setError('');setNotice('');setDevUrl('')}else onBack?.()}}><ArrowLeft size={16}/> Back</button>}
     {onBack?<button type="button" className="ax-home" onClick={onBack} aria-label="Back to home"><Logo/></button>:<div className="ax-home static"><Logo/></div>}
    </div>
    <div className="ax-form-wrap">
     <h1>{mode==='otp'?'Verify your email':mode==='signup'?'Create account':mode==='forgot'?'Reset password':mode==='reset'?'New password':'Login'}</h1>
     <p className="ax-sub">{mode==='otp'?`Enter the 6-digit code sent to ${pendingEmail}`:mode==='signup'?'Join the Urbexon Pharmacy Platform':mode==='forgot'?'Enter your email to get a reset link':mode==='reset'?'Set a strong password (12+ characters)':'Welcome to Urbexon Pharmacy Platform'}</p>
     {(mode==='login'||mode==='signup')&&<GoogleButton signup={signup} onUser={onUser} onError={setError}/>}
     <form onSubmit={submit} className="ax-form">
      <ErrorBox error={error}/>
      {notice&&<div className="notice success" role="status"><Check size={17}/><span>{notice}</span></div>}
      {devUrl&&<div className="notice"><a className="text-link" href={devUrl}>Open dev reset link</a></div>}
      {mode==='otp'?<>
       <div className="ax-input ax-otp-input"><ShieldCheck size={16}/><input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} pattern="\d{6}" value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/[^0-9]/g,'').slice(0,6))} placeholder="Enter 6-digit OTP" autoFocus/></div>
       <button className="ax-btn" disabled={busy||otpCode.length!==6}>{busy?'Verifying…':'Verify & create account'}</button>
       <div className="ax-forgot-row" style={{justifyContent:'space-between',marginTop:8}}>
        <button type="button" className="ax-link" onClick={()=>{setMode('signup');setError('');setNotice('')}}>Change email</button>
        <button type="button" className="ax-link" disabled={cooldown>0||busy} onClick={()=>void resendOtp()}>{cooldown>0?`Resend in ${cooldown}s`:'Resend code'}</button>
       </div>
      </>:<>
       {signup&&<div className="ax-input"><UserIcon size={16}/><input name="name" required maxLength={100} placeholder="Your full name" autoComplete="name"/></div>}
       {mode!=='reset'&&<div className="ax-input"><Mail size={16}/><input name="email" type="email" required placeholder="Username or email" autoComplete="email"/></div>}
       {mode!=='forgot'&&<div className="ax-input"><Lock size={16}/><input name="password" type={showPw?'text':'password'} required minLength={signup||mode==='reset'?12:1} maxLength={128} placeholder={signup||mode==='reset'?'Password (12+ characters)':'Password'} autoComplete={signup||mode==='reset'?'new-password':'current-password'}/><button type="button" className="ax-eye" aria-label={showPw?'Hide password':'Show password'} onClick={()=>setShowPw(v=>!v)}>{showPw?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>}
       {mode==='login'&&<div className="ax-forgot-row"><button type="button" className="ax-link" onClick={()=>{setMode('forgot');setError('');setNotice('')}}>Forgot password?</button></div>}
       <button className="ax-btn" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Send verification code':mode==='forgot'?'Send reset link':mode==='reset'?'Update password':'Login'}</button>
      </>}
     {signup&&<p className="lg-note">By creating an account you agree to the <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy policy</a>.</p>}
     </form>
     {mode!=='otp'&&<p className="ax-switch">
      {mode==='signup'?'Already have an account?':'New to Urbexon?'} <button type="button" className="ax-link" onClick={()=>{setMode(mode==='login'?'signup':'login');setError('');setNotice('');setDevUrl('')}}>{mode==='login'?'Create account':'Login'}</button>
     </p>}
    </div>
    <p className="ax-foot">Powered by <a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">Urbexon Software Solutions LLP</a></p>
   </div>
   <div className="ax-right">
    <svg className="ax-wave" viewBox="0 0 180 600" preserveAspectRatio="none" aria-hidden="true">
     <path d="M120 0 C30 140, 150 260, 72 400 C26 480, 96 545, 180 600 L0 600 L0 0 Z" fill="#dbe6fb"/>
     <path d="M98 0 C10 145, 132 265, 54 405 C8 485, 76 548, 165 600 L0 600 L0 0 Z" fill="#ffffff"/>
    </svg>
    <img src="/auth-pharmacist.jpg" alt="Pharmacist platform illustration" className="ax-art"/>
   </div>
  </div>
 </div>
}
function CreateStore({onCreate,onCancel,standalone=false}:{onCreate:(s:Store)=>void;onCancel?:()=>void;standalone?:boolean}){
 const toast=useToast();
 const [name,setName]=useState(''),[slug,setSlug]=useState(''),[manual,setManual]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const displayName=name.trim()||'Your Medical Store';
 const displaySlug=slug.trim()||'your-store';
 const previewAddr=runtime.baseDomain?`${displaySlug}.${runtime.baseDomain}`:`${window.location.host}/p/${displaySlug}`;
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{onCreate(await api<Store>('/stores','POST',emptyProfile(name,slug)))}
  catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}
  finally{setBusy(false)}
 }
 return <div className={standalone?'ob-shell':'onboard card'}>
  <div className="ob-steps" aria-label="Setup steps">
   <span className="active"><b>1</b> Create store</span>
   <i/>
   <span><b>2</b> Add details &amp; stock</span>
   <i/>
   <span><b>3</b> Pick plan &amp; publish</span>
  </div>
  <div className={standalone?'ob-grid':''}>
   <div className="ob-form-col">
    <div className="section-icon"><StoreIcon/></div>
    <h2>Let’s launch your pharmacy website</h2>
    <p>Start with your store name. You’ll get a live preview link right away — no coding needed.</p>
    <form onSubmit={submit} className="form-stack">
     <ErrorBox error={error}/>
     <Field label="Medical store name">
      <input required value={name} maxLength={120} onChange={e=>{setName(e.target.value);if(!manual)setSlug(slugify(e.target.value))}} placeholder="e.g. Balaji Medical Store" autoFocus/>
     </Field>
     <Field label="Your website address" hint="Letters, numbers and hyphens only. You can also connect a custom domain later.">
      <div className="input-prefix">
       {!runtime.baseDomain&&<span>/p/</span>}
       <input required minLength={3} maxLength={48} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={e=>{setManual(true);setSlug(e.target.value.toLowerCase())}} placeholder="balaji-medical"/>
       {runtime.baseDomain&&<span>.{runtime.baseDomain}</span>}
      </div>
     </Field>
     <div className="actions">
      {onCancel&&<Btn type="button" kind="secondary" onClick={onCancel}>Cancel</Btn>}
      <Btn disabled={busy}>{busy?'Creating your store…':'Create website & continue'}</Btn>
     </div>
    </form>
    <div className="ob-trust">
     <span><Check size={14}/> Drug licence &amp; pharmacist ready</span>
     <span><Check size={14}/> Live stock &amp; WhatsApp list</span>
     <span><Check size={14}/> Printable counter QR</span>
    </div>
   </div>
   {standalone&&<aside className="ob-preview-col" aria-label="Live website preview">
    <div className="ob-browser">
     <div className="ob-browser-bar">
      <i/><i/><i/>
      <span className="ob-url">{previewAddr}</span>
     </div>
     <div className="ob-hero">
      <img src="/default-hero-banner.jpg" alt="Pharmacy preview banner"/>
      <div className="ob-hero-scrim"/>
      <div className="ob-hero-copy">
       <small>LIVE STOREFRONT PREVIEW</small>
       <h3>{displayName}</h3>
       <p>Licensed pharmacy · Live medicine stock</p>
      </div>
     </div>
     <div className="ob-preview-grid">
      <div><ShieldCheck size={15}/><strong>Drug Licence</strong><span>Verified display</span></div>
      <div><Package size={15}/><strong>Medicine Stock</strong><span>Search &amp; filter</span></div>
      <div><QrCode size={15}/><strong>Counter QR</strong><span>A4 print ready</span></div>
     </div>
    </div>
    <p className="ob-preview-note">This is how your storefront updates in real time as you type.</p>
   </aside>}
  </div>
 </div>;
}
type Tab='Grow my store'|'Overview'|'Store details'|'Medicine stock'|'Appearance'|'Website & QR'|'Custom domain'|'Subscription';
const nav:[Tab,React.ElementType][]=[['Overview',LayoutDashboard],['Store details',StoreIcon],['Medicine stock',Package],['Appearance',Palette],['Website & QR',QrCode],['Grow my store',TrendingUp],['Custom domain',Globe],['Subscription',CreditCard]];
function Dashboard({user,onLogout}:{user:User;onLogout:()=>void}){
 const toast=useToast();
 const initialParams=new URLSearchParams(window.location.search);
 const initialStoreParam=initialParams.get('store')??'';
 const initialTabParam=initialParams.get('tab') as Tab|null;
 const validTabs=nav.map(x=>x[0]);
 const [stores,setStores]=useState<Store[]>([]),[selected,setSelected]=useState(''),[tab,setTab]=useState<Tab>(initialTabParam&&validTabs.includes(initialTabParam)?initialTabParam:'Overview'),[loading,setLoading]=useState(true),[error,setError]=useState(''),[create,setCreate]=useState(false),[mobile,setMobile]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[unpubConfirm,setUnpubConfirm]=useState(false);
 const store=stores.find(s=>s.id===selected);
 async function load(silent=false){if(!silent)setLoading(true);setError('');try{const all=await api<Store[]>('/stores');setStores(all);setSelected(s=>all.some(x=>x.id===s)?s:(initialStoreParam&&all.some(x=>x.id===initialStoreParam)?initialStoreParam:(all[0]?.id??'')))}catch(e){if(e instanceof ApiError&&e.status===401)onLogout();else{const msg=fmtErr(e);setError(msg);toast.error(msg)}}finally{if(!silent)setLoading(false)}}
 useEffect(()=>{
  if(initialTabParam||initialStoreParam)window.history.replaceState({},'',window.location.pathname);
  void load();
 },[]);
 function saved(s:Store,msg='Changes saved.'){setStores(a=>a.some(x=>x.id===s.id)?a.map(x=>x.id===s.id?s:x):[...a,s]);setSelected(s.id);setMessage(msg);toast.success(msg)}
 async function publish(unpublish=false){if(!store)return;if(unpublish&&!unpubConfirm){setUnpubConfirm(true);return}setUnpubConfirm(false);setBusy(true);setError('');setMessage('');try{saved(await api<Store>('/stores/'+store.id+'/'+(unpublish?'unpublish':'publish'),'POST',{version:store.version}),unpublish?'Website is now offline.':'Website published successfully.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function logout(){try{await api('/auth/logout','POST');onLogout()}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}}
 const go=(t:Tab)=>{setTab(t);setError('');setMessage('');setMobile(false);window.scrollTo(0,0)};
 const goInvoices=()=>{setCreate(false);go('Subscription');window.setTimeout(()=>document.getElementById('invoices-section')?.scrollIntoView({behavior:'smooth',block:'start'}),180)};
 // Shopify-style clean full-page onboarding when the user has zero stores yet (no dead/disabled sidebar).
 if(!loading&&!store&&!error){
  return <div className="ob-page">
   <header className="ob-topbar">
    <Brand/>
    <div className="ob-topbar-right">
     <span className="ob-user">{user.name}</span>
     <button type="button" className="btn secondary btn-sm" onClick={logout}><LogOut size={14}/> Sign out</button>
    </div>
   </header>
   <main className="ob-main">
    <CreateStore standalone onCreate={s=>{saved(s,'Website created! Complete your store details next.');setCreate(false);setTab('Store details')}}/>
   </main>
  </div>;
 }
 return <div className="shell"><aside className={'sidebar '+(mobile?'open':'')}><Brand/><div className="workspace"><div className="store-avatar"><StoreIcon size={19}/></div><div><strong>{store?.profile.name||'My pharmacies'}</strong><small>Store workspace</small></div></div><div className="nav-label">WORKSPACE</div><nav>{nav.map(([t,I])=><button key={t} className={tab===t&&!create?'active':''} disabled={!store} onClick={()=>{setCreate(false);go(t)}}><I size={19}/>{t}</button>)}</nav><button className="sidebar-add" onClick={()=>{setCreate(true);setMobile(false)}}><Plus size={18}/> Add pharmacy</button><div className="sidebar-bottom"><div className="account"><div className="avatar">{user.name.slice(0,1).toUpperCase()}</div><div><strong>{user.name}</strong><small>{user.email}</small></div></div>{store&&<button className="profile-invoices-btn" type="button" onClick={goInvoices}><FileText size={15}/> Plan &amp; Invoices</button>}<button className="logout" onClick={logout}><LogOut size={17}/> Sign out</button></div></aside>{mobile&&<button aria-label="Close menu" className="scrim" onClick={()=>setMobile(false)}/>}<main className="main"><header className="topbar"><div className="crumb"><button className="icon-btn mobile-menu" aria-label="Menu" onClick={()=>setMobile(!mobile)}><Menu/></button><span>Workspace</span><span>/</span><strong>{create?'New pharmacy':tab}</strong></div>{stores.length>0&&<div className="select-store"><StoreIcon size={16}/><select aria-label="Select pharmacy" value={selected} onChange={e=>{setSelected(e.target.value);setCreate(false);go('Overview')}}>{stores.map(s=><option value={s.id} key={s.id}>{s.profile.name}</option>)}</select><ChevronDown size={15}/></div>}</header><div className="main-content"><ErrorBox error={error}/>{message&&<div className="notice success" role="status"><Check size={18}/>{message}<button className="icon-btn" aria-label="Dismiss" onClick={()=>setMessage('')}><X size={16}/></button></div>}{loading?<Loader label="Loading your workspace…"/>:create||(!store&&!error)?<CreateStore onCreate={s=>{saved(s,'Website draft created.');setCreate(false);setTab('Store details')}} onCancel={store?()=>setCreate(false):undefined}/>:!store?<Btn onClick={()=>void load()}><RefreshCw size={16}/> Retry</Btn>:<><div className="page-head"><div><h1>{tab==='Overview'?'Overview':tab}</h1><p>{({'Grow my store':'Visitor report, stock alerts, offers and opening hours.',Overview:'Manage your pharmacy website and keep your information current.','Store details':'Update the information customers will see on your website.','Medicine stock':'Manage and refresh your public medicine availability list.','Appearance':'Choose a professional visual style for your website.','Website & QR':'Publish your website and share its counter QR code.','Custom domain':'Open your website on a domain name you own.','Subscription':'Manage your pharmacy website subscription and renewal.'})[tab]}</p></div><div className="head-actions"><span className={'status '+(store.published&&store.moderation!=='suspended'?'live':'draft')}><span/>{store.moderation==='suspended'?'Suspended':store.published?'Published':'Draft'}</span>{store.published&&store.moderation!=='suspended'&&<a className="btn secondary" href={publicUrl(store.profile.slug,store.customDomain)} target="_blank" rel="noreferrer">View website <ExternalLink size={16}/></a>}</div></div>{store.moderation==='suspended'&&<div className="notice warning"><AlertCircle size={18}/> Website suspended by Urbexon. {store.moderationReason} Contact support for review.</div>}{store.review==='needs_changes'&&<div className="notice warning"><AlertCircle size={18}/> Review requires changes: {store.reviewReason}</div>}{tab==='Overview'&&<Overview store={store} go={go} goInvoices={goInvoices}/>}
 {tab==='Store details'&&<ProfileEditor key={store.id+':'+store.version} store={store} saved={saved}/>}
 {tab==='Medicine stock'&&<StockManager key={store.id+':'+store.version} store={store} saved={saved}/>}
 {tab==='Appearance'&&<Appearance key={store.id+':'+store.version} store={store} saved={saved} onGoPlan={()=>go('Subscription')} onStoreUpdated={()=>load(true)}/>}
 {tab==='Website & QR'&&<PublishPanel store={store} busy={busy} publish={publish} go={go}/>}
 {tab==='Grow my store'&&<GrowthPanel key={store.id} store={store} onUpgrade={()=>go('Subscription')}/>}
 {tab==='Custom domain'&&<DomainPanel key={store.id} store={store} onUpgrade={()=>go('Subscription')} onActive={host=>setStores(a=>a.map(x=>x.id===store.id&&(x.customDomain??null)!==host?{...x,customDomain:host}:x))}/>}
 {tab==='Subscription'&&<BillingPanel key={store.id} store={store} onStoreUpdated={()=>load(true)} onGoPublish={()=>go('Appearance')} nextLabel="Appearance"/>}
 {(()=>{const idx=nav.findIndex(x=>x[0]===tab),prev=idx>0?nav[idx-1]![0]:null,next=idx>=0&&idx<nav.length-1?nav[idx+1]![0]:null;return <nav className="step-footer" aria-label="Step navigation"><div>{prev&&<button type="button" className="btn secondary" onClick={()=>{go(prev);window.scrollTo({top:0,behavior:'smooth'})}}><ArrowLeft size={16}/> {prev}</button>}</div><span className="step-count">Step {idx+1} of {nav.length}</span><div>{next&&<button type="button" className="btn primary" onClick={()=>{go(next);window.scrollTo({top:0,behavior:'smooth'})}}>Next: {next} <ArrowRight size={16}/></button>}</div></nav>})()}</>}</div></main>{unpubConfirm&&store&&<div className="ux-modal-backdrop" role="dialog" aria-modal="true" aria-label="Unpublish website" onClick={e=>{if(e.target===e.currentTarget)setUnpubConfirm(false)}}><div className="ux-modal"><div className="ux-modal-head"><h3>Take website offline?</h3><button type="button" className="icon-btn" aria-label="Close" onClick={()=>setUnpubConfirm(false)}><X size={18}/></button></div><div className="ux-modal-body"><p>Customers will not be able to open <strong>{store.profile.name}</strong> until you publish it again.</p></div><div className="ux-modal-foot"><button type="button" className="btn secondary" onClick={()=>setUnpubConfirm(false)}>Cancel</button><button type="button" className="btn danger" onClick={()=>void publish(true)}>Take offline</button></div></div></div>}</div>
}
function checks(s:Store){return [{label:'Trading name & premises',ok:!!s.profile.name&&!!s.profile.address,tab:'Store details' as Tab},{label:'Drug licence & holder',ok:!!s.profile.licenseNumber&&!!s.profile.licenseHolder,tab:'Store details' as Tab},{label:'Pharmacist credentials & photo',ok:!!s.profile.pharmacist&&!!s.profile.registration&&!!s.profile.photo&&s.profile.photoConsent,tab:'Store details' as Tab},{label:'Current medicine stock',ok:s.stock.length>0&&fresh(s.stockUpdatedAt)&&(!s.profile.hospital||s.stock.every(r=>r.generic&&r.manufacturer&&r.purchasePrice!==null&&r.salePrice!==null)),tab:'Medicine stock' as Tab}]}
function Overview({store:s,go,goInvoices}:{store:Store;go:(t:Tab)=>void;goInvoices:()=>void}){const list=checks(s),done=list.filter(x=>x.ok).length;return <><div className="welcome"><div><span className="eyebrow">YOUR DIGITAL STOREFRONT</span><h2>{s.profile.name}</h2><p>{s.published&&s.moderation!=='suspended'?'Your public website is available. Keep its details and stock current.':'Complete your store details and medicine stock to make your website available.'}</p><div className="actions"><Btn onClick={()=>go(done===4?'Website & QR':'Store details')}>{done===4?'Manage website':'Complete setup'}</Btn><Btn kind="secondary" type="button" onClick={goInvoices}><FileText size={16}/> Invoices &amp; plan</Btn></div></div><div className="window-preview"><div className="window-dots"><i/><i/><i/><span>{s.profile.slug}</span></div><div className="mini-hero"><div className="mini-cross">+</div><strong>{s.profile.name}</strong><small>Pharmacy website</small></div><div className="mini-lines"><i/><i/><i/></div></div></div><div className="stats"><div className="card stat"><Globe/><span>Website status</span><strong>{s.moderation==='suspended'?'Suspended':s.published?'Published':'Draft'}</strong></div><div className="card stat"><Package/><span>Stock entries</span><strong>{s.stock.length}</strong></div><div className="card stat"><Clock/><span>Stock freshness</span><strong>{fresh(s.stockUpdatedAt)?'Current':s.stockUpdatedAt?'Update due':'Not updated'}</strong><small>{dateLabel(s.stockUpdatedAt)}</small></div></div><div className="card setup"><div className="card-head"><div><h2>Website readiness</h2><p>Complete these sections before publishing.</p></div><strong>{done}/4</strong></div><div className="progress"><div style={{width:done/4*100+'%'}}/></div>{list.map(c=><button className="checkrow" key={c.label} onClick={()=>go(c.tab)}><div className={'check-icon '+(c.ok?'done':'')}>{c.ok?<Check size={16}/>:<span/>}</div><span>{c.label}</span><small>{c.ok?'Complete':'Edit details'}</small></button>)}</div></>}
function ProfileEditor({store,saved}:{store:Store;saved:(s:Store,msg?:string)=>void}){
 const toast=useToast();
 const [p,setP]=useState(store.profile),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=<K extends keyof Profile>(k:K,v:Profile[K])=>setP(a=>({...a,[k]:v}));
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{saved(await api<Store>('/stores/'+store.id+'/profile','PUT',{profile:p,version:store.version}),'Store details saved. Publish to update the public website.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function photo(f?:File){if(!f)return;setBusy(true);setError('');try{const res=await uploadImageFile(f,'pharmacist');set('photo',res.url);toast.success('Pharmacist photo uploaded. Save changes to apply.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 const input=(k:keyof Profile,label:string,max=120)=> <Field label={label}><input value={String(p[k]??'')} maxLength={max} onChange={e=>set(k,e.target.value as never)}/></Field>;
 return <form onSubmit={save} className="form-stack"><ErrorBox error={error}/><section className="card"><div className="card-head"><div><h2>Store information</h2><p>Public name, contact links and opening hours for your auto-generated website.</p></div><StoreIcon size={20}/></div><div className="form-grid">{input('name','Medical store name')}<Field label="Website address" hint={store.publishedAt?'Address is locked after first publication.':'Lowercase letters, numbers and hyphens.'}><div className="input-prefix">{!runtime.baseDomain&&<span>/p/</span>}<input required value={p.slug} disabled={!!store.publishedAt} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" onChange={e=>set('slug',e.target.value)} />{runtime.baseDomain&&<span>.{runtime.baseDomain}</span>}</div></Field>{input('phone','Contact number',30)}{input('whatsapp','WhatsApp number (for enquiries)',30)}{input('email','Public email address',254)}{input('hours','Opening hours (e.g. Mon–Sat 8am–10pm)',160)}{input('announcement','Store notice / announcement (optional)',160)}{input('googleReviewUrl','Google review link (https://…)',300)}<Field label="Pharmacy type"><select value={p.hospital?'hospital':'retail'} onChange={e=>set('hospital',e.target.value==='hospital')}><option value="retail">Retail pharmacy</option><option value="hospital">Hospital pharmacy</option></select></Field><div className="span-two"><Field label="Licensed premises address"><textarea rows={2} maxLength={500} value={p.address} onChange={e=>set('address',e.target.value)}/></Field></div><div className="span-two"><Field label="About the pharmacy"><textarea rows={3} maxLength={500} value={p.about} onChange={e=>set('about',e.target.value)}/></Field></div></div></section><section className="card"><div className="card-head"><div><h2>Drug licence and pharmacist</h2><p>Publish only accurate, authorised information.</p></div><ShieldCheck size={20}/></div><div className="form-grid">{input('licenseNumber','Drug licence number(s)',100)}{input('licenseHolder','Licence holder name')}{input('pharmacist','Registered pharmacist name')}{input('registration','Pharmacist registration number',100)}<div className="span-two"><label className="photo-upload">{p.photo?<img src={p.photo} alt="Pharmacist photo"/>:<div className="photo-placeholder"><Upload size={22}/></div>}<div><strong>Pharmacist photograph</strong><small>JPEG, PNG or WEBP • max 500 KB</small><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>photo(e.target.files?.[0])}/></div></label>{p.photo&&<button type="button" className="text-link" onClick={()=>{set('photo','');set('photoConsent',false)}}>Remove photograph</button>}<label className="check-label"><input type="checkbox" checked={p.photoConsent} onChange={e=>set('photoConsent',e.target.checked)}/> I have permission to publicly display this pharmacist's photograph and credentials.</label></div></div></section>
<section className="card"><div className="card-head"><div><h2>Nearby doctors &amp; clinics (optional)</h2><p>Show up to 6 nearby doctors and timings on your website for visitor convenience.</p></div><Btn type="button" kind="secondary" disabled={(p.doctors??[]).length>=6} onClick={()=>set('doctors',[...(p.doctors??[]),{name:'',speciality:'',timing:''}])}><Plus size={15}/> Add doctor</Btn></div>
{(p.doctors??[]).length===0?<p className="tiny muted">No doctors added yet.</p>:(p.doctors??[]).map((d,i)=><div className="doc-editor-row" key={i}>
 <Field label="Doctor name"><input required maxLength={100} value={d.name} placeholder="Dr. Ankit Sharma" onChange={e=>set('doctors',(p.doctors??[]).map((x,n)=>n===i?{...x,name:e.target.value}:x))}/></Field>
 <Field label="Speciality"><input maxLength={100} value={d.speciality} placeholder="General Physician" onChange={e=>set('doctors',(p.doctors??[]).map((x,n)=>n===i?{...x,speciality:e.target.value}:x))}/></Field>
 <Field label="Clinic timings"><input maxLength={120} value={d.timing} placeholder="Mon–Sat 9am–1pm" onChange={e=>set('doctors',(p.doctors??[]).map((x,n)=>n===i?{...x,timing:e.target.value}:x))}/></Field>
 <button type="button" className="icon-btn delete" aria-label="Remove doctor" onClick={()=>set('doctors',(p.doctors??[]).filter((_,n)=>n!==i))}><Trash2 size={17}/></button>
</div>)}</section>
<div className="actions"><Btn disabled={busy}>{busy?'Saving…':'Save changes'}</Btn></div></form>
}
function StockEditor({store,saved}:{store:Store;saved:(s:Store,msg?:string)=>void}){
 const toast=useToast();
 const [rows,setRows]=useState(store.stock),[search,setSearch]=useState(''),[lowOnly,setLowOnly]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const file=useRef<HTMLInputElement>(null);
 const hospital=store.profile.hospital;
 const lowRows=rows.filter(r=>r.quantity<=5),outCount=rows.filter(r=>r.quantity===0).length,lowCount=lowRows.length-outCount;
 const visibleRows=rows.filter(r=>r.medicine.toLowerCase().includes(search.toLowerCase())&&(!lowOnly||r.quantity<=5));
 const exportLowCsv=()=>{
  const esc=(v:unknown)=>{const s=String(v??'');return /[",\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s};
  const csv=['medicine,manufacturer,generic,quantity',...lowRows.map(r=>[r.medicine,r.manufacturer,r.generic,r.quantity].map(esc).join(','))].join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a');a.href=url;a.download=`${store.profile.slug}-low-stock.csv`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast.success(`Exported ${lowRows.length} low/out-of-stock medicine(s).`);
 };
 const change=(id:string,k:keyof Stock,v:string|number|null)=>setRows(a=>a.map(r=>r.id===id?{...r,[k]:v}:r));
 async function uploadProductImage(id:string,f?:File){if(!f)return;setBusy(true);setError('');try{const res=await uploadImageFile(f,'product');change(id,'image',res.url);toast.success('Product image uploaded. Save stock to apply.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function save(e:FormEvent){e.preventDefault();setError('');setBusy(true);try{saved(await api<Store>('/stores/'+store.id+'/stock','PUT',{stock:rows,version:store.version}),'Stock updated. Republish to refresh the public list.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function importFile(f?:File){if(!f)return;try{if(f.size>2000000)throw new Error('CSV too large (max 2 MB).');const a=parseCsv(await f.text());if(rows.length&&!window.confirm('Replace your current draft stock list with '+a.length+' CSV rows?'))return;setRows(a);setError('')}catch(e){setError(fmtErr(e))}finally{if(file.current)file.current.value=''}}
 const sample=()=>{const url=URL.createObjectURL(new Blob(['medicine,manufacturer,generic,quantity,purchaseprice,saleprice\n'],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='stock-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return <form onSubmit={save} className="form-stack"><ErrorBox error={error}/><div className={'notice '+(fresh(store.stockUpdatedAt)?'success':'warning')}><Clock size={18}/><span>Last stock update: {dateLabel(store.stockUpdatedAt)}. Refresh at least weekly.</span></div>{lowRows.length>0&&<div className="low-stock-bar" role="status"><span><strong>Private low-stock alert:</strong> {outCount} out of stock, {lowCount} low (≤5 qty).</span><div className="actions"><button type="button" className="btn secondary btn-sm" onClick={()=>setLowOnly(v=>!v)}>{lowOnly?'Show all':'Low stock only'}</button><button type="button" className="btn secondary btn-sm" onClick={exportLowCsv}><Download size={14}/> Reorder CSV</button></div></div>}<div className="card stock-card"><div className="card-head"><div><h2>Stock list</h2><p>{rows.length} entries · {hospital?'Hospital pricing fields enabled':'Retail pharmacy'} · Optional product images (max 500 KB each)</p></div><div className="actions"><Btn kind="secondary" type="button" onClick={()=>file.current?.click()}><Upload size={16}/> Import CSV</Btn><input hidden ref={file} type="file" accept=".csv,text/csv" onChange={e=>void importFile(e.target.files?.[0])}/><Btn type="button" disabled={rows.length>=2000} onClick={()=>{setSearch('');setLowOnly(false);setRows(a=>[...a,emptyStock()])}}><Plus size={16}/> Add medicine</Btn></div></div><div className="table-tools"><div className="search"><Search size={17}/><input aria-label="Search stock" placeholder="Search medicine…" value={search} onChange={e=>setSearch(e.target.value)}/></div><button type="button" className="text-link" onClick={sample}><Download size={15}/> CSV template</button></div><div className="table-wrap"><table><thead><tr><th>Photo</th><th>Medicine</th><th>Manufacturer</th><th>Generic name</th><th>Quantity</th>{hospital&&<><th>Purchase ₹</th><th>Sale ₹</th></>}<th>Action</th></tr></thead><tbody>{visibleRows.map(r=><tr key={r.id}><td><div className="stock-img-cell">{r.image?<img src={r.image} alt={r.medicine||'Product'} className="stock-thumb"/>:<div className="stock-thumb empty-thumb"><Upload size={14}/></div>}<label className="text-link stock-img-btn">{r.image?'Change':'Add'}<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{uploadProductImage(r.id,e.target.files?.[0]);e.target.value=''}}/></label>{r.image&&<button type="button" className="stock-img-clear" aria-label="Remove product image" onClick={()=>change(r.id,'image','')}>×</button>}</div></td>{(['medicine','manufacturer','generic'] as const).map(k=><td key={k}><input aria-label={k} value={r[k]} required={k==='medicine'||hospital} maxLength={140} onChange={e=>change(r.id,k,e.target.value)}/></td>)}<td><input aria-label="Quantity" type="number" min={0} max={1000000} required value={r.quantity} onChange={e=>change(r.id,'quantity',e.target.valueAsNumber)}/></td>{hospital&&(['purchasePrice','salePrice'] as const).map(k=><td key={k}><input aria-label={k} type="number" required min={0} max={1000000} step=".01" value={r[k]??''} onChange={e=>change(r.id,k,e.target.value===''?null:e.target.valueAsNumber)}/></td>)}<td><button type="button" className="icon-btn delete" aria-label={'Remove '+r.medicine} onClick={()=>setRows(a=>a.filter(x=>x.id!==r.id))}><Trash2 size={17}/></button></td></tr>)}</tbody></table>{rows.length===0&&<div className="empty"><Package size={30}/><h3>No stock entries yet</h3><p>Add medicines individually or import a CSV list.</p></div>}{rows.length>0&&visibleRows.length===0&&<div className="empty">No matching medicines.</div>}</div></div><div className="actions"><Btn disabled={busy}>{busy?'Saving…':'Save stock update'}</Btn></div></form>
}
const planOrder=['starter','pro','premium'] as const,planNames=['Starter','Pro','Premium'];
/** The best plan this pharmacy holds: -1 for none, null while loading or when plans are not enforced. */
function useOwnedPlan(storeId:string){
 const enforced=!!runtime.billing?.required,[owned,setOwned]=useState<number|null>(null);
 useEffect(()=>{setOwned(null);if(!enforced)return;let on=true;api<{billing:{tier:typeof planOrder[number]|null;accessState?:string}|null;grant?:{tier:typeof planOrder[number]}|null}>('/stores/'+storeId+'/billing').then(({billing:b,grant})=>{if(!on)return;const paid=b&&(b.accessState==='active'||b.accessState==='grace')?planOrder.indexOf(b.tier??'premium'):-1;setOwned(Math.max(paid,grant?planOrder.indexOf(grant.tier):-1))}).catch(()=>{});return()=>{on=false}},[storeId,enforced]);
 return {enforced,owned};
}
function Appearance({store,saved,onGoPlan}:{store:Store;saved:(s:Store,msg?:string)=>void;onGoPlan?:()=>void;onStoreUpdated?:()=>void|Promise<void>}){
 const toast=useToast();
 const [theme,setTheme]=useState(store.profile.theme);
 const [logo,setLogo]=useState(store.profile.logo??'');
 const [bannerImage,setBannerImage]=useState(store.profile.bannerImage??'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const template=store.profile.template??'premium';
 async function uploadLogo(f?:File){if(!f)return;setBusy(true);setError('');try{const res=await uploadImageFile(f,'logo');setLogo(res.url);toast.success('Logo uploaded. Save to apply.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function uploadBanner(f?:File){if(!f)return;setBusy(true);setError('');try{const res=await uploadImageFile(f,'banner');setBannerImage(res.url);toast.success('Banner image uploaded. Save to apply.')}catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}}
 async function save(publishNow=false){
  setBusy(true);setError('');
  try{
   const updated=await api<Store>('/stores/'+store.id+'/profile','PUT',{profile:{...store.profile,theme,template,logo,bannerImage},version:store.version});
   if(publishNow&&store.published&&store.moderation!=='suspended'){
    try{saved(await api<Store>('/stores/'+store.id+'/publish','POST',{version:updated.version}),'Appearance saved and published live!')}
    catch(e){saved(updated,'Saved as draft, but not published: '+fmtErr(e))}
   }else{
    saved(updated,store.published?'Appearance saved as draft. Click "Save & publish live" or go to Website & QR → Publish updates.':'Appearance saved.');
   }
  }catch(e){const msg=fmtErr(e);setError(msg);toast.error(msg)}finally{setBusy(false)}
 }
 const activeBanner=bannerImage||'/default-hero-banner.jpg';
 const activeTierName=template.replace(/^./,c=>c.toUpperCase());
 const {enforced,owned}=useOwnedPlan(store.id);
 if(enforced&&owned===null)return <Loader label="Checking your plan…"/>;
 if(enforced&&owned===-1){
  return <section className="card ap-locked">
   <div className="ap-locked-ic"><Lock size={26}/></div>
   <h2>Unlock your website design studio</h2>
   <p>Choose a plan in <strong>Subscription</strong> to pick your template (Starter, Pro, or Premium). Once paid, this Appearance studio opens automatically.</p>
   <div className="actions"><button type="button" className="btn primary" onClick={onGoPlan}>Choose a plan</button></div>
  </section>;
 }
 const palettes=[
  {id:'sage' as const,name:'Sage Green',desc:'Calm clinical trust',swatches:['#125c49','#1f9d74','#e6f4ed']},
  {id:'ink' as const,name:'Charcoal Ink',desc:'Minimal & modern',swatches:['#1f2d38','#445b6c','#ebf0f3']},
  {id:'blue' as const,name:'Coastal Blue',desc:'Crisp medical clarity',swatches:['#1a4f7a','#2c78b3','#e7f1fa']}
 ];
 const activePalette=palettes.find(x=>x.id===theme)??palettes[0]!;
 const previewAddr=runtime.baseDomain?`${store.profile.slug}.${runtime.baseDomain}`:`${window.location.host}/p/${store.profile.slug}`;
 return <div className="ap-studio">
  <ErrorBox error={error}/>
  <div className="ap-layout">
   <div className="ap-controls">
    <section className="card ap-plan-bar">
     <img src={'/templates/'+template+'.webp'} alt={activeTierName+' template'} className="ap-plan-thumb"/>
     <div className="ap-plan-meta">
      <span className="ap-kicker">ACTIVE TEMPLATE</span>
      <h3>{activeTierName} Design</h3>
      <p>Linked to your subscription plan.</p>
     </div>
     <div className="ap-plan-btns">
      <a className="btn secondary btn-sm" href={'/p/demo?preview='+template} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Demo</a>
      <button type="button" className="btn primary btn-sm" onClick={onGoPlan}>Change plan</button>
     </div>
    </section>

    <section className="card">
     <div className="card-head"><div><h2>Store logo</h2><p>Square PNG, WEBP or JPEG (max 500 KB). Shown in header &amp; footer.</p></div></div>
     <div className="ap-logo-row">
      {logo?<img src={logo} alt="Store logo" className="ap-logo-box"/>:<div className="ap-logo-box empty">+</div>}
      <div className="ap-logo-actions">
       <label className="btn secondary btn-sm"><Upload size={14}/> {logo?'Change logo':'Upload logo'}<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void uploadLogo(e.target.files?.[0]);e.target.value=''}}/></label>
       {logo&&<button type="button" className="text-link" onClick={()=>setLogo('')}>Remove</button>}
      </div>
     </div>
    </section>

    <section className="card">
     <div className="card-head"><div><h2>Hero banner</h2><p>High-resolution pharmacy image (max 500 KB). Default applied automatically.</p></div></div>
     <div className="ap-banner-wrap">
      <img src={activeBanner} alt="Hero banner preview" className="ap-banner-img"/>
      <div className="ap-banner-actions">
       <label className="btn secondary btn-sm"><Upload size={14}/> Change banner<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{uploadBanner(e.target.files?.[0]);e.target.value=''}}/></label>
       {bannerImage&&<button type="button" className="text-link" onClick={()=>setBannerImage('')}>Reset default</button>}
      </div>
     </div>
    </section>

    <section className="card">
     <div className="card-head"><div><h2>Colour palette</h2><p>Pick a colour mood that matches your pharmacy brand.</p></div></div>
     <div className="ap-palettes">
      {palettes.map(pl=><button key={pl.id} type="button" className={'ap-swatch-card '+(theme===pl.id?'chosen':'')} onClick={()=>setTheme(pl.id)}>
       <div className="ap-dots">{pl.swatches.map(c=><i key={c} style={{background:c}}/>)}</div>
       <div><strong>{pl.name}</strong><small>{pl.desc}</small></div>
       {theme===pl.id&&<span className="ap-check"><Check size={14}/></span>}
      </button>)}
     </div>
    </section>

    <div className="ap-save-bar">
     <Btn kind={store.published?'secondary':'primary'} disabled={busy} onClick={()=>void save(false)}>{busy?'Saving…':'Save draft'}</Btn>
     {store.published&&store.moderation!=='suspended'&&<Btn disabled={busy} onClick={()=>void save(true)}>{busy?'Publishing…':'Save & publish live'}</Btn>}
    </div>
   </div>

   <aside className="ap-preview-col" aria-label="Live appearance preview">
    <div className="ap-preview-card">
     <div className="ap-preview-head">
      <span>LIVE PREVIEW</span>
      <small>{activeTierName} · {activePalette.name}</small>
     </div>
     <div className="ap-browser">
      <div className="ap-browser-bar">
       <i/><i/><i/>
       <span>{previewAddr}</span>
      </div>
      <header className="ap-site-nav" style={{borderBottomColor:activePalette.swatches[2]}}>
       <div className="ap-site-brand">
        {logo?<img src={logo} alt=""/>:<span style={{background:activePalette.swatches[0]}}>+</span>}
        <strong>{store.profile.name}</strong>
       </div>
       <span className="ap-site-pill" style={{background:activePalette.swatches[0]}}>Enquire</span>
      </header>
      <div className="ap-site-hero">
       <img src={activeBanner} alt=""/>
       <div className="ap-site-scrim" style={{background:`linear-gradient(180deg, rgba(0,0,0,.12) 0%, ${activePalette.swatches[0]}e6 100%)`}}/>
       <div className="ap-site-hero-copy">
        <small>LICENSED PHARMACY</small>
        <h4>{store.profile.name}</h4>
        <p>{store.profile.address||'Everyday health, closer to home.'}</p>
       </div>
      </div>
      <div className="ap-site-body" style={{background:activePalette.swatches[2]}}>
       <div><strong style={{color:activePalette.swatches[0]}}>{store.stock.length}</strong><span>Medicines listed</span></div>
       <div><strong style={{color:activePalette.swatches[0]}}>{store.profile.licenseNumber?'Verified':'Pending'}</strong><span>Drug licence</span></div>
      </div>
     </div>
     <a className="btn secondary full ap-full-demo" href={'/p/demo?preview='+template} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Open full {activeTierName} demo</a>
    </div>
   </aside>
  </div>
 </div>;
}
function PublishPanel({store:s,busy,publish,go}:{store:Store;busy:boolean;publish:(unpublish?:boolean)=>void;go:(t:Tab)=>void}){
 const toast=useToast();
 const {owned}=useOwnedPlan(s.id);
 const [features,setFeatures]=useState<Features|null>(null);
 useEffect(()=>{let current=true;api<Features>('/stores/'+s.id+'/features').then(f=>{if(current)setFeatures(f)}).catch(()=>{});return()=>{current=false}},[s.id]);
 const list=checks(s),ready=list.every(c=>c.ok),url=publicUrl(s.profile.slug,s.customDomain),[qr,setQr]=useState(''),[error,setError]=useState(''),[copied,setCopied]=useState(false);
 useEffect(()=>{let current=true;QRCode.toDataURL(url+'?src=qr',{width:360,margin:3,errorCorrectionLevel:'M'}).then(x=>{if(current)setQr(x)}).catch(()=>{if(current)setError('Unable to generate QR code.')});return()=>{current=false}},[url]);
 async function copy(){try{await navigator.clipboard.writeText(url);setCopied(true);toast.success('Website address copied.')}catch{const msg='Copy the website address manually.';setError(msg);toast.error(msg)}}
 function printPoster(){
  const w=window.open('','_blank','width=700,height=900');
  if(!w)return;
  const esc=(t:string)=>t.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
  w.document.write(`<!doctype html><html><head><title>${esc(s.profile.name)} QR Poster</title><style>body{font-family:Figtree,Arial,sans-serif;margin:0;padding:48px;text-align:center;color:#17392e;background:#fff}.box{border:3px solid #17392e;border-radius:20px;padding:44px 32px;max-width:560px;margin:0 auto}h1{font-size:34px;margin:10px 0 8px}p{font-size:16px;color:#4f645b;margin:6px 0}img.qr{width:280px;height:280px;margin:26px auto;display:block;border:1px solid #d7e2db;border-radius:12px;padding:10px}.lic{display:inline-block;background:#e6f2ea;padding:8px 18px;border-radius:999px;font-weight:700;font-size:14px;margin-top:12px}.url{font-size:13px;color:#5f7269;word-break:break-all;margin-top:14px}@media print{body{padding:20px}}</style></head><body><div class="box"><p style="letter-spacing:2px;font-weight:700;font-size:12px">SCAN FOR LIVE MEDICINE STOCK</p><h1>${esc(s.profile.name)}</h1><p>${esc(s.profile.address||'')}</p>${s.profile.licenseNumber?`<div class="lic">Drug Licence #${esc(s.profile.licenseNumber)}</div>`:''}<img class="qr" src="${qr}" alt="QR Code"/><p><strong>Check availability, pharmacist details &amp; timings</strong></p><p class="url">${esc(url)}</p>${s.profile.phone?`<p style="margin-top:18px;font-weight:700">Call: ${esc(s.profile.phone)}</p>`:''}</div><script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
 }
 const need=planOrder.indexOf(s.profile.template??'premium'),noPlan=owned===-1,lowPlan=owned!==null&&owned>=0&&owned<need;
  return <><div className="publish-grid">{(noPlan||lowPlan)&&<div className="notice warning plan-gate" role="status"><span>{noPlan?(s.published?'This website has no plan. The page already online stays as it is, but updates need a plan.':'Choose a plan first. Your website can be published after payment.'):'The '+planNames[need]+' design needs the '+planNames[need]+' plan. Upgrade, or choose another design in Appearance.'}</span><Btn onClick={()=>go('Subscription')}>{noPlan?'Choose a plan':'Upgrade plan'}</Btn></div>}<section className="card"><div className="card-head"><div><h2>Website publishing</h2><p>Your public page is a snapshot of the saved details and stock.</p></div><Globe size={21}/></div><Field label="Website address"><div className="url-box"><span>{url}</span><button className="icon-btn" aria-label="Copy website address" onClick={copy}><Copy size={17}/></button></div></Field>{copied&&<small className="muted">Copied to clipboard.</small>}{list.map(c=><button key={c.label} className="checkrow" onClick={()=>go(c.tab)}><div className={'check-icon '+(c.ok?'done':'')}>{c.ok?<Check size={16}/>:<span/>}</div><span>{c.label}</span></button>)}<div className="actions spaced">{s.published&&<Btn kind="secondary" disabled={busy} onClick={()=>publish(true)}>Unpublish</Btn>}<Btn disabled={busy||!ready||s.moderation==='suspended'} onClick={()=>publish()}>{busy?'Working…':s.published?'Publish updates':'Publish website'}</Btn></div><p className="muted tiny">Publication checks are informational only. Confirm applicable requirements with your drug inspector.</p>{s.publishedAt&&<small>Last published: {dateLabel(s.publishedAt)}</small>}</section><section className="card qr-card"><QrCode size={22}/><h2>Counter QR code</h2><p>Print and display at your store after publication.</p><ErrorBox error={error}/>{s.published&&s.moderation!=='suspended'&&qr?<><img className="qr-img" src={qr} alt="QR code for pharmacy website"/><div className="actions"><a className="btn secondary" download={s.profile.slug+'-qr.png'} href={qr}><Download size={17}/> Download QR</a><Btn kind="primary" type="button" onClick={printPoster}>Print A4 poster</Btn></div><a className="text-link" href={url} target="_blank" rel="noreferrer">Open public website <ExternalLink size={15}/></a></>:<div className="qr-empty"><QrCode size={58}/><span>Available after publishing</span></div>}</section></div><PosterStudio store={s}/></>;
}
function App(){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const hasReset=new URLSearchParams(window.location.search).has('reset');
 const isAuthPath=/^\/(login|signin|signup|admin)\/?$/.test(window.location.pathname);
 const [authView,setAuthView]=useState<'landing'|'login'|'signup'>(hasReset||isAuthPath?(window.location.pathname.includes('signup')?'signup':'login'):'landing');
 useEffect(()=>{window.scrollTo(0,0)},[authView,user]);
 const publicMatch=window.location.pathname.match(/^\/p\/([^/]+)\/?$/);
 const legal=legalPage(window.location.pathname);
 useEffect(()=>{if(publicMatch||legal||runtime.tenantSlug||runtime.unknownHost)return;api<User>('/auth/me').then(setUser).catch(e=>{if(!(e instanceof ApiError&&e.status===401))setError(fmtErr(e))}).finally(()=>setLoading(false))},[]);
 if(runtime.unknownHost)return <div className="public-error"><Brand/><h1>This domain is not connected yet</h1><p>If you own it, finish the steps under Custom domain in your Urbexon dashboard.</p><a className="btn primary" href={runtime.adminOrigin}>Go to Urbexon Pharmacy</a></div>;
 if(runtime.tenantSlug)return <PublicStorefront slug={runtime.tenantSlug}/>;
 if(publicMatch)return <PublicStorefront slug={publicMatch[1]}/>;
 if(legal)return <LegalPages page={legal}/>;
 if(loading)return <Loader full label="Loading Urbexon Pharmacy…"/>;
 return <>{error&&<div className="global-error"><ErrorBox error={error}/><Btn onClick={()=>window.location.reload()}>Retry</Btn></div>}{user?(user.role==='superadmin'?<AdminPanel user={user} onLogout={()=>{setUser(null);setAuthView('landing')}}/>:<Dashboard user={user} onLogout={()=>{setUser(null);setAuthView('landing')}}/>):authView==='landing'?<LandingPage onLogin={()=>setAuthView('login')} onSignup={()=>setAuthView('signup')}/>:<Auth key={authView} initialMode={authView==='signup'?'signup':'login'} onBack={()=>{window.history.replaceState({},'','/');setAuthView('landing')}} onUser={u=>{setError('');setUser(u)}}/>}</>
}
const root=createRoot(document.getElementById('root')!);
root.render(<Loader full label="Loading Urbexon Pharmacy…"/>);
api<RuntimeConfig>('/config?host='+encodeURIComponent(window.location.hostname)).then(config=>{configureRuntime(config);root.render(<ToastProvider><App/></ToastProvider>)}).catch(e=>root.render(<div className="public-error"><Brand/><h1>Website unavailable</h1><ErrorBox error={fmtErr(e)}/><Btn onClick={()=>window.location.reload()}>Retry</Btn></div>));

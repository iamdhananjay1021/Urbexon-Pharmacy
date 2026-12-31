import {useEffect,useState} from 'react';
import {ArrowRight,ExternalLink,ShieldCheck,MessageCircle,QrCode,Globe,Check,Menu,X,Languages,FileSpreadsheet,PhoneCall,Sparkles,Eye,Monitor,Smartphone,Star,Stethoscope,Contact,Image as ImageIcon} from 'lucide-react';

import {HelpBar,HelpDialog} from './HelpDesk';
import Logo from './Logo';
import {legalLinks} from './LegalPages';
import {currentTiers,money,tierCopy,tierPoints,yearlySaving} from './plans';
import {type Cycle,type TierId} from './types';

type Props={onLogin:()=>void;onSignup:()=>void};

const BrandMark=({light=false}:{light?:boolean})=>(
 <div className="lp-brand"><Logo light={light}/></div>
);

export default function LandingPage({onLogin,onSignup}:Props){
 const [menuOpen,setMenuOpen]=useState(false);
 const [cycle,setCycle]=useState<Cycle>('monthly');
 const [help,setHelp]=useState(false);
 const [ctaOpen,setCtaOpen]=useState(false);
 const [demoTier,setDemoTier]=useState<TierId|null>(null);
 const [demoTheme,setDemoTheme]=useState<'sage'|'ink'|'blue'>('sage');
 const [demoDevice,setDemoDevice]=useState<'desktop'|'mobile'>('desktop');
 const tiers=currentTiers();
 const lowestMonthly=tiers.length?Math.min(...tiers.map(t=>t.monthly)):0;
 const demoUrl=(tier?:TierId)=>tier?`/p/demo?preview=${tier}&theme=${demoTheme}`:`/p/demo?preview=premium&theme=${demoTheme}`;
 const demoFrameUrl=(tier:TierId)=>`/p/demo?preview=${tier}&theme=${demoTheme}`;
 const activeDemoTier=tiers.find(t=>t.id===demoTier)??tiers[tiers.length-1]??null;

 const openDemo=(tier:TierId='premium')=>{
  setMenuOpen(false);
  dismissCta();
  setDemoDevice('desktop');
  setDemoTier(tier);
 };

 const dismissCta=()=>{
  setCtaOpen(false);
  try{sessionStorage.setItem('ux_cta_popup_seen','1')}catch{/* ignore */}
 };

 useEffect(()=>{
  let seen=false;
  try{seen=sessionStorage.getItem('ux_cta_popup_seen')==='1'}catch{/* ignore */}
  if(seen)return;
  const t=window.setTimeout(()=>setCtaOpen(true),1200);
  return()=>window.clearTimeout(t);
 },[]);

 useEffect(()=>{
  if(!ctaOpen)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(demoTier)setDemoTier(null);else dismissCta()}};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[ctaOpen,demoTier]);

 return (
  <div className="lp-page">
   <header className="lp-header">
    <div className="lp-wrap lp-header-inner">
     <a href="#top" aria-label="Urbexon Pharmacy home"><BrandMark/></a>
     <nav className={'lp-nav '+(menuOpen?'open':'')} aria-label="Primary navigation">
      <a href="#features" onClick={()=>setMenuOpen(false)}>Features</a>
      <a href="#pricing" onClick={()=>setMenuOpen(false)}>Pricing</a>
      <button type="button" className="lp-nav-link-btn" onClick={()=>openDemo('premium')}>Live demos</button>
      <button type="button" className="lp-nav-signin" onClick={onLogin}>Sign in</button>
     </nav>
     <div className="lp-header-actions">
      <button type="button" className="lp-btn ghost lp-hide-xs" onClick={onLogin}>Sign in</button>
      <button type="button" className="lp-btn primary" onClick={onSignup}>Start free <ArrowRight size={15}/></button>
      <button type="button" className="lp-menu-btn" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?<X size={20}/>:<Menu size={20}/>}</button>
     </div>
    </div>
   </header>

   <section className="lp-hero-photo" id="top" style={{backgroundImage:'url("/default-hero-banner.jpg")'}}>
    <div className="lp-hero-photo-scrim" aria-hidden="true"/>
    <div className="lp-wrap lp-hero-photo-inner">
     <div className="lp-hero-photo-copy">
      <h1>Your medical store website, <em>live in minutes.</em></h1>
      <p>Publish your drug licence, registered pharmacist profile, and live medicine stock with WhatsApp enquiries and a printable counter QR poster.</p>
      <div className="lp-hero-ctas">
       <button type="button" className="lp-btn primary lg" onClick={onSignup}>Create your website <ArrowRight size={16}/></button>
       <button type="button" className="lp-btn secondary lg" onClick={()=>openDemo('premium')}><Eye size={16}/> Try all 3 live demos</button>
      </div>
      <div className="lp-hero-meta-row">
       <span><Check size={14}/> 3 clean templates</span>
       <span><Check size={14}/> Mobile &amp; desktop ready</span>
       <span><Check size={14}/> Custom logo &amp; banner</span>
      </div>
     </div>
     <img src="/default-hero-banner.jpg" alt="Pharmacy counter with pharmacist" className="lp-hero-mobile-img"/>
    </div>
   </section>

   <section className="lp-section" id="features">
    <div className="lp-wrap">
     <div className="lp-head">
      <h2>Simple for owners. <em>Clear for customers.</em></h2>
      <p>Manage everything from one dashboard and publish updates live whenever your stock or timings change.</p>
     </div>
     <div className="lp-feat-grid">
      <article className="lp-feat"><span className="lp-feat-ic"><ShieldCheck size={20}/></span><h3>Licence &amp; Pharmacist Info</h3><p>Show drug licence number, holder name, premises address, and registered pharmacist details with photo consent.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><FileSpreadsheet size={20}/></span><h3>Live Stock &amp; CSV Import</h3><p>Add medicines one by one or upload up to 2,000 rows via CSV with optional product photos and 7-day freshness status.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><MessageCircle size={20}/></span><h3>WhatsApp Enquiry List</h3><p>Customers can tap multiple medicines and send a single formatted availability enquiry straight to your WhatsApp.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><Languages size={20}/></span><h3>English &amp; Hindi Toggle</h3><p>Premium storefronts include a 1-tap EN / हिं language switcher so local customers can browse effortlessly.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><QrCode size={20}/></span><h3>QR Code &amp; A4 Poster</h3><p>Download your store QR code or print a ready-to-display A4 shop counter poster with your licence details.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><Globe size={20}/></span><h3>Live Google Map &amp; SEO</h3><p>Automatic store map directions, WhatsApp share preview tags, opening hours, and announcement banners.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><ImageIcon size={20}/></span><h3>WhatsApp Status Poster Studio</h3><p>1-click 1080×1920 posters auto-filled with your store name, licence, address, and timings for health camps &amp; festivals.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><Contact size={20}/></span><h3>Save Contact &amp; Rx WhatsApp</h3><p>Visitors save your number in 1 tap (.vcf card) or check prescription availability directly on WhatsApp.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><Star size={20}/></span><h3>Google Review Booster</h3><p>Add your Google Business review link so happy customers can rate your store in a single tap.</p></article>
      <article className="lp-feat"><span className="lp-feat-ic"><Stethoscope size={20}/></span><h3>Nearby Doctors Directory</h3><p>Display up to 6 nearby doctors and clinic timings right on your website to build local patient trust.</p></article>
     </div>
    </div>
   </section>

   <section className="lp-section lp-plans" id="pricing">
    <div className="lp-wrap">
     <div className="lp-head">
      <h2>Three plans. <em>One for your store.</em></h2>
      <p>Each plan has its own website design and price. Change plans anytime, your store details and stock stay as they are.</p>
      <div className="cycle-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={cycle==='monthly'} onClick={()=>setCycle('monthly')}>Monthly</button><button type="button" aria-pressed={cycle==='annual'} onClick={()=>setCycle('annual')}>Yearly</button></div>
     </div>
     <div className="lp-plan-grid">
      {tiers.map(t=><article key={t.id} className={'lp-plan '+(t.id==='premium'?'featured':'')} aria-labelledby={'plan-'+t.id}>
       <div className="lp-plan-shot">
        <img src={'/templates/'+t.id+'.webp'} width={800} height={562} loading="lazy" alt={t.name+' website design with sample store details'}/>
       </div>
       <div className="lp-plan-body">
        <div className="lp-plan-title"><h3 id={'plan-'+t.id}>{t.name}</h3>{t.id==='premium'&&<span>Recommended</span>}</div>
        <p>{tierCopy[t.id].desc}</p>
        <div className="lp-price">{money(t[cycle])} <small>/ {cycle==='monthly'?'month':'year'}</small></div>
        <p className="lp-plan-save">{cycle==='annual'?(yearlySaving(t)>0?'Save '+money(yearlySaving(t))+' compared with monthly':'Billed once a year'):'Billed every month'}</p>
        <ul>{tierPoints(t).map(x=><li key={x}><Check size={16}/> {x}</li>)}</ul>
        <div className="lp-plan-btns">
         <button type="button" className="lp-btn secondary full" onClick={()=>openDemo(t.id)}><Eye size={15}/> Preview {t.name} demo</button>
         <button type="button" className={'lp-btn full '+(t.id==='premium'?'primary':'secondary')} onClick={onSignup}>Start with {t.name} <ArrowRight size={15}/></button>
        </div>
       </div>
      </article>)}
     </div>
     <div className="lp-plan-note">
      <p><ShieldCheck size={18}/> Every plan shows your drug licence, registered pharmacist and stock details. No commission on enquiries.</p>
      <button type="button" className="lp-link lp-nav-link-btn" onClick={()=>openDemo('premium')}>Compare all 3 live demos <Eye size={14}/></button>
     </div>
    </div>
   </section>

   <section className="lp-section" id="steps">
    <div className="lp-wrap">
     <div className="lp-head">
      <h2>Go live in <em>3 simple steps.</em></h2>
     </div>
     <div className="lp-steps">
      <div className="lp-step"><span>01</span><h3>Add store &amp; licence</h3><p>Enter your trading name, address, drug licence, pharmacist details, phone, and WhatsApp number.</p></div>
      <div className="lp-step"><span>02</span><h3>Upload stock &amp; branding</h3><p>Add medicines manually or via CSV, upload your custom logo, banner, and optional product photos.</p></div>
      <div className="lp-step"><span>03</span><h3>Publish &amp; print QR</h3><p>Pick Starter, Pro, or Premium theme, publish live, and print your A4 counter QR poster for customers.</p></div>
     </div>
    </div>
   </section>

   <section className="lp-cta-band">
    <div className="lp-wrap lp-cta-inner">
     <div>
      <h2>See how your pharmacy <em>looks online.</em></h2>
      <p>Create your account and launch today, or ask our team to call and help you set it up.</p>
     </div>
     <div className="lp-cta-actions">
      <button type="button" className="lp-btn secondary lg" onClick={()=>setHelp(true)}><PhoneCall size={16}/> Get a call back</button>
      <button type="button" className="lp-btn primary lg" onClick={onSignup}>Create free account <ArrowRight size={16}/></button>
     </div>
    </div>
   </section>

   <footer className="lp-footer">
    <div className="lp-wrap lp-footer-grid">
     <div>
      <BrandMark light/>
      <p className="lp-footer-note">Simple, compliant pharmacy websites with live medicine stock, pharmacist disclosure, and counter QR codes.</p>
     </div>
     <div>
      <h4>PRODUCT</h4>
      <a href="#features">Features</a>
      <a href="#pricing">Pricing</a>
      <button type="button" className="lp-footer-btn" onClick={()=>openDemo('premium')}>Live demos</button>
     </div>
     <div>
      <h4>ACCOUNT</h4>
      <button type="button" onClick={onLogin}>Sign in</button>
      <button type="button" onClick={onSignup}>Create account</button>
      <button type="button" onClick={()=>setHelp(true)}>Get help</button>
      <a href="/admin">Admin portal</a>
     </div>
     <div>
      <h4>LEGAL</h4>
      {legalLinks.map(([id,label])=><a key={id} href={'/'+id}>{label}</a>)}
     </div>
    </div>
    <div className="lp-wrap lp-footer-bottom">
     <span>© {new Date().getFullYear()} Urbexon Pharmacy. All rights reserved.</span>
     <span>Powered by <a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">Urbexon Software Solutions LLP</a></span>
    </div>
   </footer>
   <HelpBar onOpen={()=>setHelp(true)}/>
   <HelpDialog open={help} onClose={()=>setHelp(false)}/>
   {ctaOpen&&<div className="ux-modal-backdrop lp-cta-backdrop" role="dialog" aria-modal="true" aria-labelledby="lp-cta-pop-title" onClick={e=>{if(e.target===e.currentTarget)dismissCta()}}>
    <div className="lp-cta-pop">
     <button type="button" className="lp-cta-pop-close" aria-label="Close popup" onClick={dismissCta}><X size={18}/></button>
     <div className="lp-cta-pop-media" style={{backgroundImage:'url("/default-hero-banner.jpg")'}}>
      <div className="lp-cta-pop-scrim" aria-hidden="true"/>
      <span className="lp-cta-pop-badge"><Sparkles size={13}/> Ready in minutes</span>
      <p>Your store, your brand, your QR code.</p>
     </div>
     <div className="lp-cta-pop-body">
      <h2 id="lp-cta-pop-title">Take your medical store <em>online today.</em></h2>
      <p className="lp-cta-pop-sub">Build trust with local customers using a clean website.{lowestMonthly>0?' Plans start at '+money(lowestMonthly)+'/month.':''}</p>
      <ul className="lp-cta-pop-list">
       <li><Check size={15}/> Drug licence &amp; pharmacist profile</li>
       <li><Check size={15}/> Live medicine stock &amp; WhatsApp enquiries</li>
       <li><Check size={15}/> Printable A4 counter QR poster</li>
      </ul>
      <div className="lp-cta-pop-actions">
       <button type="button" className="lp-btn primary full lg" onClick={()=>openDemo('premium')}><Eye size={16}/> Try all 3 live demos</button>
       <button type="button" className="lp-btn secondary full" onClick={()=>{dismissCta();onSignup()}}>Create your website <ArrowRight size={15}/></button>
      </div>
      <div className="lp-cta-pop-foot">
       <button type="button" className="lp-cta-pop-link" onClick={()=>{dismissCta();setHelp(true)}}><PhoneCall size={14}/> Request a free call back</button>
       <button type="button" className="lp-cta-pop-skip" onClick={dismissCta}>Maybe later</button>
      </div>
     </div>
    </div>
   </div>}
   {demoTier&&activeDemoTier&&<div className="lp-demo-backdrop" role="dialog" aria-modal="true" aria-label="Interactive plan demo preview" onClick={e=>{if(e.target===e.currentTarget)setDemoTier(null)}}>
    <div className="lp-demo-shell">
     <header className="lp-demo-top">
      <div className="lp-demo-tabs" role="tablist" aria-label="Choose template demo">
       {tiers.map(t=><button key={t.id} type="button" role="tab" aria-selected={demoTier===t.id} className={demoTier===t.id?'active':''} onClick={()=>setDemoTier(t.id)}>
        <strong>{t.name}</strong>
        <span>{money(t[cycle])}/{cycle==='monthly'?'mo':'yr'}</span>
       </button>)}
      </div>
      <div className="lp-demo-tools">
       <div className="lp-demo-swatches" role="group" aria-label="Colour theme">
        {([['sage','#1f9d74','Sage'],['ink','#3c4f5f','Charcoal'],['blue','#2874b5','Coastal blue']] as const).map(([id,hex,label])=><button key={id} type="button" title={label} aria-label={label+' theme'} aria-pressed={demoTheme===id} className={demoTheme===id?'active':''} style={{background:hex}} onClick={()=>setDemoTheme(id)}/>)}
       </div>
       <div className="lp-demo-devices" role="group" aria-label="Preview size">
        <button type="button" aria-pressed={demoDevice==='desktop'} onClick={()=>setDemoDevice('desktop')} title="Desktop preview"><Monitor size={15}/></button>
        <button type="button" aria-pressed={demoDevice==='mobile'} onClick={()=>setDemoDevice('mobile')} title="Mobile preview"><Smartphone size={15}/></button>
       </div>
       <a className="lp-btn secondary lp-demo-open" href={demoUrl(demoTier)} target="_blank" rel="noreferrer" title="Open in new tab"><ExternalLink size={14}/></a>
       <button type="button" className="lp-demo-close" aria-label="Close demo preview" onClick={()=>setDemoTier(null)}><X size={18}/></button>
      </div>
     </header>
     <div className={'lp-demo-stage '+demoDevice}>
      <div className="lp-demo-frame-wrap">
       <iframe key={demoTier+':'+demoTheme} title={activeDemoTier.name+' live website demo'} src={demoFrameUrl(demoTier)} className="lp-demo-frame"/>
      </div>
     </div>
     <footer className="lp-demo-bottom">
      <div className="lp-demo-pitch">
       <strong>{activeDemoTier.name} Plan — {money(activeDemoTier[cycle])} <small>/ {cycle==='monthly'?'month':'year'}</small></strong>
       <span>{tierCopy[activeDemoTier.id].desc}</span>
      </div>
      <div className="lp-demo-cta">
       <button type="button" className="lp-btn secondary" onClick={()=>{setDemoTier(null);setHelp(true)}}><PhoneCall size={15}/> Talk to us</button>
       <button type="button" className="lp-btn primary lg" onClick={()=>{setDemoTier(null);onSignup()}}>Get {activeDemoTier.name} now <ArrowRight size={16}/></button>
      </div>
     </footer>
    </div>
   </div>}
  </div>
 );
}

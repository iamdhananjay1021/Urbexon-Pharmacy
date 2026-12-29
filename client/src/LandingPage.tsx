import {useState} from 'react';
import {Plus,ArrowRight,ExternalLink,ShieldCheck,MessageCircle,QrCode,Globe,Check,Menu,X,Languages,FileSpreadsheet} from 'lucide-react';

type Props={onLogin:()=>void;onSignup:()=>void};

const BrandMark=({light=false}:{light?:boolean})=>(
 <div className={'lp-brand '+(light?'light':'')}>
  <span className="lp-brand-icon"><Plus size={18} strokeWidth={2.8}/></span>
  <div><strong>Urbe<span>xon</span></strong><small>PHARMACY</small></div>
 </div>
);

const templates=[
 {id:'starter',name:'Starter',desc:'A clear, classic page that puts licence and stock first.',points:['Licence and pharmacist cards','Searchable stock table','Logo, banner and QR poster']},
 {id:'pro',name:'Pro',desc:'A shop-style layout for stores with a wider medicine range.',points:['Everything in Starter','Product cards and category filters','Announcement notice strip']},
 {id:'premium',name:'Premium',desc:'A polished, white-label website that feels like your own brand.',points:['Everything in Pro','Multi-medicine WhatsApp list','English and Hindi, with live map']}
];

export default function LandingPage({onLogin,onSignup}:Props){
 const [menuOpen,setMenuOpen]=useState(false);
 const demoUrl='/p/ozas-medical-store';

 return (
  <div className="lp-page">
   <header className="lp-header">
    <div className="lp-wrap lp-header-inner">
     <a href="#top" aria-label="Urbexon Pharmacy home"><BrandMark/></a>
     <nav className={'lp-nav '+(menuOpen?'open':'')} aria-label="Primary navigation">
      <a href="#features" onClick={()=>setMenuOpen(false)}>Features</a>
      <a href="#templates" onClick={()=>setMenuOpen(false)}>Templates</a>
      <a href="#pricing" onClick={()=>setMenuOpen(false)}>Pricing</a>
      <a href={demoUrl} target="_blank" rel="noreferrer" onClick={()=>setMenuOpen(false)}>Live demo</a>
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
       <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-btn secondary lg">View live demo <ExternalLink size={15}/></a>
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
     </div>
    </div>
   </section>

   <section className="lp-section lp-plans" id="templates">
    <div className="lp-wrap">
     <div className="lp-head">
      <h2>Three designs. <em>One for your store.</em></h2>
      <p>Start with any design and switch later from Appearance. Your store details and stock stay as they are.</p>
     </div>
     <div className="lp-plan-grid">
      {templates.map(t=><article key={t.id} className={'lp-plan '+(t.id==='premium'?'featured':'')} aria-labelledby={'plan-'+t.id}>
       <div className="lp-plan-shot">
        <img src={'/templates/'+t.id+'.webp'} width={800} height={562} loading="lazy" alt={t.name+' website design with sample store details'}/>
       </div>
       <div className="lp-plan-body">
        <div className="lp-plan-title"><h3 id={'plan-'+t.id}>{t.name}</h3>{t.id==='premium'&&<span>Recommended</span>}</div>
        <p>{t.desc}</p>
        <ul>{t.points.map(x=><li key={x}><Check size={16}/> {x}</li>)}</ul>
        <button type="button" className={'lp-btn full '+(t.id==='premium'?'primary':'secondary')} onClick={onSignup}>Start with {t.name}</button>
       </div>
      </article>)}
     </div>
     <div className="lp-plan-note">
      <p><ShieldCheck size={18}/> Every design shows your drug licence, registered pharmacist and stock details.</p>
      <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-link">View live demo <ExternalLink size={14}/></a>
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

   <section className="lp-section soft" id="pricing">
    <div className="lp-wrap">
     <div className="lp-head">
      <h2><em>Simple subscription</em> per store.</h2>
      <p>No commission on medicine enquiries. Cancel renewal anytime.</p>
     </div>
     <div className="lp-price-grid">
      <article className="lp-price-card">
       <h3>Monthly</h3>
       <div className="lp-price">₹999 <small>/ month</small></div>
       <p>Flexible monthly billing for single or multiple stores.</p>
       <ul>
        <li><Check size={14}/> Full dashboard &amp; live publishing</li>
        <li><Check size={14}/> All 3 designs: Starter, Pro &amp; Premium</li>
        <li><Check size={14}/> Up to 2,000 stock items</li>
        <li><Check size={14}/> Cloudinary image uploads</li>
        <li><Check size={14}/> Printable QR code &amp; A4 poster</li>
       </ul>
       <button type="button" className="lp-btn secondary full" onClick={onSignup}>Get started</button>
      </article>
      <article className="lp-price-card highlight">
       <span className="lp-save">SAVE ₹3,989 / YEAR</span>
       <h3>Annual</h3>
       <div className="lp-price">₹7,999 <small>/ year</small></div>
       <p>Best value for year-round pharmacy presence &amp; updates.</p>
       <ul>
        <li><Check size={14}/> Everything in Monthly plan</li>
        <li><Check size={14}/> All 3 designs: Starter, Pro &amp; Premium</li>
        <li><Check size={14}/> One payment for the full year</li>
        <li><Check size={14}/> Priority support &amp; GST receipt</li>
       </ul>
       <button type="button" className="lp-btn primary full" onClick={onSignup}>Start with Annual <ArrowRight size={15}/></button>
      </article>
     </div>
    </div>
   </section>

   <section className="lp-cta-band">
    <div className="lp-wrap lp-cta-inner">
     <div>
      <h2>See how your pharmacy <em>looks online.</em></h2>
      <p>Explore the live demo first, or create your account and launch your store website today.</p>
     </div>
     <div className="lp-cta-actions">
      <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-btn secondary lg">View live demo <ExternalLink size={15}/></a>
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
      <a href="#templates">Templates</a>
      <a href="#pricing">Pricing</a>
      <a href={demoUrl} target="_blank" rel="noreferrer">Live demo</a>
     </div>
     <div>
      <h4>ACCOUNT</h4>
      <button type="button" onClick={onLogin}>Sign in</button>
      <button type="button" onClick={onSignup}>Create account</button>
      <a href="/admin">Admin portal</a>
     </div>
    </div>
    <div className="lp-wrap lp-footer-bottom">
     <span>© {new Date().getFullYear()} Urbexon Pharmacy. All rights reserved.</span>
     <span>Powered by <a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">Urbexon Software Solutions LLP</a></span>
    </div>
   </footer>
  </div>
 );
}

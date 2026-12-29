import {useState} from 'react';
import {Plus,ArrowRight,ExternalLink,ShieldCheck,Package,Palette,MessageCircle,QrCode,Globe,Check,Menu,X,Stethoscope,Sparkles,Languages,FileSpreadsheet} from 'lucide-react';

type Props={onLogin:()=>void;onSignup:()=>void};

const BrandMark=({light=false}:{light?:boolean})=>(
 <div className={'lp-brand '+(light?'light':'')}>
  <span className="lp-brand-icon"><Plus size={18} strokeWidth={2.8}/></span>
  <div><strong>urbexon<span>.</span></strong><small>PHARMACY</small></div>
 </div>
);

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
     </nav>
     <div className="lp-header-actions">
      <button type="button" className="lp-btn ghost lp-hide-xs" onClick={onLogin}>Sign in</button>
      <button type="button" className="lp-btn primary" onClick={onSignup}>Start free <ArrowRight size={15}/></button>
      <button type="button" className="lp-menu-btn" aria-label="Toggle menu" onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?<X size={20}/>:<Menu size={20}/>}</button>
     </div>
    </div>
   </header>

   <section className="lp-hero" id="top">
    <div className="lp-hero-glow" aria-hidden="true"/>
    <div className="lp-wrap lp-hero-grid">
     <div className="lp-hero-copy">
      <span className="lp-eyebrow"><Sparkles size={13}/> BUILT FOR INDIAN PHARMACIES</span>
      <h1>Your medical store website.<br/><span>Live in minutes.</span></h1>
      <p>Display your drug licence, registered pharmacist profile, and live medicine stock with a custom logo, WhatsApp enquiries, and a printable counter QR poster — no coding required.</p>
      <div className="lp-hero-ctas">
       <button type="button" className="lp-btn cream lg" onClick={onSignup}>Create your website <ArrowRight size={16}/></button>
       <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-btn outline-light lg">Explore live demo <ExternalLink size={15}/></a>
      </div>
      <div className="lp-hero-checks">
       <span><Check size={14}/> No online medicine sale needed</span>
       <span><Check size={14}/> Ready for mobile &amp; desktop</span>
       <span><Check size={14}/> Custom store logo &amp; banner</span>
      </div>
     </div>

     <div className="lp-hero-visual">
      <div className="lp-browser">
       <div className="lp-browser-bar"><i/><i/><i/><span>ozas-medical-store.urbexon.in</span></div>
       <div className="lp-browser-hero">
        <img src="/default-hero-banner.jpg" alt="Sample pharmacy storefront preview"/>
        <div className="lp-browser-scrim">
         <span className="lp-mini-badge">LIVE STOREFRONT</span>
         <strong>Ozas Medical Store</strong>
         <small>Drug Licence #09876578 · Stock updated</small>
        </div>
       </div>
       <div className="lp-browser-grid">
        <div className="lp-mini-card"><ShieldCheck size={16}/><div><strong>Licence &amp; Pharmacist</strong><small>Publicly disclosed</small></div></div>
        <div className="lp-mini-card"><Package size={16}/><div><strong>Live Medicine Stock</strong><small>Search &amp; filters</small></div></div>
        <div className="lp-mini-card"><MessageCircle size={16}/><div><strong>WhatsApp Enquiry</strong><small>Direct to store</small></div></div>
        <div className="lp-mini-card"><QrCode size={16}/><div><strong>A4 Counter QR</strong><small>Print in 1 click</small></div></div>
       </div>
      </div>
     </div>
    </div>
   </section>

   <div className="lp-trust-strip">
    <div className="lp-wrap lp-trust-inner">
     <span><ShieldCheck size={17}/> Drug Licence &amp; Pharmacist Disclosure</span>
     <span><Palette size={17}/> 3 Ready Website Templates</span>
     <span><MessageCircle size={17}/> Multi-Medicine WhatsApp List</span>
     <span><QrCode size={17}/> Printable Counter QR Poster</span>
    </div>
   </div>

   <section className="lp-section" id="features">
    <div className="lp-wrap">
     <div className="lp-head">
      <span className="lp-kicker">EVERYTHING YOUR STORE NEEDS</span>
      <h2>Simple for owners. Clear for customers.</h2>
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

   <section className="lp-section soft" id="templates">
    <div className="lp-wrap">
     <div className="lp-head">
      <span className="lp-kicker">3 WEBSITE TEMPLATES</span>
      <h2>Choose the look that fits your pharmacy.</h2>
      <p>Every template includes mandatory licence, pharmacist, and stock disclosure fields — switch anytime from Appearance.</p>
     </div>
     <div className="lp-tier-grid">
      <article className="lp-tier">
       <div className="lp-tier-art starter"><i/><b/><span/></div>
       <h3>Starter</h3>
       <p>Clean classic layout with fast searchable stock table, product thumbnails, and licence disclosure.</p>
       <ul>
        <li><Check size={14}/> Licence &amp; pharmacist cards</li>
        <li><Check size={14}/> Searchable stock table</li>
        <li><Check size={14}/> Logo, banner &amp; QR poster</li>
       </ul>
       <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-link">Explore live demo <ArrowRight size={14}/></a>
      </article>
      <article className="lp-tier">
       <div className="lp-tier-art pro"><i/><b/><span/></div>
       <h3>Pro</h3>
       <p>Modern store layout with card/table toggle, featured item sidebar, category pills, and support band.</p>
       <ul>
        <li><Check size={14}/> Everything in Starter</li>
        <li><Check size={14}/> Card grid &amp; category filters</li>
        <li><Check size={14}/> Announcement notice strip</li>
       </ul>
       <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-link">Explore live demo <ArrowRight size={14}/></a>
      </article>
      <article className="lp-tier featured">
       <div className="lp-tier-top"><span>MOST POPULAR</span></div>
       <div className="lp-tier-art premium"><i/><b/><span/></div>
       <h3>Premium</h3>
       <p>Minimal white-label storefront with multi-medicine WhatsApp enquiry list, Hindi toggle, and live map.</p>
       <ul>
        <li><Check size={14}/> Everything in Pro</li>
        <li><Check size={14}/> Multi-medicine WhatsApp list</li>
        <li><Check size={14}/> EN/हिं toggle &amp; white-label footer</li>
       </ul>
       <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-link">Explore live demo <ArrowRight size={14}/></a>
      </article>
     </div>
    </div>
   </section>

   <section className="lp-section" id="steps">
    <div className="lp-wrap">
     <div className="lp-head">
      <span className="lp-kicker">HOW IT WORKS</span>
      <h2>Go live in 3 simple steps.</h2>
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
      <span className="lp-kicker">TRANSPARENT PRICING</span>
      <h2>Simple subscription per store.</h2>
      <p>No commission on medicine enquiries. Cancel renewal anytime.</p>
     </div>
     <div className="lp-price-grid">
      <article className="lp-price-card">
       <h3>Monthly</h3>
       <div className="lp-price">₹299 <small>/ month</small></div>
       <p>Flexible monthly billing for single or multiple stores.</p>
       <ul>
        <li><Check size={14}/> Full dashboard &amp; live publishing</li>
        <li><Check size={14}/> Up to 2,000 stock items</li>
        <li><Check size={14}/> Cloudinary image uploads</li>
        <li><Check size={14}/> Printable QR code &amp; A4 poster</li>
       </ul>
       <button type="button" className="lp-btn secondary full" onClick={onSignup}>Get started</button>
      </article>
      <article className="lp-price-card highlight">
       <span className="lp-save">SAVE ₹589 / YEAR</span>
       <h3>Annual</h3>
       <div className="lp-price">₹2,999 <small>/ year</small></div>
       <p>Best value for year-round pharmacy presence &amp; updates.</p>
       <ul>
        <li><Check size={14}/> Everything in Monthly plan</li>
        <li><Check size={14}/> All 3 website templates included</li>
        <li><Check size={14}/> Premium white-label storefront</li>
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
      <span className="lp-eyebrow"><Stethoscope size={13}/> READY TO LAUNCH?</span>
      <h2>See how your pharmacy looks online.</h2>
      <p>Explore the live demo first, or create your account and launch your store website today.</p>
     </div>
     <div className="lp-cta-actions">
      <a href={demoUrl} target="_blank" rel="noreferrer" className="lp-btn outline-light lg">View live demo <ExternalLink size={15}/></a>
      <button type="button" className="lp-btn cream lg" onClick={onSignup}>Create free account <ArrowRight size={16}/></button>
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

import {useEffect,useRef,useState} from 'react';
import {MapPin,Clock,Search,ArrowRight,Phone,ShieldCheck,Stethoscope,MessageCircle,Mail,X,Menu,Pill,LayoutGrid,List,ExternalLink,ArrowUp,CheckCircle2} from 'lucide-react';
import {api} from './api';
import {dateLabel,fresh,type Profile,type Stock,type WebsiteTemplate} from './types';

type PublicData={profile:Omit<Profile,'photoConsent'>;stock:Stock[];stockUpdatedAt:string;publishedAt:string};
type FilterMode='all'|'in_stock'|'out_of_stock';

const cleanPhone=(value:string)=>value.replace(/[^+0-9]/g,'');
const waHref=(raw:string,message:string)=>{
 const digits=raw.replace(/[^0-9]/g,'');
 const normalized=digits.length===10?'91'+digits:digits;
 return normalized?'https://wa.me/'+normalized+'?text='+encodeURIComponent(message):'';
};
const mapsHref=(address:string)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address);
const detectCategory=(r:Stock):string=>{
 const t=(r.medicine+' '+r.generic).toLowerCase();
 if(/syrup|gel|suspension|drop|spray|liquid/.test(t))return 'Syrups & Gels';
 if(/ors|sachet|electral|hydration|powder/.test(t))return 'ORS & Care';
 if(/vitamin|calcium|shelcal|omega|zinc|iron|supplement/.test(t))return 'Vitamins';
 if(/capsule|cap\b/.test(t))return 'Capsules';
 if(/bandage|gauze|antiseptic|cotton|thermometer|oximeter|mask/.test(t))return 'First Aid';
 if(/tablet|tab\b|650|500|mg/.test(t))return 'Tablets';
 return 'Essentials';
};
const setMeta=(attr:'name'|'property',key:string,content:string)=>{
 if(!content)return;
 let el=document.querySelector(`meta[${attr}="${key}"]`);
 if(!el){el=document.createElement('meta');el.setAttribute(attr,key);document.head.appendChild(el)}
 el.setAttribute('content',content);
};
const i18n={
 en:{home:'Home',stock:'Stock',services:'Services',licence:'Licence',contact:'Contact',enquire:'Enquire',browse:'Browse stock',call:'Call store',whatsapp:'WhatsApp',tagline:'Everyday health,',closer:'closer to home.',editEyebrow:'A THOUGHTFUL EVERYDAY EDIT',editTitle:'Care for every',editEm:'kind of day.',invEyebrow:'LIVE STORE INVENTORY',invTitle:'Good things,',invEm:'close at hand.',all:'All items',inStock:'In stock',outStock:'Out of stock',addList:'+ Add',addedList:'Added',listBtn:'Enquiry list',sendWa:'Send list on WhatsApp',clear:'Clear',disclaimer:(n:string)=>`Information is supplied directly by ${n}. This website does not sell or dispense medicines online.`,srvTitle:'Good care goes beyond',srvEm:'the counter.',trustEyebrow:'TRUST & DISCLOSURE',trustTitle:'Care that feels',trustEm:'like it belongs.',contactTitle:'We’re just around',contactEm:'the corner.',helpTitle:'How can we help?',copyLink:'Copy store link to share',copied:'Store link copied!'},
 hi:{home:'होम',stock:'दवा स्टॉक',services:'सेवाएँ',licence:'लाइसेंस',contact:'संपर्क',enquire:'पूछताछ',browse:'स्टॉक देखें',call:'कॉल करें',whatsapp:'व्हाट्सएप',tagline:'हर दिन की सेहत,',closer:'आपके करीब।',editEyebrow:'दैनिक स्वास्थ्य सेवाएँ',editTitle:'हर ज़रूरत के लिए',editEm:'सही देखभाल।',invEyebrow:'लाइव दवा स्टॉक',invTitle:'जरूरी दवाइयाँ,',invEm:'अब आसानी से।',all:'सभी दवाएँ',inStock:'उपलब्ध',outStock:'स्टॉक खत्म',addList:'+ जोड़ें',addedList:'जुड़ी हुई',listBtn:'पूछताछ सूची',sendWa:'WhatsApp पर सूची भेजें',clear:'हटाएँ',disclaimer:(n:string)=>`यह जानकारी ${n} द्वारा दी गई है। यह वेबसाइट ऑनलाइन दवा बिक्री या डिलीवरी नहीं करती।`,srvTitle:'अच्छी देखभाल,',srvEm:'काउंटर से आगे।',trustEyebrow:'विश्वास और लाइसेंस',trustTitle:'प्रमाणित और',trustEm:'विश्वसनीय सेवा।',contactTitle:'हम आपके',contactEm:'बिल्कुल पास हैं।',helpTitle:'हम कैसे मदद करें?',copyLink:'वेबसाइट लिंक कॉपी करें',copied:'लिंक कॉपी हो गया!'}
};

export default function PublicStorefront({slug}:{slug:string}){
 const [data,setData]=useState<PublicData|null>(null);
 const [err,setErr]=useState('');
 const [q,setQ]=useState('');
 const [filter,setFilter]=useState<FilterMode>('all');
 const [view,setView]=useState<'grid'|'table'>('grid');
 const [selected,setSelected]=useState<Stock|null>(null);
 const [enquiryMed,setEnquiryMed]=useState('');
 const [menuOpen,setMenuOpen]=useState(false);
 const [legal,setLegal]=useState<'privacy'|'terms'|null>(null);
 const [linkCopied,setLinkCopied]=useState(false);
 const [lang,setLang]=useState<'en'|'hi'>('en');
 const [category,setCategory]=useState('All');
 const [enquiryIds,setEnquiryIds]=useState<string[]>([]);
 const [listOpen,setListOpen]=useState(false);
 const searchRef=useRef<HTMLInputElement>(null);
 const copyStoreLink=()=>{navigator.clipboard?.writeText(window.location.href).then(()=>{setLinkCopied(true);setTimeout(()=>setLinkCopied(false),2000)}).catch(()=>{})};
 const toggleEnquiry=(id:string)=>setEnquiryIds(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id]);

 useEffect(()=>{
  setErr('');setData(null);
  api<PublicData>('/public/'+encodeURIComponent(slug))
   .then(d=>{
    setData(d);
    const title=`${d.profile.name} | Pharmacy & Live Medicine Stock`;
    const desc=d.profile.about||`${d.profile.name} — Licence #${d.profile.licenseNumber||'On record'}. ${d.profile.address||''}`.trim();
    const img=(d.profile.bannerImage||'/default-hero-banner.jpg');
    document.title=title;
    setMeta('name','description',desc);
    setMeta('property','og:title',title);
    setMeta('property','og:description',desc);
    setMeta('property','og:image',img.startsWith('http')?img:window.location.origin+img);
   })
   .catch(e=>setErr(e instanceof Error?e.message:'Website unavailable.'));
 },[slug]);

 if(err)return (
  <div className="public-error">
   <div className="wn-logo dark"><span className="wn-badge">+</span><div><strong>urbexon<span>.</span></strong><small>PHARMACY</small></div></div>
   <h1>Website unavailable</h1>
   <p>{err}</p>
  </div>
 );
 if(!data)return <div className="loading">Loading pharmacy…</div>;

 const p=data.profile;
 const template:WebsiteTemplate=p.template==='starter'||p.template==='pro'||p.template==='premium'?p.template:'premium';
 const bannerUrl=p.bannerImage||'/default-hero-banner.jpg';
 const isFresh=fresh(data.stockUpdatedAt);
 const phoneTel=p.phone?cleanPhone(p.phone):'';
 const waBase=p.whatsapp||p.phone;
 const generalWa=waBase?waHref(waBase,`Hello ${p.name}, I would like to check medicine availability.`):'';
 const customWa=waBase?waHref(waBase,enquiryMed.trim()?`Hello ${p.name}, is "${enquiryMed.trim()}" currently available in store?`:`Hello ${p.name}, I would like to check medicine availability.`):'';
 const t=i18n[lang];
 const categories=Array.from(new Set(data.stock.map(detectCategory)));
 const stockList=data.stock.filter(r=>{
  const matchQ=!q.trim()||(r.medicine+' '+r.generic+' '+r.manufacturer).toLowerCase().includes(q.trim().toLowerCase());
  const matchFilter=filter==='all'||(filter==='in_stock'?r.quantity>0:r.quantity===0);
  const matchCat=category==='All'||detectCategory(r)===category;
  return matchQ&&matchFilter&&matchCat;
 });
 const enquiryItems=data.stock.filter(r=>enquiryIds.includes(r.id));
 const listWa=waBase&&enquiryItems.length?waHref(waBase,`Hello ${p.name}, please confirm availability for:\n`+enquiryItems.map((r,i)=>`${i+1}. ${r.medicine}${r.generic?` (${r.generic})`:''}`).join('\n')):'';
 const inStockCount=data.stock.filter(r=>r.quantity>0).length;
 const outStockCount=data.stock.length-inStockCount;
 const featured=data.stock.find(r=>r.quantity>0)||data.stock[0]||null;
 const goSearch=()=>{setMenuOpen(false);document.getElementById('stock')?.scrollIntoView({behavior:'smooth'});setTimeout(()=>searchRef.current?.focus(),350)};

 const detailModal=selected&&(
  <div className="wn-modal-backdrop" role="dialog" aria-modal="true" aria-label="Medicine details" onClick={()=>setSelected(null)}>
   <div className="wn-modal" onClick={e=>e.stopPropagation()}>
    <button type="button" className="wn-modal-close" aria-label="Close medicine details" onClick={()=>setSelected(null)}><X size={19}/></button>
    <div className="wn-modal-art">
     {selected.image?<img src={selected.image} alt={selected.medicine} className="wn-modal-photo"/>:<div className="wn-modal-pill-icon"><Pill size={38}/></div>}
     <span className={'wn-stock-pill '+(selected.quantity>0?'in':'out')}>{selected.quantity>0?`${selected.quantity} units listed`:'Currently out of stock'}</span>
    </div>
    <div className="wn-modal-body">
     <span className="wn-eyebrow">{selected.manufacturer||'PHARMACY INVENTORY'}</span>
     <h2>{selected.medicine}</h2>
     <dl className="wn-modal-dl">
      <div><dt>Generic name</dt><dd>{selected.generic||'Not specified'}</dd></div>
      <div><dt>Quantity listed</dt><dd>{selected.quantity}</dd></div>
      {p.hospital&&<><div><dt>Purchase price</dt><dd>{selected.purchasePrice!==null?`₹${selected.purchasePrice.toFixed(2)}`:'—'}</dd></div><div><dt>Sale price</dt><dd>{selected.salePrice!==null?`₹${selected.salePrice.toFixed(2)}`:'—'}</dd></div></>}
     </dl>
     <p className="tiny muted">Last stock update: {dateLabel(data.stockUpdatedAt)}. Confirm availability and pricing at the store counter.</p>
     <div className="wn-enquiry-actions">
      {waBase&&<a href={waHref(waBase,`Hello ${p.name}, is "${selected.medicine}" currently available?`)} target="_blank" rel="noopener noreferrer" className="wn-btn solid"><MessageCircle size={16}/> Ask on WhatsApp</a>}
      {phoneTel&&<a href={'tel:'+phoneTel} className="wn-btn outline-dark"><Phone size={16}/> Call store</a>}
     </div>
    </div>
   </div>
  </div>
 );

 const legalModal=legal&&(
  <div className="wn-modal-backdrop" role="dialog" aria-modal="true" aria-label={legal==='privacy'?'Privacy policy':'Terms and conditions'} onClick={()=>setLegal(null)}>
   <div className="wn-modal single" onClick={e=>e.stopPropagation()}>
    <button type="button" className="wn-modal-close" aria-label="Close legal notice" onClick={()=>setLegal(null)}><X size={19}/></button>
    <div className="wn-modal-body">
     <span className="wn-eyebrow">{p.name.toUpperCase()}</span>
     <h2>{legal==='privacy'?'Privacy policy':'Terms & conditions'}</h2>
     {legal==='privacy'?(
      <p>This website displays pharmacy licence, registered pharmacist, and medicine stock information supplied by {p.name}. No online orders, payments, or prescriptions are processed or stored here. Any WhatsApp, phone, or email enquiry opens directly with the pharmacy outside this website.</p>
     ):(
      <p>Medicine availability and pricing shown on this page are informational only and may change in store. This site does not provide medical advice, sell medicines online, or replace a valid prescription from a qualified practitioner. Verify availability directly with {p.name}.</p>
     )}
     <button type="button" className="wn-btn solid" onClick={()=>setLegal(null)}>Close</button>
    </div>
   </div>
  </div>
 );

 /* ==================== TIER 1: STARTER ==================== */
 if(template==='starter'){
  return (
   <div className={'st-page '+p.theme} id="home">
    <header className="st-header">
     <div className="st-wrap st-header-inner">
      <div className="st-brand">{p.logo?<img src={p.logo} alt={p.name} className="pub-brand-logo"/>:<span className="st-cross">+</span>}<div><strong>{p.name}</strong><small>{p.hospital?'Hospital Pharmacy':'Retail Pharmacy'}</small></div></div>
      <div className="st-header-links">
       {p.hours&&<span className="st-hide-sm"><Clock size={14}/>{p.hours}</span>}
       {phoneTel&&<a className="st-call" href={'tel:'+phoneTel}><Phone size={15}/> {p.phone}</a>}
      </div>
     </div>
    </header>

    <section className="st-hero st-hero-photo" style={{backgroundImage:`url("${bannerUrl}")`}}>
     <div className="st-hero-scrim" aria-hidden="true"/>
     <div className="st-wrap st-hero-inner">
      <div className="st-hero-copy">
       <span className="st-eyebrow">{p.hospital?'LICENSED HOSPITAL PHARMACY':'LICENSED RETAIL PHARMACY'}</span>
       <h1>{p.name}</h1>
       <div className="st-hero-meta">
        <span><MapPin size={15}/>{p.address}</span>
        <span><ShieldCheck size={15}/>Licence #{p.licenseNumber||'On record'}</span>
       </div>
       <div className="st-hero-actions">
        <a href="#stock" className="btn primary">View medicine stock</a>
        {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer" className="btn secondary"><MessageCircle size={16}/> WhatsApp</a>}
       </div>
      </div>
      <img src={bannerUrl} alt={p.name} className="hero-mobile-banner"/>
     </div>
    </section>

    <main className="st-wrap st-main">
     <div className="public-grid" id="licence">
      <section className="card">
       <h2><ShieldCheck size={20}/> Pharmacy licence</h2>
       <dl>
        <dt>Drug licence number(s)</dt><dd>{p.licenseNumber||'Not provided'}</dd>
        <dt>Licence holder</dt><dd>{p.licenseHolder||'Not provided'}</dd>
        <dt>Pharmacy category</dt><dd>{p.hospital?'Hospital pharmacy':'Retail pharmacy'}</dd>
        <dt>Licensed premises</dt><dd>{p.address||'Not provided'}</dd>
       </dl>
      </section>
      <section className="card">
       <h2><Stethoscope size={20}/> Registered pharmacist</h2>
       <div className="pharm-person">
        {p.photo&&<img src={p.photo} alt={p.pharmacist||'Registered pharmacist'}/>}
        <dl>
         <dt>Name</dt><dd>{p.pharmacist||'Not provided'}</dd>
         <dt>Registration number</dt><dd>{p.registration||'Not provided'}</dd>
         <dt>Last published</dt><dd>{dateLabel(data.publishedAt)}</dd>
        </dl>
       </div>
      </section>
     </div>

     <section className="card public-stock" id="stock">
      <div className="card-head">
       <div><h2>Medicine stock</h2><p>Updated {dateLabel(data.stockUpdatedAt)}</p></div>
       <span className={'status '+(isFresh?'live':'draft')}><span/>{isFresh?'Current':'Update overdue'}</span>
      </div>
      {!isFresh&&<div className="notice warning">Contact the pharmacy to confirm current availability.</div>}
      <div className="search">
       <Search size={18}/>
       <input ref={searchRef} placeholder="Search medicine or generic name" aria-label="Search medicines" value={q} onChange={e=>setQ(e.target.value)}/>
       {q&&<button type="button" className="icon-btn" aria-label="Clear search" onClick={()=>setQ('')}><X size={15}/></button>}
      </div>
      <div className="table-wrap">
       <table>
        <thead><tr><th>Photo</th><th>Medicine</th><th>Manufacturer</th><th>Generic name</th><th>Stock</th>{p.hospital&&<><th>Purchase price</th><th>Sale price</th></>}<th>Action</th></tr></thead>
        <tbody>
         {stockList.map(r=>(
          <tr key={r.id}>
           <td>{r.image?<img src={r.image} alt={r.medicine} className="pub-table-thumb"/>:<div className="pub-table-thumb placeholder"><Pill size={15}/></div>}</td>
           <td><strong>{r.medicine}</strong></td>
           <td>{r.manufacturer||'—'}</td>
           <td>{r.generic||'—'}</td>
           <td>{r.quantity}</td>
           {p.hospital&&<><td>{r.purchasePrice!==null?`₹${r.purchasePrice.toFixed(2)}`:'—'}</td><td>{r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:'—'}</td></>}
           <td><button type="button" className="text-link" onClick={()=>setSelected(r)}>Details</button></td>
          </tr>
         ))}
        </tbody>
       </table>
      </div>
      {stockList.length===0&&<div className="empty">No matching medicines.</div>}
      <p className="tiny muted">Information is supplied by {p.name}. This website does not sell or dispense medicines online.</p>
     </section>
    </main>

    <footer className="st-footer">
     <div className="st-wrap st-footer-inner">
      <div><strong>{p.name}</strong> · {p.address}</div>
      <div className="st-footer-links">
       <button type="button" onClick={()=>setLegal('privacy')}>Privacy</button>
       <button type="button" onClick={()=>setLegal('terms')}>Terms</button>
       <span>Website by Urbexon</span>
      </div>
     </div>
    </footer>
    {detailModal}
    {legalModal}
   </div>
  );
 }

 /* ==================== TIER 2: PRO (Commerce-style pharmacy layout) ==================== */
 if(template==='pro'){
  return (
   <div className={'pr-page '+p.theme} id="home">
    <div className="pr-topbar">
     <div className="pr-wrap pr-topbar-inner">
      <span>{p.announcement||`Welcome to ${p.name} · ${p.address||'Licensed pharmacy'}`}</span>
      <span className="st-hide-sm">{p.hours||'Stock updated '+dateLabel(data.stockUpdatedAt)}</span>
     </div>
    </div>

    <header className="pr-header">
     <div className="pr-wrap pr-header-top">
      <a href="#home" className="pr-logo">
       {p.logo?<img src={p.logo} alt={p.name} className="pub-brand-logo"/>:<span className="pr-cross">+</span>}
       <div><strong>{p.name}</strong><small>{p.hospital?'HOSPITAL STORE':'PHARMACY STORE'}</small></div>
      </a>
      <nav className={'pr-nav '+(menuOpen?'open':'')} aria-label="Store navigation">
       <a href="#home" onClick={()=>setMenuOpen(false)}>Home</a>
       <a href="#stock" onClick={()=>setMenuOpen(false)}>Medicines</a>
       <a href="#services" onClick={()=>setMenuOpen(false)}>Services</a>
       <a href="#licence" onClick={()=>setMenuOpen(false)}>Licence</a>
       <a href="#contact" onClick={()=>setMenuOpen(false)}>Contact</a>
      </nav>
      <button type="button" className="wn-menu-btn" aria-label="Toggle menu" onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?<X size={20}/>:<Menu size={20}/>}</button>
     </div>
     <div className="pr-wrap pr-header-bar">
      <div className="pr-search">
       <input ref={searchRef} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')document.getElementById('stock')?.scrollIntoView({behavior:'smooth'})}} placeholder="Search medicine, generic name or manufacturer…" aria-label="Search medicines"/>
       {q&&<button type="button" aria-label="Clear search" onClick={()=>setQ('')}><X size={15}/></button>}
       <button type="button" className="pr-search-btn" aria-label="Go to search results" onClick={()=>document.getElementById('stock')?.scrollIntoView({behavior:'smooth'})}><Search size={17}/></button>
      </div>
      <a href="#stock" className="pr-count-badge">
       <Pill size={16}/>
       <span><strong>{inStockCount}</strong> IN STOCK · {data.stock.length} ITEMS</span>
      </a>
     </div>
    </header>

    <section className="pr-hero" style={{backgroundImage:`url("${bannerUrl}")`}}>
     <div className="pr-hero-bg" aria-hidden="true"/>
     <div className="pr-wrap pr-hero-inner">
      <div className="pr-hero-copy">
       <span className="pr-hero-eyebrow">WE HELP YOU</span>
       <h1>{p.name}<br/><span>TO LIVE A HEALTHY LIFE</span></h1>
       <div className="pr-hero-actions">
        <a href="#stock" className="pr-btn-solid">Browse medicines <ArrowRight size={15}/></a>
        {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer" className="pr-btn-outline"><MessageCircle size={15}/> WhatsApp enquiry</a>}
       </div>
      </div>
      <img src={bannerUrl} alt={p.name} className="hero-mobile-banner"/>
     </div>
    </section>

    <main className="pr-wrap pr-main" id="stock">
     {!isFresh&&<div className="wn-warn-banner"><Clock size={16}/> Stock list was last updated on {dateLabel(data.stockUpdatedAt)}. Confirm availability at the store counter.</div>}
     <div className="pr-catalog-layout">
      <section className="pr-catalog-col">
       <div className="pr-tabs-bar">
        <div className="pr-tabs" role="tablist">
         <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>ALL ({data.stock.length})</button>
         <button type="button" className={filter==='in_stock'?'active':''} onClick={()=>setFilter('in_stock')}>IN STOCK ({inStockCount})</button>
         <button type="button" className={filter==='out_of_stock'?'active':''} onClick={()=>setFilter('out_of_stock')}>OUT OF STOCK ({outStockCount})</button>
        </div>
        <div className="wn-view-toggle">
         <button type="button" className={view==='grid'?'active':''} aria-label="Card view" onClick={()=>setView('grid')}><LayoutGrid size={15}/></button>
         <button type="button" className={view==='table'?'active':''} aria-label="Table view" onClick={()=>setView('table')}><List size={15}/></button>
        </div>
       </div>
       {categories.length>1&&(
        <div className="wnx-cat-pills" role="tablist" aria-label="Medicine categories">
         <button type="button" className={category==='All'?'active':''} onClick={()=>setCategory('All')}>All</button>
         {categories.map(c=><button key={c} type="button" className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}
        </div>
       )}

       {stockList.length===0?(
        <div className="wn-empty"><Pill size={30}/><h3>No matching medicines</h3><p>Clear your search or enquire with our pharmacy counter.</p></div>
       ):view==='grid'?(
        <div className="pr-grid">
         {stockList.map(r=>(
          <button type="button" className="pr-card" key={r.id} onClick={()=>setSelected(r)}>
           <div className="pr-card-img">
            <span className={'pr-ribbon-tag '+(r.quantity>0?'in':'out')}>{r.quantity>0?'IN STOCK':'OUT'}</span>
            {r.image?<img src={r.image} alt={r.medicine} className="pub-card-photo"/>:<Pill size={32}/>}
           </div>
           <h3>{r.medicine}</h3>
           <p>{r.generic||r.manufacturer||'Medicine'}</p>
           <div className="pr-card-foot">
            <strong>{p.hospital&&r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:`Qty: ${r.quantity}`}</strong>
            <span>Details →</span>
           </div>
          </button>
         ))}
        </div>
       ):(
        <div className="wn-table-card">
         <div className="table-wrap">
          <table>
           <thead><tr><th>Medicine</th><th>Manufacturer</th><th>Generic name</th><th>Stock</th>{p.hospital&&<><th>Purchase ₹</th><th>Sale ₹</th></>}<th>Action</th></tr></thead>
           <tbody>
            {stockList.map(r=>(
             <tr key={r.id}>
              <td><strong>{r.medicine}</strong></td>
              <td>{r.manufacturer||'—'}</td>
              <td>{r.generic||'—'}</td>
              <td>{r.quantity}</td>
              {p.hospital&&<><td>{r.purchasePrice!==null?`₹${r.purchasePrice.toFixed(2)}`:'—'}</td><td>{r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:'—'}</td></>}
              <td><button type="button" className="text-link" onClick={()=>setSelected(r)}>Details</button></td>
             </tr>
            ))}
           </tbody>
          </table>
         </div>
        </div>
       )}
       <p className="wn-disclaimer">Information is supplied by {p.name}. This website does not sell or dispense medicines online.</p>
      </section>

      <aside className="pr-sidebar">
       <div className="pr-side-box">
        <div className="pr-side-head">FEATURED ITEM</div>
        {featured?(
         <button type="button" className="pr-featured-card" onClick={()=>setSelected(featured)}>
          <div className="pr-featured-art">{featured.image?<img src={featured.image} alt={featured.medicine} className="pub-card-photo"/>:<Pill size={40}/>}</div>
          <strong>{featured.medicine}</strong>
          <small>{featured.generic||featured.manufacturer||'Available in store'}</small>
          <span className={'wn-stock-pill '+(featured.quantity>0?'in':'out')}>{featured.quantity>0?`${featured.quantity} listed`:'Out of stock'}</span>
         </button>
        ):<p className="tiny muted">No stock added yet.</p>}
       </div>
       <div className="pr-side-dark">
        <span className="pr-side-kicker">STOCK FRESHNESS</span>
        <strong>{isFresh?'Current':'Update Due'}</strong>
        <p>Last refreshed:<br/>{dateLabel(data.stockUpdatedAt)}</p>
        {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer" className="pr-btn-light"><MessageCircle size={15}/> Ask on WhatsApp</a>}
       </div>
      </aside>
     </div>
    </main>

    <section className="pr-services-band" id="services">
     <div className="pr-wrap pr-services-inner">
      <div>
       <span className="pr-hero-eyebrow">PROVIDING TRUSTED</span>
       <h2>MEDICAL SERVICES & SUPPORT</h2>
       <div className="pr-support-lines">
        {phoneTel&&<a href={'tel:'+phoneTel}><Phone size={18}/><div><small>Customer support</small><strong>{p.phone}</strong></div></a>}
        {p.email&&<a href={'mailto:'+p.email}><Mail size={18}/><div><small>Send us a message</small><strong>{p.email}</strong></div></a>}
       </div>
      </div>
      <div className="pr-service-badges">
       <div><ShieldCheck size={22}/><span>Drug licence disclosed</span></div>
       <div><Stethoscope size={22}/><span>Pharmacist supervised</span></div>
       <div><Clock size={22}/><span>{isFresh?'Updated this week':'Confirm stock in store'}</span></div>
      </div>
     </div>
    </section>

    <section className="pr-wrap pr-trust-section" id="licence">
     <div className="public-grid">
      <section className="card">
       <h2><ShieldCheck size={20}/> Pharmacy licence</h2>
       <dl>
        <dt>Drug licence number(s)</dt><dd>{p.licenseNumber||'Not provided'}</dd>
        <dt>Licence holder</dt><dd>{p.licenseHolder||'Not provided'}</dd>
        <dt>Pharmacy category</dt><dd>{p.hospital?'Hospital pharmacy':'Retail pharmacy'}</dd>
        <dt>Licensed premises</dt><dd>{p.address||'Not provided'}</dd>
       </dl>
      </section>
      <section className="card">
       <h2><Stethoscope size={20}/> Registered pharmacist</h2>
       <div className="pharm-person">
        {p.photo&&<img src={p.photo} alt={p.pharmacist||'Registered pharmacist'}/>}
        <dl>
         <dt>Name</dt><dd>{p.pharmacist||'Not provided'}</dd>
         <dt>Registration number</dt><dd>{p.registration||'Not provided'}</dd>
         <dt>Last published</dt><dd>{dateLabel(data.publishedAt)}</dd>
        </dl>
       </div>
      </section>
     </div>
     <div className="pr-promises" id="contact">
      <div><CheckCircle2 size={22}/><span><strong>Verified disclosure</strong><small>{p.licenseNumber||'Licence on record'}</small></span></div>
      <div><MapPin size={22}/><span><strong>Visit store</strong><small>{p.address}</small></span></div>
      <div><Phone size={22}/><span><strong>Direct enquiry</strong><small>{p.phone||p.whatsapp||'Visit counter'}</small></span></div>
     </div>
    </section>

    <footer className="pr-footer">
     <div className="pr-wrap pr-footer-grid">
      <div>
       <h4>INFORMATION</h4>
       <a href="#home">Home</a>
       <a href="#stock">Medicine stock</a>
       <a href="#licence">Drug licence</a>
       <button type="button" onClick={()=>setLegal('privacy')}>Privacy policy</button>
       <button type="button" onClick={()=>setLegal('terms')}>Terms & conditions</button>
      </div>
      <div>
       <h4>SERVICES</h4>
       <a href="#services">Medical support</a>
       {p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer">Google Maps directions</a>}
       {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer">WhatsApp enquiry</a>}
      </div>
      <div>
       <h4>CONTACT INFO</h4>
       <p>{p.address}</p>
       {p.hours&&<p>Hours: {p.hours}</p>}
       {phoneTel&&<p>{p.phone}</p>}
       {p.email&&<p>{p.email}</p>}
      </div>
     </div>
     <div className="pr-wrap pr-footer-bottom">
      <span>© {new Date().getFullYear()} {p.name}. All rights reserved.</span>
      <span>Powered by <a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">Urbexon Software Solutions LLP</a></span>
     </div>
    </footer>
    {detailModal}
    {legalModal}
   </div>
  );
 }

 /* ==================== TIER 3: PREMIUM (Exact Wellnest Pharmacy editorial design) ==================== */
 return (
  <div className={'wnx-page '+p.theme} id="home">
   <a className="wn-skip" href="#stock">Skip to medicine stock</a>

   {p.announcement&&<div className="wnx-announce"><span>{p.announcement}</span></div>}

   <header className="wnx-min-header">
    <div className="wnx-wrap wnx-min-header-inner">
     <a href="#home" className="wnx-logo">
      {p.logo?<img src={p.logo} alt={p.name} className="wnx-logo-img"/>:<span className="wnx-logo-badge">+</span>}
      <div><strong>{p.name}</strong><small>{p.hospital?'Hospital Pharmacy':'Pharmacy'}</small></div>
     </a>
     <nav className={'wnx-nav '+(menuOpen?'open':'')} aria-label="Store navigation">
      <a href="#home" onClick={()=>setMenuOpen(false)}>{t.home}</a>
      <a href="#stock" onClick={()=>setMenuOpen(false)}>{t.stock}</a>
      <a href="#services" onClick={()=>setMenuOpen(false)}>{t.services}</a>
      <a href="#licence" onClick={()=>setMenuOpen(false)}>{t.licence}</a>
      <a href="#contact" onClick={()=>setMenuOpen(false)}>{t.contact}</a>
     </nav>
     <div className="wnx-header-actions">
      <button type="button" className="wnx-lang-btn" aria-label="Switch language" onClick={()=>setLang(l=>l==='en'?'hi':'en')}>{lang==='en'?'हिं':'EN'}</button>
      <button type="button" className="wnx-search-ic" aria-label="Search medicines" onClick={goSearch}><Search size={16}/></button>
      <a href="#contact" className="wnx-btn wnx-btn-dark wnx-hide-xs">{t.enquire} <ArrowRight size={14}/></a>
      <button type="button" className="wnx-menu-btn" aria-label="Toggle menu" onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?<X size={20}/>:<Menu size={20}/>}</button>
     </div>
    </div>
   </header>

   <section className="wnx-min-hero" style={{backgroundImage:`url("${bannerUrl}")`}}>
    <div className="wnx-min-scrim" aria-hidden="true"/>
    <div className="wnx-wrap wnx-min-hero-inner">
     <div className="wnx-min-copy">
      <span className="wnx-min-eyebrow">{p.hospital?'HOSPITAL PHARMACY':'LICENSED PHARMACY'} · #{p.licenseNumber||'ON RECORD'}</span>
      <h1>{p.name}</h1>
      <p className="wnx-min-tag">{t.tagline} <em>{t.closer}</em></p>
      <div className="wnx-min-ctas">
       <a href="#stock" className="wnx-btn wnx-btn-dark">{t.browse} <ArrowRight size={15}/></a>
       {phoneTel?<a href={'tel:'+phoneTel} className="wnx-btn wnx-btn-outline"><Phone size={14}/> {t.call}</a>:generalWa?<a href={generalWa} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-outline"><MessageCircle size={14}/> {t.whatsapp}</a>:null}
      </div>
     </div>
     <img src={bannerUrl} alt={p.name} className="wnx-min-mobile-img"/>
    </div>
   </section>

   <div className="wnx-ribbon">
    <div className="wnx-wrap wnx-ribbon-inner">
     <strong>A little closer. <em>A little more caring.</em></strong>
     <span>Everyday essentials and a friendly face — right here in your neighbourhood.</span>
    </div>
   </div>

   <section className="wnx-section white" id="highlights">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">A THOUGHTFUL EVERYDAY EDIT</span>
       <h2>Care for every <em>kind of day.</em></h2>
      </div>
     </div>
     <div className="wnx-cat-grid">
      <a href="#stock" onClick={()=>setFilter('all')} className="wnx-cat-card">
       <span className="wnx-cat-ic"><Pill size={20}/></span>
       <div><h3>All medicines</h3><p>{data.stock.length} {data.stock.length===1?'entry':'entries'} currently listed</p></div>
       <ArrowRight size={16}/>
      </a>
      <a href="#stock" onClick={()=>setFilter('in_stock')} className="wnx-cat-card">
       <span className="wnx-cat-ic"><CheckCircle2 size={20}/></span>
       <div><h3>In stock now</h3><p>{inStockCount} ready at the store counter</p></div>
       <ArrowRight size={16}/>
      </a>
      <a href="#licence" className="wnx-cat-card">
       <span className="wnx-cat-ic"><Stethoscope size={20}/></span>
       <div><h3>Registered pharmacist</h3><p>{p.pharmacist||'Supervised dispensing'}</p></div>
       <ArrowRight size={16}/>
      </a>
      <a href="#licence" className="wnx-cat-card">
       <span className="wnx-cat-ic"><ShieldCheck size={20}/></span>
       <div><h3>Drug licence</h3><p>#{p.licenseNumber||'Disclosed on page'}</p></div>
       <ArrowRight size={16}/>
      </a>
      <a href="#contact" className="wnx-cat-card">
       <span className="wnx-cat-ic"><Clock size={20}/></span>
       <div><h3>Store hours</h3><p>{p.hours||'Plan your visit before dropping by'}</p></div>
       <ArrowRight size={16}/>
      </a>
      <a href="#contact" className="wnx-cat-card">
       <span className="wnx-cat-ic"><MessageCircle size={20}/></span>
       <div><h3>Direct enquiry</h3><p>Check availability via call or WhatsApp</p></div>
       <ArrowRight size={16}/>
      </a>
     </div>
    </div>
   </section>

   <section className="wnx-section cream" id="stock">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">{t.invEyebrow}</span>
       <h2>{t.invTitle} <em>{t.invEm}</em></h2>
      </div>
      <span className="wnx-status-pill"><i className={isFresh?'ok':'warn'}/>{isFresh?'UPDATED WITHIN 7 DAYS':'CONFIRM IN STORE'}</span>
     </div>

     {!isFresh&&<div className="wn-warn-banner"><Clock size={16}/> Stock list was last updated on {dateLabel(data.stockUpdatedAt)}. Confirm availability at the store counter.</div>}

     {categories.length>1&&(
      <div className="wnx-cat-pills" role="tablist" aria-label="Medicine categories">
       <button type="button" className={category==='All'?'active':''} onClick={()=>setCategory('All')}>{t.all}</button>
       {categories.map(c=><button key={c} type="button" className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}
      </div>
     )}

     <div className="wnx-catalog-bar">
      <div className="wnx-pills" role="tablist">
       <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>{t.all}</button>
       <button type="button" className={filter==='in_stock'?'active':''} onClick={()=>setFilter('in_stock')}>{t.inStock} ({inStockCount})</button>
       <button type="button" className={filter==='out_of_stock'?'active':''} onClick={()=>setFilter('out_of_stock')}>{t.outStock} ({outStockCount})</button>
      </div>
      <div className="wnx-tools">
       <div className="wnx-search-box">
        <Search size={16}/>
        <input ref={searchRef} value={q} onChange={e=>setQ(e.target.value)} placeholder="Search medicines" aria-label="Search medicines"/>
        {q&&<button type="button" aria-label="Clear search" onClick={()=>setQ('')}><X size={14}/></button>}
       </div>
       <div className="wnx-toggle">
        <button type="button" className={view==='grid'?'active':''} aria-label="Card view" onClick={()=>setView('grid')}><LayoutGrid size={15}/></button>
        <button type="button" className={view==='table'?'active':''} aria-label="Table view" onClick={()=>setView('table')}><List size={15}/></button>
       </div>
      </div>
     </div>

     <p className="wnx-count" aria-live="polite">{stockList.length} {stockList.length===1?'item':'items'} to explore</p>

     {stockList.length===0?(
      <div className="wn-empty"><Pill size={30}/><h3>No matching medicines</h3><p>Try clearing your search or contact our pharmacy counter.</p></div>
     ):view==='grid'?(
      <div className="wnx-grid">
       {stockList.map(r=>{
        const added=enquiryIds.includes(r.id);
        return (
        <div className="wnx-card" key={r.id}>
         <button type="button" className="wnx-card-click" onClick={()=>setSelected(r)}>
          <div className="wnx-card-img">
           {r.image?<img src={r.image} alt={r.medicine}/>:<Pill size={30}/>}
           <span className={'wnx-tag '+(r.quantity>0?'in':'out')}>{r.quantity>0?`${t.inStock} · ${r.quantity}`:t.outStock}</span>
          </div>
          <div className="wnx-card-body">
           <h3>{r.medicine}</h3>
           <p>{r.generic||r.manufacturer||'Pharmacy item'}</p>
          </div>
         </button>
         <div className="wnx-card-foot wnx-card-foot-pad">
          <span>{p.hospital&&r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:r.quantity>0?'Available':'Ask counter'}</span>
          <button type="button" className={'wnx-add-btn '+(added?'added':'')} onClick={()=>toggleEnquiry(r.id)}>{added?t.addedList:t.addList}</button>
         </div>
        </div>
       );})}
      </div>
     ):(
      <div className="wn-table-card">
       <div className="table-wrap">
        <table>
         <thead><tr><th>Photo</th><th>Medicine</th><th>Manufacturer</th><th>Generic name</th><th>Stock</th>{p.hospital&&<><th>Purchase ₹</th><th>Sale ₹</th></>}<th>Action</th></tr></thead>
         <tbody>
          {stockList.map(r=>(
           <tr key={r.id}>
            <td>{r.image?<img src={r.image} alt={r.medicine} className="pub-table-thumb"/>:<div className="pub-table-thumb placeholder"><Pill size={15}/></div>}</td>
            <td><strong>{r.medicine}</strong></td>
            <td>{r.manufacturer||'—'}</td>
            <td>{r.generic||'—'}</td>
            <td><span className={'wn-stock-pill '+(r.quantity>0?'in':'out')}>{r.quantity}</span></td>
            {p.hospital&&<><td>{r.purchasePrice!==null?`₹${r.purchasePrice.toFixed(2)}`:'—'}</td><td>{r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:'—'}</td></>}
            <td><button type="button" className="text-link" onClick={()=>setSelected(r)}>Details</button></td>
           </tr>
          ))}
         </tbody>
        </table>
       </div>
      </div>
     )}
     <p className="wnx-note">Information is supplied directly by {p.name}. This website does not sell or dispense medicines online.</p>
    </div>
   </section>

   <section className="wnx-services" id="services">
    <div className="wnx-wrap wnx-services-grid">
     <div className="wnx-services-copy">
      <span className="wnx-eyebrow light">HERE WHEN YOU NEED US</span>
      <h2>Good care goes beyond <em>the counter.</em></h2>
      <p>Clear licence records, pharmacist supervision, and direct store contact — all in one calm place.</p>
      <a href="#contact" className="wnx-btn wnx-btn-cream">Talk to our team <ArrowRight size={15}/></a>
     </div>
     <div className="wnx-srv-list">
      {([
       ['01','Medicine availability','Check listed medicines anytime before visiting the store.'],
       ['02','Everyday product enquiries','Quick help from the pharmacy counter via phone or WhatsApp.'],
       ['03','Registered pharmacist care',`Dispensing supervised by ${p.pharmacist||'our registered pharmacist'}.`],
       ['04','Plan your store visit','Address, timings, and licence details before dropping by.']
      ] as const).map(([num,title,desc])=>(
       <div className="wnx-srv-row" key={num}>
        <span className="wnx-srv-num">{num}</span>
        <div><h3>{title}</h3><p>{desc}</p></div>
        <a href={num==='01'?'#stock':'#contact'} aria-label={title}><ArrowRight size={17}/></a>
       </div>
      ))}
     </div>
    </div>
   </section>

   <section className="wnx-section white" id="licence">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">TRUST & DISCLOSURE</span>
       <h2>Care that feels <em>like it belongs.</em></h2>
      </div>
     </div>
     {p.about&&<p className="wnx-about-story">{p.about}</p>}
     <div className="wnx-trust-grid">
      <article className="wnx-trust-pro">
       <header className="wnx-trust-pro-head">
        <div className="wnx-trust-pro-title">
         <span className="wnx-trust-ic"><ShieldCheck size={19}/></span>
         <div><h3>Pharmacy licence</h3><small>Statutory store disclosure</small></div>
        </div>
        <span className="wnx-verified-chip"><CheckCircle2 size={12}/> Disclosed</span>
       </header>
       <dl className="wnx-trust-tiles">
        <div><dt>Drug licence number(s)</dt><dd className="mono">{p.licenseNumber||'Not provided'}</dd></div>
        <div><dt>Licence holder</dt><dd>{p.licenseHolder||'Not provided'}</dd></div>
        <div><dt>Pharmacy category</dt><dd>{p.hospital?'Hospital pharmacy':'Retail pharmacy'}</dd></div>
        <div><dt>Last published</dt><dd>{dateLabel(data.publishedAt)}</dd></div>
        <div className="full"><dt>Licensed premises</dt><dd>{p.address||'Not provided'}</dd></div>
       </dl>
       <div className="wnx-trust-pro-foot">
        <span>Self-disclosed by {p.name}</span>
        {p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer">Directions <ExternalLink size={13}/></a>}
       </div>
      </article>
      <article className="wnx-trust-pro">
       <header className="wnx-trust-pro-head">
        <div className="wnx-trust-pro-title">
         <span className="wnx-trust-ic"><Stethoscope size={19}/></span>
         <div><h3>Registered pharmacist</h3><small>Supervising pharmacy professional</small></div>
        </div>
        <span className="wnx-verified-chip"><CheckCircle2 size={12}/> On record</span>
       </header>
       <div className="wnx-pharm-pro">
        {p.photo?<img src={p.photo} alt={p.pharmacist||'Registered pharmacist'} className="wnx-pharm-portrait"/>:<div className="wnx-pharm-portrait mono">{(p.pharmacist||p.name||'P').slice(0,1).toUpperCase()}</div>}
        <dl className="wnx-pharm-dl">
         <div><dt>Pharmacist name</dt><dd>{p.pharmacist||'Not provided'}</dd></div>
         <div><dt>Registration number</dt><dd className="mono">{p.registration||'Not provided'}</dd></div>
         <div><dt>Store role</dt><dd>Registered Pharmacist</dd></div>
        </dl>
       </div>
       <div className="wnx-trust-pro-foot">
        <span>Dispensing supervised in store</span>
        <a href="#contact">Enquire <ArrowRight size={13}/></a>
       </div>
      </article>
     </div>
    </div>
   </section>

   <div className="wnx-ribbon">
    <div className="wnx-wrap wnx-ribbon-inner">
     <strong>A familiar face. <em>A little closer.</em></strong>
     {p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-dark">Find your way here <ExternalLink size={14}/></a>}
    </div>
   </div>

   <section className="wnx-section white" id="contact">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">VISIT OR ENQUIRE</span>
       <h2>We’re just around <em>the corner.</em></h2>
      </div>
     </div>
     <div className="wnx-contact-grid">
      <div className="wnx-contact-list">
       <div className="wnx-contact-item"><MapPin size={18}/><div><strong>Come find us</strong><p>{p.address||'Address not provided'}</p>{p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer">Get directions <ArrowRight size={13}/></a>}</div></div>
       {p.hours&&<div className="wnx-contact-item"><Clock size={18}/><div><strong>When we’re here</strong><p>{p.hours}</p></div></div>}
       {phoneTel&&<div className="wnx-contact-item"><Phone size={18}/><div><strong>Give us a ring</strong><p>{p.phone}</p><a href={'tel:'+phoneTel}>Call the pharmacy <ArrowRight size={13}/></a></div></div>}
       {p.email&&<div className="wnx-contact-item"><Mail size={18}/><div><strong>Send us a note</strong><p>{p.email}</p><a href={'mailto:'+p.email}>Email the pharmacy <ArrowRight size={13}/></a></div></div>}
       {generalWa&&<div className="wnx-contact-item"><MessageCircle size={18}/><div><strong>Chat with our team</strong><p>Quick medicine availability checks on WhatsApp.</p><a href={generalWa} target="_blank" rel="noopener noreferrer">Message us on WhatsApp <ArrowRight size={13}/></a></div></div>}
      </div>
      <div className="wnx-enquiry-card">
       <h3>How can we help?</h3>
       <p>Enter a medicine name to start a direct enquiry with {p.name}. Please do not share sensitive prescription or health records here.</p>
       <label className="field"><span>Medicine name (optional)</span><input value={enquiryMed} onChange={e=>setEnquiryMed(e.target.value)} maxLength={120} placeholder="e.g. Paracetamol 650 mg"/></label>
       <div className="wnx-enq-grid">
        {customWa&&<a href={customWa} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-dark"><MessageCircle size={15}/> Ask on WhatsApp</a>}
        {phoneTel&&<a href={'tel:'+phoneTel} className="wnx-btn wnx-btn-outline"><Phone size={15}/> Call pharmacy</a>}
       </div>
       <button type="button" className="wnx-copy-link" onClick={copyStoreLink}>{linkCopied?'Store link copied!':'Copy store link to share'}</button>
      </div>
     </div>
     {p.address&&<div className="wnx-map-wide"><iframe title={p.name+' map'} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={'https://maps.google.com/maps?q='+encodeURIComponent(p.address)+'&output=embed'}/></div>}
    </div>
   </section>

   <footer className="wnx-footer">
    <div className="wnx-wrap wnx-footer-grid">
     <div>
      <div className="wnx-logo light">
       {p.logo?<img src={p.logo} alt={p.name} className="wnx-logo-img"/>:<span className="wnx-logo-badge light">+</span>}
       <div><strong>{p.name}</strong><small>{p.hospital?'HOSPITAL PHARMACY':'PHARMACY & WELLNESS'}</small></div>
      </div>
      <p className="wnx-footer-tag">Everyday health, <em>closer to home.</em><br/>A little more care, right around the corner.</p>
     </div>
     <div>
      <span className="wnx-footer-head">EXPLORE</span>
      <a href="#home">Home</a>
      <a href="#stock">Medicine stock</a>
      <a href="#services">Services</a>
      <a href="#licence">Drug licence</a>
      <a href="#contact">Contact</a>
     </div>
     <div>
      <span className="wnx-footer-head">LEGAL</span>
      <a href="#licence">Licence #{p.licenseNumber||'On record'}</a>
      <button type="button" onClick={()=>setLegal('privacy')}>Privacy policy</button>
      <button type="button" onClick={()=>setLegal('terms')}>Terms & conditions</button>
      <a href="#home" className="wnx-back-top"><ArrowUp size={13}/> Back to top</a>
     </div>
    </div>
    <div className="wnx-wrap wnx-footer-bottom">
     <span>© {new Date().getFullYear()} {p.name}. All rights reserved.</span>
     <span>{p.address||''}</span>
    </div>
   </footer>

   {enquiryItems.length>0&&(
    <button type="button" className="wnx-list-fab" onClick={()=>setListOpen(true)}>
     <MessageCircle size={17}/> {t.listBtn} ({enquiryItems.length})
    </button>
   )}

   {listOpen&&(
    <div className="wn-modal-backdrop" role="dialog" aria-modal="true" aria-label="Enquiry list" onClick={()=>setListOpen(false)}>
     <div className="wn-modal single" onClick={e=>e.stopPropagation()}>
      <button type="button" className="wn-modal-close" aria-label="Close enquiry list" onClick={()=>setListOpen(false)}><X size={19}/></button>
      <div className="wn-modal-body">
       <span className="wn-eyebrow">{p.name.toUpperCase()}</span>
       <h2>{t.listBtn} ({enquiryItems.length})</h2>
       <ul className="wnx-enq-list">
        {enquiryItems.map(item=>(
         <li key={item.id}>
          <div><strong>{item.medicine}</strong>{item.generic&&<small>{item.generic}</small>}</div>
          <button type="button" className="icon-btn" aria-label="Remove item" onClick={()=>toggleEnquiry(item.id)}><X size={16}/></button>
         </li>
        ))}
       </ul>
       <div className="wnx-enq-grid">
        {listWa&&<a href={listWa} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-dark"><MessageCircle size={15}/> {t.sendWa}</a>}
        <button type="button" className="wnx-btn wnx-btn-outline" onClick={()=>{setEnquiryIds([]);setListOpen(false)}}>{t.clear}</button>
       </div>
      </div>
     </div>
    </div>
   )}

   {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer" className="wnx-wa-fab" aria-label="Chat on WhatsApp"><MessageCircle size={24}/></a>}

   {detailModal}
   {legalModal}
  </div>
 );
}

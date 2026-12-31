import Loader from './Loader';
import Logo from './Logo';
import {useEffect,useRef,useState} from 'react';
import {MapPin,Clock,Search,ArrowRight,Phone,ShieldCheck,Bell,Stethoscope,MessageCircle,Mail,X,Menu,Pill,LayoutGrid,List,ExternalLink,CheckCircle2} from 'lucide-react';
import {api} from './api';
import {CategoryTiles,StoreFooter,StoreMenu} from './StorefrontParts';
import {AlertDialog,StoreNotices,track,useVisitTracking,type Offer} from './StoreExtras';
import {DoctorsDirectory,StoreActionStrip} from './StoreExtrasBar';
import type {Timing} from './openStatus';
import {dateLabel,fresh,type Profile,type Stock,type WebsiteTemplate} from './types';

type PublicData={profile:Omit<Profile,'photoConsent'>;stock:Stock[];stockUpdatedAt:string;publishedAt:string;features?:{report?:boolean;alerts?:boolean;qr?:boolean};offers?:Offer[];timing?:Timing|null};
type FilterMode='all'|'in_stock'|'out_of_stock';

const cleanPhone=(value:string)=>value.replace(/[^+0-9]/g,'');
const waHref=(raw:string,message:string)=>{
 const digits=raw.replace(/[^0-9]/g,'');
 const normalized=digits.length===10?'91'+digits:digits;
 return normalized?'https://wa.me/'+normalized+'?text='+encodeURIComponent(message):'';
};
const mapsHref=(address:string)=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address);
const detectCategory=(r:Stock):string=>{
 if(r.category&&r.category.trim())return r.category.trim();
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

const DEMO_STORE:PublicData={
 profile:{
  name:'Ozas Medical Store',
  slug:'ozas-medical-store',
  address:'Shop 14, Station Road, Civil Lines, Prayagraj, Uttar Pradesh 211001',
  phone:'+91 98765 43210',
  whatsapp:'919876543210',
  email:'care@ozasmedical.example',
  hours:'Mon–Sun · 8:00 AM – 10:30 PM',
  announcement:'Genuine licensed medicines · Verified pharmacist guidance at our counter.',
  googleReviewUrl:'https://g.page/r/example-pharmacy/review',
  doctors:[
   {name:'Dr. Ankit Sharma',speciality:'General Physician (MBBS, MD)',timing:'Mon–Sat · 9:00 AM – 1:00 PM'},
   {name:'Dr. Meera Nair',speciality:'Child Specialist (MD Pediatrics)',timing:'Mon–Sat · 5:00 PM – 8:00 PM'},
   {name:'Dr. R. P. Gupta',speciality:'Diabetologist & Internal Medicine',timing:'Tue, Thu, Sat · 10:00 AM – 2:00 PM'},
  ],
  licenseNumber:'UP/ALD/20B/2024/004812',
  licenseHolder:'Ozas Healthcare & Pharmacy',
  pharmacist:'R. K. Verma, B.Pharm',
  registration:'UPPC-48291',
  photo:'',
  logo:'',
  bannerImage:'/default-hero-banner.jpg',
  hospital:false,
  theme:'sage',
  template:'premium',
  about:'A trusted neighbourhood licensed pharmacy offering genuine medicines, pharmacist guidance, cold-chain care, and everyday healthcare essentials.'
 },
 stock:[
  {id:'d1',medicine:'Paracetamol 650 mg Tablet',category:'Tablets',manufacturer:'Urbex Labs',generic:'Paracetamol 650 mg',batch:'PX2408',expiry:'2028-06',mrp:34,quantity:48,purchasePrice:null,salePrice:null,image:''},
  {id:'d2',medicine:'Cetirizine 10 mg Tablet',category:'Tablets',manufacturer:'CoreHealth Pharma',generic:'Cetirizine Hydrochloride',batch:'CT2411',expiry:'2027-11',mrp:22,quantity:35,purchasePrice:null,salePrice:null,image:''},
  {id:'d3',medicine:'Pantoprazole 40 mg Capsule',category:'Capsules',manufacturer:'DigestWell Labs',generic:'Pantoprazole Sodium',batch:'PT2501',expiry:'2028-02',mrp:118,quantity:26,purchasePrice:null,salePrice:null,image:''},
  {id:'d4',medicine:'Amoxicillin + Clavulanate 625',category:'Tablets',manufacturer:'MedAxis Pharma',generic:'Amoxycillin & Potassium Clavulanate',batch:'AM2412',expiry:'2027-08',mrp:204,quantity:19,purchasePrice:null,salePrice:null,image:''},
  {id:'d5',medicine:'ORS Electrolyte Sachet',category:'ORS & Care',manufacturer:'HydraCare India',generic:'Oral Rehydration Salts (WHO)',batch:'OR2502',expiry:'2028-09',mrp:24,quantity:72,purchasePrice:null,salePrice:null,image:''},
  {id:'d6',medicine:'Cough Relief Syrup 100 ml',category:'Syrups & Gels',manufacturer:'PureCare Remedies',generic:'Dextromethorphan + CPM',batch:'CR2410',expiry:'2027-10',mrp:112,quantity:14,purchasePrice:null,salePrice:null,image:''},
  {id:'d7',medicine:'Antacid Mint Suspension 200 ml',category:'Syrups & Gels',manufacturer:'PureCare Remedies',generic:'Aluminium & Magnesium Hydroxide',batch:'AN2503',expiry:'2028-04',mrp:138,quantity:18,purchasePrice:null,salePrice:null,image:''},
  {id:'d8',medicine:'Calcium + Vitamin D3 Tablet',category:'Vitamins',manufacturer:'WellLife Nutrition',generic:'Calcium Carbonate 500 mg + Vit D3',batch:'CV2409',expiry:'2028-01',mrp:165,quantity:30,purchasePrice:null,salePrice:null,image:''},
  {id:'d9',medicine:'Multivitamin + Zinc Capsule',category:'Vitamins',manufacturer:'WellLife Nutrition',generic:'Essential Vitamins & Minerals',batch:'MV2501',expiry:'2028-07',mrp:195,quantity:24,purchasePrice:null,salePrice:null,image:''},
  {id:'d10',medicine:'Glucose Test Strips (50s)',category:'Diabetes Care',manufacturer:'GlucoTrack Devices',generic:'Blood Glucose Monitoring Strips',batch:'GT2502',expiry:'2027-12',mrp:840,quantity:9,purchasePrice:null,salePrice:null,image:''},
  {id:'d11',medicine:'Antiseptic Liquid 100 ml',category:'First Aid',manufacturer:'SafeAid Healthcare',generic:'Chloroxylenol Solution',batch:'SA2407',expiry:'2029-01',mrp:78,quantity:0,purchasePrice:null,salePrice:null,image:''},
  {id:'d12',medicine:'Digital Thermometer',category:'First Aid',manufacturer:'GlucoTrack Devices',generic:'Fever Monitoring Device',batch:'DT2501',expiry:'2030-01',mrp:249,quantity:0,purchasePrice:null,salePrice:null,image:''},
 ],
 stockUpdatedAt:new Date().toISOString(),
 publishedAt:new Date().toISOString(),
 features:{report:false,alerts:true,qr:true},
 offers:[
  {title:'Free BP & sugar check',detail:'Every Sunday, 10 AM – 1 PM'},
  {title:'Fast WhatsApp enquiry',detail:'Confirm availability before visiting'},
  {title:'Genuine licensed stock',detail:'Direct pharmacy counter guidance'},
 ],
 timing:{openTime:'08:00',closeTime:'22:30',closedDays:[],closedUntil:'',closedNote:''}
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
 const [alertFor,setAlertFor]=useState<Stock|null>(null);
 useVisitTracking(slug,!!data?.features?.report);
 useEffect(()=>{if(selected&&data?.features?.report)track(slug,'medicine',selected.id)},[selected?.id]);
 const copyStoreLink=()=>{navigator.clipboard?.writeText(window.location.href).then(()=>{setLinkCopied(true);setTimeout(()=>setLinkCopied(false),2000)}).catch(()=>{})};
 const toggleEnquiry=(id:string)=>setEnquiryIds(a=>a.includes(id)?a.filter(x=>x!==id):[...a,id]);

 useEffect(()=>{
  const pParam=new URLSearchParams(window.location.search).get('preview');
  const isPreview=pParam==='starter'||pParam==='pro'||pParam==='premium';
  if(slug==='demo'&&isPreview){
   setErr('');
   setData({...DEMO_STORE,profile:{...DEMO_STORE.profile,template:pParam}});
   document.title=`${DEMO_STORE.profile.name} | ${pParam.toUpperCase()} Demo`;
   return;
  }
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
   .catch(e=>{
    if(isPreview){
     setData({...DEMO_STORE,profile:{...DEMO_STORE.profile,template:pParam}});
    }else setErr(e instanceof Error?e.message:'Website unavailable.');
   });
 },[slug]);

 if(err)return (
  <div className="public-error">
   <Logo/>
   <h1>Website unavailable</h1>
   <p>{err}</p>
   <small>Website service by <a href="https://pharmacy.urbexon.in">Urbexon Pharmacy</a>, managed by Urbexon Software Solutions LLP.</small>
  </div>
 );
 if(!data)return <Loader full label="Loading pharmacy…"/>;

 const pRaw=data.profile;
 const sp=new URLSearchParams(window.location.search);
 const previewParam=sp.get('preview');
 const themeParam=sp.get('theme');
 const previewTemplate:WebsiteTemplate|null=previewParam==='starter'||previewParam==='pro'||previewParam==='premium'?previewParam:null;
 const previewTheme:'sage'|'ink'|'blue'|null=themeParam==='sage'||themeParam==='ink'||themeParam==='blue'?themeParam:null;
 const p=previewTheme?{...pRaw,theme:previewTheme}:pRaw;
 const template:WebsiteTemplate=previewTemplate??(p.template==='starter'||p.template==='pro'||p.template==='premium'?p.template:'premium');
 const bannerUrl=p.bannerImage||'/default-hero-banner.jpg';
 const isFresh=fresh(data.stockUpdatedAt);
 const phoneTel=p.phone?cleanPhone(p.phone):'';
 const waBase=p.whatsapp||p.phone;
 const generalWa=waBase?waHref(waBase,`Hello ${p.name}, I would like to check medicine availability.`):'';
 const customWa=waBase?waHref(waBase,enquiryMed.trim()?`Hello ${p.name}, is "${enquiryMed.trim()}" currently available in store?`:`Hello ${p.name}, I would like to check medicine availability.`):'';
 const t=i18n[lang];
 const tr=(en:string,hi:string)=>lang==='hi'?hi:en;
 const counts=new Map<string,number>();
 for(const r of data.stock){const c=detectCategory(r);counts.set(c,(counts.get(c)||0)+1)}
 const categories=Array.from(counts,([name,count])=>({name,count})).sort((a,b)=>b.count-a.count);
 const mapsUrl=p.address?mapsHref(p.address):'';
 const navLinks=[{id:'home',label:t.home},{id:'stock',label:t.stock},{id:'services',label:t.services},{id:'licence',label:t.licence},{id:'contact',label:t.contact}];
 const simpleLinks=[{id:'home',label:'Home'},{id:'stock',label:'Medicines'},{id:'licence',label:'Licence'},{id:'contact',label:'Contact'}];
 const proLinks=[...simpleLinks.slice(0,2),{id:'services',label:'Services'},...simpleLinks.slice(2)];
 const clearAll=()=>{setQ('');setFilter('all');setCategory('All')};
 const menuBtn=<button type="button" className="sf-icon-btn sf-menu-open" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={()=>setMenuOpen(true)}><Menu size={20}/></button>;
 const noMatch=<div className="wn-empty"><Pill size={30}/><h3>{lang==='hi'?'कोई दवा नहीं मिली':'No matching medicines'}</h3><p>{lang==='hi'?'खोज हटाएँ या स्टोर से पूछें।':'Clear the filters or ask the pharmacy counter.'}</p>{data.stock.length>0&&<button type="button" className="sf-btn line" onClick={clearAll}>{lang==='hi'?'सभी दवाएँ देखें':'Show all medicines'}</button>}</div>;
 const stockList=data.stock.filter(r=>{
  const matchQ=!q.trim()||(r.medicine+' '+r.generic+' '+r.manufacturer).toLowerCase().includes(q.trim().toLowerCase());
  const matchFilter=filter==='all'||(filter==='in_stock'?r.quantity>0:r.quantity===0);
  const matchCat=category==='All'||detectCategory(r)===category;
  return matchQ&&matchFilter&&matchCat;
 });
 const simpleCards=(
  <div className="pr-grid">
   {stockList.map(r=>(
    <button type="button" className="pr-card" key={r.id} onClick={()=>setSelected(r)}>
     <div className="pr-card-img">
      <span className={'pr-ribbon-tag '+(r.quantity>0?'in':'out')}>{r.quantity>0?'IN STOCK':'OUT'}</span>
      {r.image?<img src={r.image} alt="" loading="lazy" className="pub-card-photo"/>:<Pill size={32}/>}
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
 );
 const enquiryItems=data.stock.filter(r=>enquiryIds.includes(r.id));
 const listWa=waBase&&enquiryItems.length?waHref(waBase,`Hello ${p.name}, please confirm availability for:\n`+enquiryItems.map((r,i)=>`${i+1}. ${r.medicine}${r.generic?` (${r.generic})`:''}`).join('\n')):'';
 const inStockCount=data.stock.filter(r=>r.quantity>0).length;
 const outStockCount=data.stock.length-inStockCount;
 const featured=data.stock.find(r=>r.quantity>0)||data.stock[0]||null;
 const goSearch=()=>{setMenuOpen(false);document.getElementById('stock')?.scrollIntoView({behavior:'smooth'});setTimeout(()=>searchRef.current?.focus(),350)};

 const alerts=!!data.features?.alerts,offers=data.offers??[];
 const askLabel=lang==='hi'?'आने पर बताएँ':'Notify me';
 const askAbout=(item:Stock)=>{setSelected(null);setAlertFor(item)};
 const alertModal=alertFor&&<AlertDialog slug={slug} store={p.name} medicine={alertFor} lang={lang} onClose={()=>setAlertFor(null)}/>;
 const detailModal=selected&&(
  <div className="wn-modal-backdrop" role="dialog" aria-modal="true" aria-label="Medicine details" onClick={()=>setSelected(null)}>
   <div className="wn-modal" onClick={e=>e.stopPropagation()}>
    <button type="button" className="wn-modal-close" aria-label="Close medicine details" onClick={()=>setSelected(null)}><X size={19}/></button>
    <div className="wn-modal-art">
     {selected.image?<img src={selected.image} alt={selected.medicine} className="wn-modal-photo"/>:<div className="wn-modal-pill-icon"><Pill size={38}/></div>}
     <span className={'wn-stock-pill '+(selected.quantity>0?'in':'out')}>{selected.quantity>0?`${tr('In stock','उपलब्ध')} · ${selected.quantity}`:t.outStock}</span>
    </div>
    <div className="wn-modal-body">
     <span className="wn-eyebrow">{selected.manufacturer||'PHARMACY INVENTORY'}</span>
     <h2>{selected.medicine}</h2>
     <dl className="wn-modal-dl">
      <div><dt>{tr('Generic name','जेनेरिक नाम')}</dt><dd>{selected.generic||tr('Not specified','दर्ज नहीं')}</dd></div>
      <div><dt>{tr('Quantity listed','उपलब्ध मात्रा')}</dt><dd>{selected.quantity}</dd></div>
      {p.hospital&&<><div><dt>{tr('Purchase price','खरीद मूल्य')}</dt><dd>{selected.purchasePrice!==null?`₹${selected.purchasePrice.toFixed(2)}`:'—'}</dd></div><div><dt>{tr('Sale price','बिक्री मूल्य')}</dt><dd>{selected.salePrice!==null?`₹${selected.salePrice.toFixed(2)}`:'—'}</dd></div></>}
     </dl>
     <p className="tiny muted">{tr('Last stock update','पिछला अपडेट')}: {dateLabel(data.stockUpdatedAt)}. {tr('Confirm availability and pricing at the store counter.','उपलब्धता और कीमत स्टोर पर ज़रूर पूछें।')}</p>
     <div className="wn-enquiry-actions">
      {alerts&&selected.quantity===0&&<button type="button" className="wn-btn solid" onClick={()=>askAbout(selected)}><Bell size={16}/> {askLabel}</button>}
      {waBase&&<a href={waHref(waBase,`Hello ${p.name}, is "${selected.medicine}" currently available?`)} target="_blank" rel="noopener noreferrer" className="wn-btn solid"><MessageCircle size={16}/> {tr('Ask on WhatsApp','WhatsApp पर पूछें')}</a>}
      {phoneTel&&<a href={'tel:'+phoneTel} className="wn-btn outline-dark"><Phone size={16}/> {t.call}</a>}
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
      <p>This website displays pharmacy licence, registered pharmacist, and medicine stock information supplied by {p.name}. No online orders, payments, or prescriptions are processed or stored here. Any WhatsApp, phone, or email enquiry opens directly with the pharmacy outside this website.{data.features?.report&&' Visits and button taps are counted without recording who you are.'}{alerts&&' If you ask to be told about an out-of-stock medicine, your name, mobile number and that medicine are stored for up to 90 days and shown to this pharmacy and the website provider only.'}</p>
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
       <nav className="st-nav" aria-label="Store navigation">{simpleLinks.map(l=><a key={l.id} href={'#'+l.id}>{l.label}</a>)}</nav>
       {phoneTel&&<a className="st-call" href={'tel:'+phoneTel} aria-label={'Call '+p.phone}><Phone size={16}/><span>{p.phone}</span></a>}
       {menuBtn}
      </div>
     </div>
    </header>

    <StoreNotices timing={data.timing} offers={offers}/>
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
       <input ref={searchRef} placeholder="Search medicines…" aria-label="Search medicines" value={q} onChange={e=>setQ(e.target.value)}/>
       {q&&<button type="button" className="icon-btn" aria-label="Clear search" onClick={()=>setQ('')}><X size={15}/></button>}
      </div>
      <CategoryTiles items={categories} total={data.stock.length} value={category} onChange={setCategory}/>
      {stockList.length>0&&<div className="st-cards">{simpleCards}</div>}
      {stockList.length>0&&<div className="table-wrap st-table">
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
      </div>}
      {stockList.length===0&&noMatch}
      <p className="tiny muted">Information is supplied by {p.name}. This website does not sell or dispense medicines online.</p>
     </section>
    </main>

    <DoctorsDirectory doctors={p.doctors}/>
    <StoreActionStrip p={p}/>
    <StoreFooter qr={true} id="contact" p={p} links={simpleLinks} phoneTel={phoneTel} wa={generalWa} maps={mapsUrl} onLegal={setLegal} credit="Website by Urbexon"/>
    <StoreMenu open={menuOpen} onClose={()=>setMenuOpen(false)} links={simpleLinks} p={p} phoneTel={phoneTel} wa={generalWa}/>
    {detailModal}
    {legalModal}{alertModal}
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
      <nav className="pr-nav" aria-label="Store navigation">{proLinks.map(l=><a key={l.id} href={'#'+l.id}>{l.label}</a>)}</nav>
      {menuBtn}
     </div>
    </header>

    <StoreNotices timing={data.timing} offers={offers}/>
    <section className="pr-hero" style={{backgroundImage:`url("${bannerUrl}")`}}>
     <div className="pr-hero-bg" aria-hidden="true"/>
     <div className="pr-wrap pr-hero-inner">
      <div className="pr-hero-copy">
       <span className="pr-hero-eyebrow">{p.hospital?'Licensed hospital pharmacy':'Licensed retail pharmacy'}</span>
       <h1>{p.name}</h1>
       <p>Helping you live a healthy life, every day.</p>
       <div className="pr-hero-actions">
        <a href="#stock" className="pr-btn-solid">Browse medicines <ArrowRight size={15}/></a>
        {generalWa&&<a href={generalWa} target="_blank" rel="noopener noreferrer" className="pr-btn-outline"><MessageCircle size={15}/> WhatsApp enquiry</a>}
       </div>
      </div>
      <img src={bannerUrl} alt={p.name} className="hero-mobile-banner"/>
     </div>
    </section>

    <div className="pr-search-strip">
     <div className="pr-wrap pr-header-bar">
      <div className="pr-search">
       <input ref={searchRef} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')document.getElementById('stock')?.scrollIntoView({behavior:'smooth'})}} placeholder="Search medicines…" aria-label="Search medicines"/>
       {q&&<button type="button" aria-label="Clear search" onClick={()=>setQ('')}><X size={15}/></button>}
       <button type="button" className="pr-search-btn" aria-label="Go to search results" onClick={()=>document.getElementById('stock')?.scrollIntoView({behavior:'smooth'})}><Search size={17}/></button>
      </div>
      <a href="#stock" className="pr-count-badge">
       <Pill size={16}/>
       <span><strong>{inStockCount}</strong> IN STOCK · {data.stock.length} ITEMS</span>
      </a>
     </div>
    </div>

    <main className="pr-wrap pr-main" id="stock">
     {!isFresh&&<div className="wn-warn-banner"><Clock size={16}/> Stock list was last updated on {dateLabel(data.stockUpdatedAt)}. Confirm availability at the store counter.</div>}
     <CategoryTiles items={categories} total={data.stock.length} value={category} onChange={setCategory}/>
     <div className="pr-catalog-layout">
      <section className="pr-catalog-col">
       <div className="pr-tabs-bar">
        <div className="pr-tabs" role="tablist">
         <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>ALL ({data.stock.length})</button>
         <button type="button" className={filter==='in_stock'?'active':''} onClick={()=>setFilter('in_stock')}>IN STOCK ({inStockCount})</button>
         <button type="button" className={filter==='out_of_stock'?'active':''} onClick={()=>setFilter('out_of_stock')}>OUT ({outStockCount})</button>
        </div>
        <div className="wn-view-toggle">
         <button type="button" className={view==='grid'?'active':''} aria-label="Card view" onClick={()=>setView('grid')}><LayoutGrid size={15}/></button>
         <button type="button" className={view==='table'?'active':''} aria-label="Table view" onClick={()=>setView('table')}><List size={15}/></button>
        </div>
       </div>
       {stockList.length===0?noMatch:view==='grid'?simpleCards:(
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
       <div className="pr-side-box pr-featured">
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
       <span className="pr-hero-eyebrow">Here to help</span>
       <h2>Medical services & support</h2>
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

    <DoctorsDirectory doctors={p.doctors}/>
    <StoreActionStrip p={p}/>
    <StoreFooter qr={true} p={p} links={proLinks} phoneTel={phoneTel} wa={generalWa} maps={mapsUrl} onLegal={setLegal} credit={<>Powered by <a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">Urbexon Software Solutions LLP</a></>}/>
    <StoreMenu open={menuOpen} onClose={()=>setMenuOpen(false)} links={proLinks} p={p} phoneTel={phoneTel} wa={generalWa}/>
    {detailModal}
    {legalModal}{alertModal}
   </div>
  );
 }

 /* ==================== TIER 3: PREMIUM (Exact Wellnest Pharmacy editorial design) ==================== */
 return (
  <div className={'wnx-page '+p.theme} id="home" lang={lang}>
   <a className="wn-skip" href="#stock">Skip to medicine stock</a>

   {p.announcement&&<div className="wnx-announce"><span>{p.announcement}</span></div>}

   <header className="wnx-min-header">
    <div className="wnx-wrap wnx-min-header-inner">
     <a href="#home" className="wnx-logo">
      {p.logo?<img src={p.logo} alt={p.name} className="wnx-logo-img"/>:<span className="wnx-logo-badge">+</span>}
      <div><strong>{p.name}</strong><small>{p.hospital?tr('Hospital pharmacy','अस्पताल फार्मेसी'):tr('Pharmacy','फार्मेसी')}</small></div>
     </a>
     <nav className="wnx-nav" aria-label="Store navigation">{navLinks.map(l=><a key={l.id} href={'#'+l.id}>{l.label}</a>)}</nav>
     <div className="wnx-header-actions">
      <button type="button" className="wnx-lang-btn" aria-label="Switch language" onClick={()=>setLang(l=>l==='en'?'hi':'en')}>{lang==='en'?'हिं':'EN'}</button>
      <button type="button" className="wnx-search-ic" aria-label="Search medicines" onClick={goSearch}><Search size={16}/></button>
      <a href="#contact" className="wnx-btn wnx-btn-dark wnx-hide-xs">{t.enquire} <ArrowRight size={14}/></a>
      {menuBtn}
     </div>
    </div>
   </header>

   <StoreNotices timing={data.timing} offers={offers} lang={lang}/>
   <section className="wnx-min-hero" style={{backgroundImage:`url("${bannerUrl}")`}}>
    <div className="wnx-min-scrim" aria-hidden="true"/>
    <div className="wnx-wrap wnx-min-hero-inner">
     <div className="wnx-min-copy">
      <span className="wnx-min-eyebrow">{p.hospital?tr('Hospital pharmacy','अस्पताल फार्मेसी'):tr('Licensed pharmacy','लाइसेंस प्राप्त फार्मेसी')} · #{p.licenseNumber||tr('On record','रिकॉर्ड में')}</span>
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
     <strong>{tr('A little closer.','आपके और करीब।')} <em>{tr('A little more caring.','आपकी और परवाह।')}</em></strong>
     <span>{tr('Everyday essentials and a friendly face — right here in your neighbourhood.','रोज़ की ज़रूरी दवाइयाँ, आपके अपने इलाके में।')}</span>
    </div>
   </div>

   <section className="sf-facts" aria-label={lang==='hi'?'स्टोर की जानकारी':'Store details'}>
    <div className="wnx-wrap sf-facts-grid">
     <a href="#licence"><ShieldCheck size={20}/><div><strong>{lang==='hi'?'ड्रग लाइसेंस':'Drug licence'}</strong><small>{p.licenseNumber||tr('On record','रिकॉर्ड में')}</small></div></a>
     <a href="#licence"><Stethoscope size={20}/><div><strong>{lang==='hi'?'फार्मासिस्ट':'Pharmacist'}</strong><small>{p.pharmacist||tr('Registered','रजिस्टर्ड')}</small></div></a>
     <a href="#contact"><Clock size={20}/><div><strong>{lang==='hi'?'समय':'Store hours'}</strong><small>{p.hours||(lang==='hi'?'स्टोर से पूछें':'Ask the store')}</small></div></a>
     <a href="#contact"><MessageCircle size={20}/><div><strong>{t.enquire}</strong><small>{lang==='hi'?'कॉल या WhatsApp':'Call or WhatsApp'}</small></div></a>
    </div>
   </section>

   <section className="wnx-section cream" id="stock">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">{t.invEyebrow}</span>
       <h2>{t.invTitle} <em>{t.invEm}</em></h2>
      </div>
      <span className="wnx-status-pill"><i className={isFresh?'ok':'warn'}/>{isFresh?tr('Updated within 7 days','7 दिन के अंदर अपडेट'):tr('Confirm in store','स्टोर से पुष्टि करें')}</span>
     </div>

     {!isFresh&&<div className="wn-warn-banner"><Clock size={16}/> {tr('Stock list was last updated on','स्टॉक पिछली बार अपडेट हुआ')} {dateLabel(data.stockUpdatedAt)}. {tr('Confirm availability at the store counter.','उपलब्धता स्टोर से पूछ लें।')}</div>}

     <CategoryTiles items={categories} total={data.stock.length} value={category} onChange={setCategory} lang={lang}/>

     <div className="wnx-catalog-bar">
      <div className="wnx-pills" role="tablist">
       <button type="button" className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>{t.all}</button>
       <button type="button" className={filter==='in_stock'?'active':''} onClick={()=>setFilter('in_stock')}>{t.inStock} ({inStockCount})</button>
       <button type="button" className={filter==='out_of_stock'?'active':''} onClick={()=>setFilter('out_of_stock')}>{t.outStock} ({outStockCount})</button>
      </div>
      <div className="wnx-tools">
       <div className="wnx-search-box">
        <Search size={16}/>
        <input ref={searchRef} value={q} onChange={e=>setQ(e.target.value)} placeholder={tr('Search medicines','दवा खोजें')} aria-label="Search medicines"/>
        {q&&<button type="button" aria-label="Clear search" onClick={()=>setQ('')}><X size={14}/></button>}
       </div>
       <div className="wnx-toggle">
        <button type="button" className={view==='grid'?'active':''} aria-label="Card view" onClick={()=>setView('grid')}><LayoutGrid size={15}/></button>
        <button type="button" className={view==='table'?'active':''} aria-label="Table view" onClick={()=>setView('table')}><List size={15}/></button>
       </div>
      </div>
     </div>

     <p className="wnx-count" aria-live="polite">{stockList.length} {lang==='hi'?'दवाएँ':stockList.length===1?'medicine':'medicines'}</p>

     {stockList.length===0?noMatch:view==='grid'?(
      <div className="wnx-grid">
       {stockList.map(r=>{
        const added=enquiryIds.includes(r.id);
        return (
        <div className="wnx-card" key={r.id}>
         <button type="button" className="wnx-card-click" onClick={()=>setSelected(r)}>
          <div className="wnx-card-img">
           {r.image?<img src={r.image} alt="" loading="lazy"/>:<Pill size={30}/>}
           <span className={'wnx-tag '+(r.quantity>0?'in':'out')}>{r.quantity>0?`${t.inStock} · ${r.quantity}`:t.outStock}</span>
          </div>
          <div className="wnx-card-body">
           <h3>{r.medicine}</h3>
           <p>{r.generic||r.manufacturer||tr('Pharmacy item','फार्मेसी आइटम')}</p>
          </div>
         </button>
         <div className="wnx-card-foot wnx-card-foot-pad">
          <span>{p.hospital&&r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:r.quantity>0?t.inStock:tr('Ask store','स्टोर से पूछें')}</span>
          {alerts&&r.quantity===0?<button type="button" className="wnx-add-btn notify" onClick={()=>askAbout(r)}><Bell size={13}/>{askLabel}</button>:<button type="button" className={'wnx-add-btn '+(added?'added':'')} onClick={()=>toggleEnquiry(r.id)}>{added?t.addedList:t.addList}</button>}
         </div>
        </div>
       );})}
      </div>
     ):(
      <div className="wn-table-card">
       <div className="table-wrap">
        <table>
         <thead><tr><th>{tr('Photo','फ़ोटो')}</th><th>{tr('Medicine','दवा')}</th><th>{tr('Manufacturer','कंपनी')}</th><th>{tr('Generic name','जेनेरिक नाम')}</th><th>{tr('Stock','स्टॉक')}</th>{p.hospital&&<><th>Purchase ₹</th><th>Sale ₹</th></>}<th>{tr('Action','जानकारी')}</th></tr></thead>
         <tbody>
          {stockList.map(r=>(
           <tr key={r.id}>
            <td>{r.image?<img src={r.image} alt={r.medicine} className="pub-table-thumb"/>:<div className="pub-table-thumb placeholder"><Pill size={15}/></div>}</td>
            <td><strong>{r.medicine}</strong></td>
            <td>{r.manufacturer||'—'}</td>
            <td>{r.generic||'—'}</td>
            <td><span className={'wn-stock-pill '+(r.quantity>0?'in':'out')}>{r.quantity}</span></td>
            {p.hospital&&<><td>{r.purchasePrice!==null?`₹${r.purchasePrice.toFixed(2)}`:'—'}</td><td>{r.salePrice!==null?`₹${r.salePrice.toFixed(2)}`:'—'}</td></>}
            <td><button type="button" className="text-link" onClick={()=>setSelected(r)}>{tr('Details','देखें')}</button></td>
           </tr>
          ))}
         </tbody>
        </table>
       </div>
      </div>
     )}
    </div>
   </section>

   <section className="wnx-services" id="services">
    <div className="wnx-wrap wnx-services-grid">
     <div className="wnx-services-copy">
      <span className="wnx-eyebrow light">{tr('HERE WHEN YOU NEED US','जब भी ज़रूरत हो')}</span>
      <h2>{t.srvTitle} <em>{t.srvEm}</em></h2>
      <p>{tr('Clear licence records, pharmacist supervision, and direct store contact — all in one calm place.','लाइसेंस की जानकारी, फार्मासिस्ट की देखरेख और स्टोर से सीधा संपर्क, सब एक जगह।')}</p>
      <a href="#contact" className="wnx-btn wnx-btn-cream">{tr('Talk to our team','हमसे बात करें')} <ArrowRight size={15}/></a>
     </div>
     <div className="wnx-srv-list">
      {([
       ['01',tr('Medicine availability','दवा की उपलब्धता'),tr('Check listed medicines anytime before visiting the store.','स्टोर आने से पहले कभी भी दवा देख लें।')],
       ['02',tr('Everyday product enquiries','रोज़मर्रा की पूछताछ'),tr('Quick help from the pharmacy counter via phone or WhatsApp.','फ़ोन या WhatsApp पर तुरंत मदद।')],
       ['03',tr('Registered pharmacist care','रजिस्टर्ड फार्मासिस्ट'),lang==='hi'?`दवाइयाँ ${p.pharmacist||'रजिस्टर्ड फार्मासिस्ट'} की देखरेख में दी जाती हैं।`:`Dispensing supervised by ${p.pharmacist||'our registered pharmacist'}.`],
       ['04',tr('Plan your store visit','स्टोर आने की तैयारी'),tr('Address, timings, and licence details before dropping by.','पता, समय और लाइसेंस की जानकारी पहले से देखें।')]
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
       <span className="wnx-eyebrow">{tr('TRUST & DISCLOSURE','विश्वास और लाइसेंस')}</span>
       <h2>{t.trustTitle} <em>{t.trustEm}</em></h2>
      </div>
     </div>
     {p.about&&<p className="wnx-about-story">{p.about}</p>}
     <div className="wnx-trust-grid">
      <article className="wnx-trust-pro">
       <header className="wnx-trust-pro-head">
        <div className="wnx-trust-pro-title">
         <span className="wnx-trust-ic"><ShieldCheck size={19}/></span>
         <div><h3>{tr('Pharmacy licence','फार्मेसी लाइसेंस')}</h3><small>{tr('Statutory store disclosure','स्टोर की कानूनी जानकारी')}</small></div>
        </div>
        <span className="wnx-verified-chip"><CheckCircle2 size={12}/> {tr('Disclosed','घोषित')}</span>
       </header>
       <dl className="wnx-trust-tiles">
        <div><dt>{tr('Drug licence number(s)','ड्रग लाइसेंस नंबर')}</dt><dd className="mono">{p.licenseNumber||tr('Not provided','उपलब्ध नहीं')}</dd></div>
        <div><dt>{tr('Licence holder','लाइसेंस धारक')}</dt><dd>{p.licenseHolder||tr('Not provided','उपलब्ध नहीं')}</dd></div>
        <div><dt>{tr('Pharmacy category','फार्मेसी का प्रकार')}</dt><dd>{p.hospital?tr('Hospital pharmacy','अस्पताल फार्मेसी'):tr('Retail pharmacy','रिटेल फार्मेसी')}</dd></div>
        <div><dt>{tr('Last published','पिछली बार प्रकाशित')}</dt><dd>{dateLabel(data.publishedAt)}</dd></div>
        <div className="full"><dt>{tr('Licensed premises','लाइसेंस का पता')}</dt><dd>{p.address||tr('Not provided','उपलब्ध नहीं')}</dd></div>
       </dl>
       <div className="wnx-trust-pro-foot">
        <span>{lang==='hi'?`${p.name} द्वारा दी गई जानकारी`:`Self-disclosed by ${p.name}`}</span>
        {p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer">{tr('Directions','रास्ता')} <ExternalLink size={13}/></a>}
       </div>
      </article>
      <article className="wnx-trust-pro">
       <header className="wnx-trust-pro-head">
        <div className="wnx-trust-pro-title">
         <span className="wnx-trust-ic"><Stethoscope size={19}/></span>
         <div><h3>{tr('Registered pharmacist','रजिस्टर्ड फार्मासिस्ट')}</h3><small>{tr('Supervising pharmacy professional','देखरेख करने वाले फार्मासिस्ट')}</small></div>
        </div>
        <span className="wnx-verified-chip"><CheckCircle2 size={12}/> {tr('On record','रिकॉर्ड में')}</span>
       </header>
       <div className="wnx-pharm-pro">
        {p.photo?<img src={p.photo} alt={p.pharmacist||'Registered pharmacist'} className="wnx-pharm-portrait"/>:<div className="wnx-pharm-portrait mono">{(p.pharmacist||p.name||'P').slice(0,1).toUpperCase()}</div>}
        <dl className="wnx-pharm-dl">
         <div><dt>{tr('Pharmacist name','फार्मासिस्ट का नाम')}</dt><dd>{p.pharmacist||tr('Not provided','उपलब्ध नहीं')}</dd></div>
         <div><dt>{tr('Registration number','रजिस्ट्रेशन नंबर')}</dt><dd className="mono">{p.registration||tr('Not provided','उपलब्ध नहीं')}</dd></div>
         <div><dt>{tr('Store role','स्टोर में भूमिका')}</dt><dd>{tr('Registered Pharmacist','रजिस्टर्ड फार्मासिस्ट')}</dd></div>
        </dl>
       </div>
       <div className="wnx-trust-pro-foot">
        <span>{tr('Dispensing supervised in store','दवाइयाँ फार्मासिस्ट की देखरेख में')}</span>
        <a href="#contact">{t.enquire} <ArrowRight size={13}/></a>
       </div>
      </article>
     </div>
    </div>
   </section>

   <div className="wnx-ribbon">
    <div className="wnx-wrap wnx-ribbon-inner">
     <strong>{tr('A familiar face.','जाना-पहचाना स्टोर।')} <em>{tr('A little closer.','आपके करीब।')}</em></strong>
     {p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-dark">{tr('Find your way here','रास्ता देखें')} <ExternalLink size={14}/></a>}
    </div>
   </div>

   <section className="wnx-section white" id="contact">
    <div className="wnx-wrap">
     <div className="wnx-head">
      <div>
       <span className="wnx-eyebrow">{tr('VISIT OR ENQUIRE','आएँ या पूछें')}</span>
       <h2>{t.contactTitle} <em>{t.contactEm}</em></h2>
      </div>
     </div>
     <div className="wnx-contact-grid">
      <div className="wnx-contact-list">
       <div className="wnx-contact-item"><MapPin size={18}/><div><strong>{tr('Come find us','हमारा पता')}</strong><p>{p.address||tr('Address not provided','पता उपलब्ध नहीं')}</p>{p.address&&<a href={mapsHref(p.address)} target="_blank" rel="noopener noreferrer">{tr('Get directions','रास्ता देखें')} <ArrowRight size={13}/></a>}</div></div>
       {p.hours&&<div className="wnx-contact-item"><Clock size={18}/><div><strong>{tr('When we’re here','खुलने का समय')}</strong><p>{p.hours}</p></div></div>}
       {phoneTel&&<div className="wnx-contact-item"><Phone size={18}/><div><strong>{tr('Give us a ring','हमें कॉल करें')}</strong><p>{p.phone}</p><a href={'tel:'+phoneTel}>{t.call} <ArrowRight size={13}/></a></div></div>}
       {p.email&&<div className="wnx-contact-item"><Mail size={18}/><div><strong>{tr('Send us a note','ईमेल भेजें')}</strong><p>{p.email}</p><a href={'mailto:'+p.email}>{tr('Email the pharmacy','ईमेल करें')} <ArrowRight size={13}/></a></div></div>}
       {generalWa&&<div className="wnx-contact-item"><MessageCircle size={18}/><div><strong>{tr('Chat with our team','WhatsApp पर बात करें')}</strong><p>{tr('Quick medicine availability checks on WhatsApp.','दवा है या नहीं, WhatsApp पर तुरंत पूछें।')}</p><a href={generalWa} target="_blank" rel="noopener noreferrer">{tr('Message us on WhatsApp','मैसेज भेजें')} <ArrowRight size={13}/></a></div></div>}
      </div>
      <div className="wnx-enquiry-card">
       <h3>{t.helpTitle}</h3>
       <p>{tr('Enter a medicine name and ask the store directly. Please do not share prescriptions or health records here.','दवा का नाम लिखकर सीधे स्टोर से पूछें। यहाँ पर्चा या निजी स्वास्थ्य जानकारी न भेजें।')}</p>
       <label className="field"><span>{tr('Medicine name (optional)','दवा का नाम (वैकल्पिक)')}</span><input value={enquiryMed} onChange={e=>setEnquiryMed(e.target.value)} maxLength={120} placeholder={tr('e.g. Paracetamol 650 mg','जैसे Paracetamol 650 mg')}/></label>
       <div className="wnx-enq-grid">
        {customWa&&<a href={customWa} target="_blank" rel="noopener noreferrer" className="wnx-btn wnx-btn-dark"><MessageCircle size={15}/> {tr('Ask on WhatsApp','WhatsApp पर पूछें')}</a>}
        {phoneTel&&<a href={'tel:'+phoneTel} className="wnx-btn wnx-btn-outline"><Phone size={15}/> {t.call}</a>}
       </div>
       <button type="button" className="wnx-copy-link" onClick={copyStoreLink}>{linkCopied?t.copied:t.copyLink}</button>
      </div>
     </div>
     {p.address&&<div className="wnx-map-wide"><iframe title={p.name+' map'} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={'https://maps.google.com/maps?q='+encodeURIComponent(p.address)+'&output=embed'}/></div>}
    </div>
   </section>

   <DoctorsDirectory doctors={p.doctors} lang={lang}/>
   <StoreActionStrip p={p} lang={lang}/>
   <StoreFooter qr={true} p={p} links={navLinks} phoneTel={phoneTel} wa={generalWa} maps={mapsUrl} onLegal={setLegal} lang={lang}/>
   <StoreMenu open={menuOpen} onClose={()=>setMenuOpen(false)} links={navLinks} p={p} phoneTel={phoneTel} wa={generalWa} lang={lang} onLang={()=>setLang(l=>l==='en'?'hi':'en')}/>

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
   {legalModal}{alertModal}
  </div>
 );
}

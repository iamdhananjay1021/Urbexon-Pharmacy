import {useEffect,useRef,useState,type ReactNode} from 'react';
import QRCode from 'qrcode';
import {ArrowUp,BriefcaseMedical,Clock,Droplets,GlassWater,HeartPulse,Home,LayoutGrid,Mail,MapPin,MessageCircle,Phone,Pill,ShieldCheck,Stethoscope,Sun,Tablets,X} from 'lucide-react';

export type Lang='en'|'hi';
type StoreInfo={name:string;logo?:string;hospital:boolean;address:string;phone:string;email?:string;hours?:string;licenseNumber:string};

const categoryMeta:Record<string,{hi:string;tone:string;icon:ReactNode}>={
 All:{hi:'सभी',tone:'theme',icon:<LayoutGrid/>},
 Tablets:{hi:'टैबलेट',tone:'green',icon:<Tablets/>},
 Capsules:{hi:'कैप्सूल',tone:'rose',icon:<Pill/>},
 'Syrups & Gels':{hi:'सिरप व जेल',tone:'violet',icon:<Droplets/>},
 'ORS & Care':{hi:'ओआरएस',tone:'blue',icon:<GlassWater/>},
 Vitamins:{hi:'विटामिन',tone:'amber',icon:<Sun/>},
 'First Aid':{hi:'फर्स्ट एड',tone:'red',icon:<BriefcaseMedical/>},
 Essentials:{hi:'ज़रूरी सामान',tone:'teal',icon:<HeartPulse/>}
};

export function CategoryTiles({items,total,value,onChange,lang='en'}:{items:{name:string;count:number}[];total:number;value:string;onChange:(name:string)=>void;lang?:Lang}){
 if(items.length<2)return null;
 return (
  <div className="sf-cats">
   <h3 className="sf-cats-title">{lang==='hi'?'श्रेणी चुनें':'Browse by category'}</h3>
   <div className={'sf-cats-grid '+([2,4,5].includes(items.length)?'three':'')} role="group" aria-label={lang==='hi'?'दवा की श्रेणियाँ':'Medicine categories'}>
    {[{name:'All',count:total},...items].map(c=>{
     const meta=categoryMeta[c.name]||categoryMeta.Essentials;
     return (
      <button key={c.name} type="button" className={'sf-cat '+(value===c.name?'active':'')} aria-pressed={value===c.name} onClick={()=>onChange(c.name)}>
       <span className={'sf-cat-ic '+meta.tone} aria-hidden="true">{meta.icon}</span>
       <strong>{lang==='hi'?meta.hi:c.name}</strong>
       <small>{c.count} {lang==='hi'?'आइटम':c.count===1?'item':'items'}</small>
      </button>
     );
    })}
   </div>
  </div>
 );
}

const navIcons:Record<string,ReactNode>={home:<Home size={18}/>,stock:<Pill size={18}/>,services:<Stethoscope size={18}/>,licence:<ShieldCheck size={18}/>,contact:<MapPin size={18}/>};

function BrandMark({p}:{p:StoreInfo}){
 return p.logo?<img src={p.logo} alt="" className="sf-mark"/>:<span className="sf-mark plus" aria-hidden="true">+</span>;
}

export function StoreMenu({open,onClose,links,p,phoneTel,wa,lang='en',onLang}:{open:boolean;onClose:()=>void;links:{id:string;label:string}[];p:StoreInfo;phoneTel:string;wa:string;lang?:Lang;onLang?:()=>void}){
 const panel=useRef<HTMLDivElement>(null);
 const close=useRef(onClose);
 close.current=onClose;
 useEffect(()=>{
  if(!open)return;
  const before=document.activeElement as HTMLElement|null;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  panel.current?.querySelector<HTMLElement>('button')?.focus();
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape')close.current();
   if(e.key!=='Tab'||!panel.current)return;
   const all=panel.current.querySelectorAll<HTMLElement>('a,button');
   const first=all[0],last=all[all.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  };
  // The menu only exists on small screens; close it if the screen becomes wide.
  const wide=window.matchMedia('(min-width:981px)');
  const onWide=()=>{if(wide.matches)close.current()};
  window.addEventListener('keydown',onKey);
  wide.addEventListener('change',onWide);
  return()=>{window.removeEventListener('keydown',onKey);wide.removeEventListener('change',onWide);document.body.style.overflow=overflow;before?.focus({preventScroll:true})};
 },[open]);
 if(!open)return null;
 return (
  <div className="sf-menu-backdrop" onClick={onClose}>
   <div className="sf-menu" ref={panel} role="dialog" aria-modal="true" aria-label="Store menu" onClick={e=>e.stopPropagation()}>
    <div className="sf-menu-head">
     <BrandMark p={p}/>
     <strong>{p.name}</strong>
     <button type="button" className="sf-icon-btn" aria-label="Close menu" onClick={onClose}><X size={20}/></button>
    </div>
    <nav aria-label="Store navigation">
     {links.map(l=><a key={l.id} href={'#'+l.id} onClick={onClose}>{navIcons[l.id]}<span>{l.label}</span></a>)}
    </nav>
    <div className="sf-menu-foot">
     {onLang&&<button type="button" className="sf-menu-lang" onClick={onLang}>{lang==='en'?'हिंदी में देखें':'View in English'}</button>}
     {p.hours&&<p><Clock size={15}/>{p.hours}</p>}
     <div className="sf-menu-actions">
      {phoneTel&&<a href={'tel:'+phoneTel} className="sf-btn solid"><Phone size={16}/>{lang==='hi'?'कॉल करें':'Call'}</a>}
      {wa&&<a href={wa} target="_blank" rel="noopener noreferrer" className="sf-btn line"><MessageCircle size={16}/>{lang==='hi'?'व्हाट्सएप':'WhatsApp'}</a>}
     </div>
    </div>
   </div>
  </div>
 );
}

/** Lets a visitor move this website to another phone, or save the code for sharing. */
function FooterQr({name,hi}:{name:string;hi:boolean}){
 const [src,setSrc]=useState('');
 useEffect(()=>{let on=true;QRCode.toDataURL(window.location.origin+window.location.pathname+'?src=qr',{width:360,margin:2,errorCorrectionLevel:'M'}).then(x=>{if(on)setSrc(x)}).catch(()=>{});return()=>{on=false}},[]);
 if(!src)return null;
 return <div className="sf-foot-qr">
  <img src={src} width={112} height={112} alt={'QR code for the '+name+' website'}/>
  <div><strong>{hi?'स्कैन करके फ़ोन पर खोलें':'Scan to open on your phone'}</strong><a href={src} download="website-qr.png">{hi?'QR डाउनलोड करें':'Download QR'}</a></div>
 </div>;
}

export function StoreFooter({p,links,phoneTel,wa,maps,onLegal,lang='en',credit,id,qr}:{qr?:boolean;p:StoreInfo;links:{id:string;label:string}[];phoneTel:string;wa:string;maps:string;onLegal:(kind:'privacy'|'terms')=>void;lang?:Lang;credit?:ReactNode;id?:string}){
 const hi=lang==='hi';
 return (
  <footer className="sf-footer" id={id}>
   <div className="sf-foot-wrap sf-foot-grid">
    <div className="sf-foot-brand">
     <div className="sf-foot-logo"><BrandMark p={p}/><div><strong>{p.name}</strong><small>{p.hospital?(hi?'अस्पताल फार्मेसी':'Hospital pharmacy'):(hi?'रिटेल फार्मेसी':'Retail pharmacy')}</small></div></div>
     <span className="sf-foot-licence"><ShieldCheck size={15}/>{hi?'ड्रग लाइसेंस':'Drug licence'}: {p.licenseNumber||(hi?'रिकॉर्ड में':'on record')}</span>
     <div className="sf-foot-actions">
      {phoneTel&&<a href={'tel:'+phoneTel}><Phone size={16}/>{hi?'कॉल':'Call'}</a>}
      {wa&&<a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/>{hi?'व्हाट्सएप':'WhatsApp'}</a>}
      {maps&&<a href={maps} target="_blank" rel="noopener noreferrer"><MapPin size={16}/>{hi?'रास्ता':'Directions'}</a>}
     </div>
     {qr&&<FooterQr name={p.name} hi={hi}/>}
    </div>
    <div className="sf-foot-col">
     <h4>{hi?'देखें':'Explore'}</h4>
     {links.map(l=><a key={l.id} href={'#'+l.id}>{l.label}</a>)}
    </div>
    <div className="sf-foot-col">
     <h4>{hi?'जानकारी':'Information'}</h4>
     <button type="button" onClick={()=>onLegal('privacy')}>{hi?'प्राइवेसी पॉलिसी':'Privacy policy'}</button>
     <button type="button" onClick={()=>onLegal('terms')}>{hi?'नियम व शर्तें':'Terms & conditions'}</button>
     <a href="#home"><ArrowUp size={14}/>{hi?'ऊपर जाएँ':'Back to top'}</a>
    </div>
    <div className="sf-foot-col sf-foot-contact">
     <h4>{hi?'संपर्क':'Contact'}</h4>
     {p.address&&<p><MapPin size={16}/><span>{p.address}</span></p>}
     {phoneTel&&<a href={'tel:'+phoneTel}><Phone size={16}/><span>{p.phone}</span></a>}
     {p.email&&<a href={'mailto:'+p.email}><Mail size={16}/><span>{p.email}</span></a>}
     {p.hours&&<p><Clock size={16}/><span>{p.hours}</span></p>}
    </div>
   </div>
   <div className="sf-foot-wrap sf-foot-bottom">
    <p>{hi?`यह जानकारी ${p.name} द्वारा दी गई है। यह वेबसाइट ऑनलाइन दवा नहीं बेचती।`:`Information is supplied by ${p.name}. This website does not sell or dispense medicines online.`}</p>
    <div><span>© {new Date().getFullYear()} {p.name}</span>{credit&&<span>{credit}</span>}</div>
   </div>
  </footer>
 );
}

import {Contact,FileHeart,Star,Stethoscope} from 'lucide-react';
import type {Doctor,Profile} from './types';

type PublicProfile=Omit<Profile,'photoConsent'>;

export function downloadVCard(p:PublicProfile){
 const esc=(v:string)=>String(v??'').replace(/[\r\n]+/g,' ').replace(/([,;\\])/g,'\\$1');
 const phone=(p.phone||p.whatsapp||'').replace(/[^+0-9]/g,'');
 const lines=[
  'BEGIN:VCARD',
  'VERSION:3.0',
  `FN:${esc(p.name)}`,
  `ORG:${esc(p.name)}`,
  phone?`TEL;TYPE=WORK,VOICE:${phone}`:'',
  p.email?`EMAIL;TYPE=WORK:${esc(p.email)}`:'',
  p.address?`ADR;TYPE=WORK:;;${esc(p.address)};;;;`:'',
  p.licenseNumber?`NOTE:Drug Licence #${esc(p.licenseNumber)}${p.pharmacist?' | Pharmacist: '+esc(p.pharmacist):''}`:'',
  'END:VCARD'
 ].filter(Boolean).join('\r\n');
 const url=URL.createObjectURL(new Blob([lines],{type:'text/vcard;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;a.download=`${(p.slug||'pharmacy').replace(/[^a-z0-9-]/g,'-')}.vcf`;
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1200);
}

const waRxHref=(p:PublicProfile)=>{
 const d=(p.whatsapp||p.phone||'').replace(/[^0-9]/g,'');
 const n=d.length===10?'91'+d:d;
 return n?`https://wa.me/${n}?text=${encodeURIComponent(`Hello ${p.name}, I have a doctor's prescription photo and would like to check medicine availability.`)}`:'';
};

/** Compact, compliant quick-trust strip shown on all 3 storefront templates. */
export function StoreActionStrip({p,lang='en'}:{p:PublicProfile;lang?:'en'|'hi'}){
 const rx=waRxHref(p);
 const reviewUrl=p.googleReviewUrl&&/^https:\/\//i.test(p.googleReviewUrl)?p.googleReviewUrl:'';
 return <section className="sf-action-strip" aria-label="Quick store actions">
  <div className="sf-action-strip-inner">
   <button type="button" className="sf-act-btn" onClick={()=>downloadVCard(p)}><Contact size={16}/> {lang==='hi'?'नंबर सेव करें':'Save contact'}</button>
   {rx&&<a className="sf-act-btn wa" href={rx} target="_blank" rel="noopener noreferrer"><FileHeart size={16}/> {lang==='hi'?'पर्ची WhatsApp करें':'Check prescription on WhatsApp'}</a>}
   {reviewUrl&&<a className="sf-act-btn star" href={reviewUrl} target="_blank" rel="noopener noreferrer"><Star size={16}/> {lang==='hi'?'Google पर रेट करें':'Rate us on Google'}</a>}
  </div>
 </section>;
}

/** Optional Nearby Doctors / Clinics directory shown on all 3 templates when configured. */
export function DoctorsDirectory({doctors,lang='en'}:{doctors?:Doctor[];lang?:'en'|'hi'}){
 const list=(doctors??[]).filter(d=>d.name?.trim());
 if(!list.length)return null;
 return <section className="sf-doctors" id="doctors">
  <div className="sf-doctors-inner">
   <div className="sf-doctors-head">
    <Stethoscope size={20}/>
    <div>
     <h2>{lang==='hi'?'आस-पास के डॉक्टर और क्लिनिक':'Nearby doctors & clinics'}</h2>
     <p>{lang==='hi'?'सुविधा के लिए दी गई सामान्य जानकारी।':'Shared for visitor convenience. Please confirm timings directly.'}</p>
    </div>
   </div>
   <div className="sf-doctors-grid">
    {list.map((d,i)=><article key={i} className="sf-doc-card">
     <strong>{d.name}</strong>
     {d.speciality&&<span>{d.speciality}</span>}
     {d.timing&&<small>{d.timing}</small>}
    </article>)}
   </div>
  </div>
 </section>;
}

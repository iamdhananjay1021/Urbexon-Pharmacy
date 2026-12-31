import {useEffect,useRef,useState} from 'react';
import {Download,Image as ImageIcon} from 'lucide-react';
import type {Store} from './types';
import {useToast} from './Toast';

type Preset={id:string;label:string;kicker:string;title:string;subtitle:string;note:string;bg:string;accent:string};
const PRESETS:Preset[]=[
 {id:'bp',label:'Free BP Check',kicker:'HEALTH CAMP NOTICE',title:'Free Blood Pressure\nCheck-Up Camp',subtitle:'Every Sunday · 10:00 AM – 1:00 PM',note:'Walk in at our store counter — no appointment needed.',bg:'#0f4032',accent:'#38c28b'},
 {id:'open24',label:'Store Hours',kicker:'STORE TIMINGS',title:'Open Daily for\nYour Healthcare Needs',subtitle:'Mon – Sun · 8:00 AM – 10:30 PM',note:'Call or WhatsApp to check medicine availability before visiting.',bg:'#1b3146',accent:'#4aa3e8'},
 {id:'holiday',label:'Holiday Notice',kicker:'IMPORTANT UPDATE',title:'Festival & Holiday\nStore Timings',subtitle:'Open 9:00 AM – 2:00 PM today',note:'Regular timings resume tomorrow. Wishing you good health!',bg:'#3b2640',accent:'#e39e4c'},
 {id:'rx',label:'Check Stock',kicker:'WHATSAPP ENQUIRY',title:'Check Medicine\nAvailability on WhatsApp',subtitle:'Fast confirmation from our pharmacist',note:'Send us your enquiry before visiting our licensed store.',bg:'#163a30',accent:'#5ad4a4'},
];

export default function PosterStudio({store}:{store:Store}){
 const toast=useToast();
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const [presetId,setPresetId]=useState('bp');
 const [title,setTitle]=useState(PRESETS[0]!.title);
 const [subtitle,setSubtitle]=useState(store.profile.hours||PRESETS[0]!.subtitle);
 const [note,setNote]=useState(PRESETS[0]!.note);
 const preset=PRESETS.find(p=>p.id===presetId)??PRESETS[0]!;

 const pick=(p:Preset)=>{
  setPresetId(p.id);
  setTitle(p.title);
  setSubtitle(p.id==='open24'&&store.profile.hours?store.profile.hours:p.subtitle);
  setNote(p.note);
 };

 useEffect(()=>{
  const c=canvasRef.current;if(!c)return;
  const ctx=c.getContext('2d');if(!ctx)return;
  const W=1080,H=1920;
  c.width=W;c.height=H;

  // Gradient background
  const g=ctx.createLinearGradient(0,0,W,H);
  g.addColorStop(0,preset.bg);
  g.addColorStop(1,'#091b16');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,W,H);

  // Subtle decorative circles
  ctx.fillStyle='rgba(255,255,255,0.04)';
  ctx.beginPath();ctx.arc(W*0.88,H*0.14,290,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(W*0.1,H*0.82,260,0,Math.PI*2);ctx.fill();

  // Top brand badge
  ctx.fillStyle='rgba(255,255,255,0.12)';
  roundRect(ctx,110,140,860,96,48);ctx.fill();
  ctx.fillStyle=preset.accent;
  ctx.font='700 34px Arial, sans-serif';
  ctx.textAlign='center';
  ctx.fillText(preset.kicker,W/2,200);

  // Main headline
  ctx.fillStyle='#ffffff';
  ctx.font='800 84px Arial, sans-serif';
  const lines=wrapText(ctx,title,860);
  let y=460;
  for(const ln of lines.slice(0,4)){ctx.fillText(ln,W/2,y);y+=106}

  // Accent divider
  ctx.fillStyle=preset.accent;
  roundRect(ctx,W/2-90,y+24,180,10,5);ctx.fill();

  // Subtitle
  ctx.fillStyle='#dff7ec';
  ctx.font='700 44px Arial, sans-serif';
  const subLines=wrapText(ctx,subtitle,860);
  let sy=y+130;
  for(const ln of subLines.slice(0,3)){ctx.fillText(ln,W/2,sy);sy+=60}

  // Note
  ctx.fillStyle='rgba(255,255,255,0.78)';
  ctx.font='400 36px Arial, sans-serif';
  const noteLines=wrapText(ctx,note,840);
  let ny=sy+40;
  for(const ln of noteLines.slice(0,3)){ctx.fillText(ln,W/2,ny);ny+=52}

  // White store footer card
  ctx.fillStyle='#ffffff';
  roundRect(ctx,84,1320,W-168,470,36);ctx.fill();

  // Cross icon
  ctx.fillStyle=preset.bg;
  roundRect(ctx,W/2-44,1368,88,88,24);ctx.fill();
  ctx.fillStyle='#ffffff';
  ctx.font='800 62px Arial, sans-serif';
  ctx.fillText('+',W/2,1434);

  // Store name
  ctx.fillStyle='#10241d';
  ctx.font='800 50px Arial, sans-serif';
  ctx.fillText(store.profile.name.slice(0,34),W/2,1528);

  // Licence
  ctx.fillStyle='#125c49';
  ctx.font='700 30px Arial, sans-serif';
  ctx.fillText(store.profile.licenseNumber?`Drug Licence #${store.profile.licenseNumber}`:'Licensed Medical Store',W/2,1586);

  // Address
  ctx.fillStyle='#4f665d';
  ctx.font='400 28px Arial, sans-serif';
  const addrLines=wrapText(ctx,store.profile.address||'',820);
  let ay=1642;
  for(const ln of addrLines.slice(0,2)){ctx.fillText(ln,W/2,ay);ay+=38}

  // Phone / WhatsApp
  const contact=[store.profile.phone||store.profile.whatsapp,store.profile.email].filter(Boolean).join('  ·  ');
  ctx.fillStyle='#10241d';
  ctx.font='700 32px Arial, sans-serif';
  if(contact)ctx.fillText(contact.slice(0,48),W/2,1744);

  // Bottom attribution
  ctx.fillStyle='rgba(255,255,255,0.55)';
  ctx.font='600 24px Arial, sans-serif';
  ctx.fillText('Information supplied by store · Urbexon Pharmacy',W/2,1858);
 },[preset,title,subtitle,note,store.profile]);

 const download=()=>{
  const c=canvasRef.current;if(!c)return;
  const url=c.toDataURL('image/png');
  const a=document.createElement('a');
  a.href=url;a.download=`${store.profile.slug}-${preset.id}-status.png`;
  document.body.appendChild(a);a.click();a.remove();
  toast.success('WhatsApp Status poster downloaded (1080×1920 PNG)!');
 };

 return <section className="card poster-studio">
  <div className="card-head">
   <div><h2><ImageIcon size={18} style={{verticalAlign:'middle',marginRight:6}}/>WhatsApp Status Poster Studio</h2><p>Create ready-to-share 1080×1920 posters auto-filled with your store name, licence, address, and phone.</p></div>
  </div>
  <div className="ps-grid">
   <div className="ps-controls">
    <div className="ps-presets">{PRESETS.map(p=><button key={p.id} type="button" className={'ps-chip '+(presetId===p.id?'active':'')} onClick={()=>pick(p)}>{p.label}</button>)}</div>
    <label className="field"><span>Headline</span><textarea rows={2} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label className="field"><span>Date / Timing</span><input maxLength={80} value={subtitle} onChange={e=>setSubtitle(e.target.value)}/></label>
    <label className="field"><span>Short note</span><input maxLength={120} value={note} onChange={e=>setNote(e.target.value)}/></label>
    <button type="button" className="btn primary" onClick={download}><Download size={16}/> Download Status Poster (PNG)</button>
   </div>
   <div className="ps-preview-wrap">
    <canvas ref={canvasRef} className="ps-canvas" aria-label="WhatsApp Status poster preview"/>
   </div>
  </div>
 </section>;
}

function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);
 ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
function wrapText(ctx:CanvasRenderingContext2D,text:string,maxWidth:number){
 const out:string[]=[];
 for(const para of text.split('\n')){
  const words=para.trim().split(/\s+/).filter(Boolean);
  let cur='';
  for(const w of words){
   const next=cur?cur+' '+w:w;
   if(ctx.measureText(next).width>maxWidth&&cur){out.push(cur);cur=w}
   else cur=next;
  }
  if(cur)out.push(cur);
 }
 return out;
}

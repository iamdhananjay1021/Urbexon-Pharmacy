import Loader from './Loader';
import {useEffect,useRef,useState} from 'react';
import {CreditCard,RefreshCw,ExternalLink,AlertCircle,Check,Clock,ArrowLeftRight,Download,X,ArrowRight,Sparkles,Eye} from 'lucide-react';
import {api} from './api';
import {dateLabel,type BillingConfig,type Cycle,type Store,type Tier,type TierId} from './types';
import Invoices,{downloadInvoiceHtml,type Invoice} from './Invoices';
import {openCheckout} from './checkout';
import {money,tierPoints,yearlySaving} from './plans';
import {useToast} from './Toast';

type Billing={tier:TierId|null;amount:number|null;pendingTier?:TierId|null;plan:'monthly'|'annual';pendingPlan?:('monthly'|'annual')|null;pendingPlanEffectiveAt?:string|null;status:string;paidUntil:string|null;paidCount:number;cancelRequested:boolean;checkoutUrl:string|null;active:boolean;canSwitch?:boolean;subscriptionId?:string|null;accessState?:'none'|'active'|'grace'|'expired';daysRemaining?:number;graceEndsAt?:string|null;updatedAt:string};
type Data={config:BillingConfig;billing:Billing|null;grant?:{tier:TierId;until:string}|null;storeTemplate?:TierId|null};
type Event={event:string;status:string;paidUntil:string|null;outcome?:'processed'|'failed';error?:string;createdAt:string};
type ConfirmState={title:string;body:string;confirmLabel:string;danger?:boolean;onConfirm:()=>void}|null;
type FlowState={stage:'verifying'|'active'|'pending';billing?:Billing|null;invoice?:Invoice|null;countdown:number}|null;

const labels:Record<string,string>={creating:'Creating subscription',uncertain:'Verification required',created:'Awaiting authorisation',authenticated:'Mandate authorised',active:'Active',pending:'Payment pending',halted:'Payment halted',paused:'Paused',cancelled:'Cancelled',completed:'Completed',expired:'Expired'};
const label=(value:string)=>labels[value]||value;
const tierName=(id?:string|null)=>id?id.replace(/^./,c=>c.toUpperCase()):'';
const tierBadge=(id:TierId)=>id==='starter'?'Basic & Fast':id==='pro'?'Growing Stores':'Most Popular';
const tierTagline=(id:TierId)=>id==='starter'?'Essential licence & searchable stock page':id==='pro'?'Product cards, filters & announcement strip':'Full brand growth, alerts, reports & own domain';
const compareRows=(tiers:Tier[])=>[
 {label:'Drug licence & pharmacist disclosure',vals:tiers.map(()=>true)},
 {label:'Custom logo, banner & colour theme',vals:tiers.map(()=>true)},
 {label:'Searchable stock table',vals:tiers.map(()=>true)},
 {label:'Product cards & category filters',vals:tiers.map(t=>t.id==='pro'||t.id==='premium')},
 {label:'Announcement notice strip',vals:tiers.map(t=>t.id==='pro'||t.id==='premium')},
 {label:'Multi-medicine WhatsApp enquiry list',vals:tiers.map(t=>t.id==='premium')},
 {label:'English & Hindi toggle + live map',vals:tiers.map(t=>t.id==='premium')},
 {label:'Counter QR poster',vals:tiers.map(()=>true)},
 {label:'Visitor report (last 30 days)',vals:tiers.map(t=>!!t.report)},
 {label:'Out-of-stock “Notify me” alerts',vals:tiers.map(t=>!!t.alerts)},
 {label:'Offers & services banner',vals:tiers.map(t=>!!t.offers)},
 {label:'Open / Closed live badge',vals:tiers.map(t=>!!t.openStatus)},
 {label:'Custom domain (yourstore.com)',vals:tiers.map(t=>!!t.customDomain)},
];
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));

export default function BillingPanel({store,onStoreUpdated,onGoPublish,nextLabel='Appearance'}:{store:Store;onStoreUpdated?:()=>void|Promise<void>;onGoPublish?:()=>void;nextLabel?:string}){
 const toast=useToast();
 const [data,setData]=useState<Data|null>(null),[history,setHistory]=useState<Event[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[cycle,setCycle]=useState<Cycle>('monthly');
 const [confirmModal,setConfirmModal]=useState<ConfirmState>(null);
 const [flow,setFlow]=useState<FlowState>(null);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);

 const path='/stores/'+store.id+'/billing';
 const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';

 async function load(){
  setLoading(true);setError('');
  try{
   const [b,h]=await Promise.all([api<Data>(path),api<Event[]>(path+'/history')]);
   if(alive.current){setData(b);setHistory(h)}
  }catch(e){if(alive.current)setError(message(e))}
  finally{if(alive.current)setLoading(false)}
 }
 useEffect(()=>{void load()},[store.id]);

 // Auto-navigation countdown once payment is confirmed active.
 useEffect(()=>{
  if(!flow||flow.stage!=='active'||!onGoPublish)return;
  if(flow.countdown<=0){
   setFlow(null);
   onGoPublish();
   return;
  }
  const t=window.setTimeout(()=>{
   setFlow(prev=>prev&&prev.stage==='active'?{...prev,countdown:prev.countdown-1}:prev);
  },1000);
  return()=>window.clearTimeout(t);
 },[flow,onGoPublish]);

 // Close confirmation modal on Escape.
 useEffect(()=>{
  if(!confirmModal)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setConfirmModal(null)};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[confirmModal]);

 async function fetchLatestInvoice():Promise<Invoice|null>{
  try{
   const res=await api<{invoices:Invoice[]}>(path+'/invoices');
   return res.invoices[0]??null;
  }catch{return null}
 }

 async function finalizeActive(next:Data){
  setData(next);
  try{setHistory(await api<Event[]>(path+'/history'))}catch{/* ignore */}
  await onStoreUpdated?.();
  const inv=await fetchLatestInvoice();
  if(!alive.current)return;
  setFlow({stage:'active',billing:next.billing,invoice:inv,countdown:4});
  toast.success(tierName(next.billing?.tier)+' plan activated and applied to your store!','Subscription Active');
 }

 async function pollUntilActive(initial:Data){
  if(initial.billing?.active){await finalizeActive(initial);return}
  setFlow({stage:'verifying',billing:initial.billing,countdown:4});
  for(let attempt=0;attempt<6;attempt++){
   await sleep(2500);
   if(!alive.current)return;
   try{
    const next=await api<Data>(path);
    setData(next);
    if(next.billing?.active){
     await finalizeActive(next);
     return;
    }
   }catch{/* continue polling */}
  }
  if(!alive.current)return;
  setFlow({stage:'pending',billing:initial.billing,countdown:0});
  toast.info('Payment received. Activation can take a minute — tap Refresh status shortly.');
 }

 /** Razorpay's payment window on this page. The hosted link stays as a fallback. */
 async function pay(d:Data){
  const b=d.billing;if(!d.config.keyId||!b?.subscriptionId)return;
  setError('');setNotice('');
  try{
   await openCheckout({
    keyId:d.config.keyId,
    subscriptionId:b.subscriptionId,
    description:tierName(b.tier)+' plan for '+store.profile.name,
    onPaid:async proof=>{
     setBusy(true);
     setFlow({stage:'verifying',billing:b,countdown:4});
     try{
      const next=await api<Data>(path+'/verify-payment','POST',proof);
      await pollUntilActive(next);
     }catch(e){
      const msg=message(e);
      setFlow(null);
      setError(msg);
      toast.error(msg,'Payment verification failed');
     }finally{setBusy(false)}
    },
    onFailed:reason=>{
     const msg='Payment failed: '+reason;
     setError(msg);
     toast.error(msg);
    },
    onClosed:()=>{
     const msg='Payment was not completed. You can try again anytime.';
     setNotice(msg);
     toast.info(msg);
    }
   });
  }catch(e){
   const msg=message(e);setError(msg);toast.error(msg);
  }
 }

 async function action(act:'create'|'refresh'|'cancel'|'change-plan',choice?:{tier:TierId;plan:Cycle;amount:number}){
  setBusy(true);setError('');setNotice('');
  try{
   const next=await api<Data>(path+'/'+act,'POST',choice??{});
   setData(next);
   if(act==='create'){
    toast.success('Subscription created. Complete payment in Razorpay.');
    void pay(next);
   }else if(act==='change-plan'){
    const msg='Plan change scheduled for the end of your current billing cycle.';
    setNotice(msg);toast.success(msg);
   }else if(act==='refresh'){
    const msg=next.billing?.active?'Subscription is active!':'Subscription status refreshed.';
    setNotice(msg);toast.success(msg);
    if(next.billing?.active)await onStoreUpdated?.();
   }else if(act==='cancel'){
    const msg='Subscription cancellation updated.';
    setNotice(msg);toast.info(msg);
   }
   try{setHistory(await api<Event[]>(path+'/history'))}catch{/* ignore */}
  }catch(e){
   const msg=message(e);setError(msg);toast.error(msg);
   try{setData(await api<Data>(path))}catch{/* retain the last known status */}
  }finally{setBusy(false)}
 }

 if(loading)return <Loader label="Loading subscription…"/>;
 if(!data)return <div className="card"><p role="alert">{error||'Subscription details unavailable.'}</p><button className="btn secondary spaced" onClick={load}>Retry</button></div>;
 const {billing:b,config:c,grant}=data,terminal=b&&['cancelled','expired','completed'].includes(b.status),canCreate=c.enabled&&(!b||(terminal&&!b.active)),canCancel=b&&!terminal&&!b.cancelRequested&&!['creating','uncertain'].includes(b.status),live=c.enabled&&b&&!terminal&&!b.cancelRequested&&!['creating','uncertain','created'].includes(b.status),canSwitch=live&&b.canSwitch!==false;

 return <div className="form-stack">
 {error&&<div className="notice error" role="alert"><AlertCircle size={18}/>{error}</div>}
 {notice&&<div className="notice success" role="status"><Check size={18}/>{notice}</div>}
 {!c.required&&<div className="notice success" role="status"><Check size={18}/> Free launch period: you can publish with any design without paying.{c.enabled?' A plan is optional for now.':' Online payment is not open yet.'}</div>}
 {c.enabled&&c.testMode&&<div className="notice warning">Razorpay test mode — no live payment is collected.</div>}
 {b?.active&&!store.published&&<div className="notice success" role="status"><Check size={18}/> Next step: open {nextLabel} to customize and publish your website.{onGoPublish&&<button type="button" className="btn primary btn-sm" style={{marginLeft:'auto'}} onClick={onGoPublish}>Open {nextLabel} <ArrowRight size={14}/></button>}</div>}
 {grant&&<div className="notice success"><Check size={18}/> Urbexon has given this pharmacy the {tierName(grant.tier)} plan free until {dateLabel(grant.until)}. You do not need to pay for it.</div>}
 {b?.accessState==='grace'&&<div className="notice warning"><Clock size={18}/> Your paid term ended. Grace period active{b.graceEndsAt?' until '+dateLabel(b.graceEndsAt):''} ({b.daysRemaining??0} day(s) left). Renew to keep uninterrupted access.</div>}
 {b?.accessState==='expired'&&<div className="notice error"><AlertCircle size={18}/> Your subscription and grace period have expired.{c.autoUnpublish?' Your public website is hidden until renewed.':' Renew soon to avoid interruption.'}</div>}
 <section className="card"><div className="card-head"><div><h2>Subscription status</h2><p>Website hosting and management for {store.profile.name}.</p></div><CreditCard size={22}/></div>
 <div className="billing-status"><div><span className={'status '+(b?.active?'live':'draft')}><span/>{b?label(b.status):'No subscription'}</span>{b&&<p className="tiny">{tierName(b.tier)||'Website'} plan, {b.plan==='annual'?'yearly':'monthly'}{b.amount?' at '+money(b.amount):''}</p>}<h3>{b?.active?'Paid access available'+(b.daysRemaining?' ('+b.daysRemaining+'d left)':''):b?.accessState==='grace'?'Grace period active':b?'No current paid term':'Choose a subscription'}</h3><p>{b?.paidUntil?'Paid through '+dateLabel(b.paidUntil):'A paid term begins only after a verified charge.'}</p></div><div className="actions">{b&&<button className="btn secondary" disabled={busy||!c.enabled} onClick={()=>void action('refresh')}><RefreshCw size={16}/> Refresh status</button>}</div></div>
 {b?.pendingPlan&&<div className="notice"><ArrowLeftRight size={18}/> Switch to <strong>{tierName(b.pendingTier)} {b.pendingPlan==='annual'?'yearly':'monthly'}</strong> plan scheduled{b.pendingPlanEffectiveAt?' for '+dateLabel(b.pendingPlanEffectiveAt):' at cycle end'}.</div>}
 {b?.cancelRequested&&<div className="notice warning">Cancellation requested. The paid term remains available until its end.</div>}
 {b?.status==='created'&&<p className="tiny muted spaced">To choose a different plan, cancel this subscription first.</p>}
 {live&&b.canSwitch===false&&<div className="notice"><ArrowLeftRight size={18}/> You pay by UPI or bank autopay, which cannot be switched. To change plans, cancel the renewal and choose the new plan after your paid term ends.</div>}
 {b?.status==='created'&&b.checkoutUrl&&<div className="notice"><Clock size={18}/><div><strong>Complete authorisation on Razorpay.</strong><p>After payment completes, this page verifies and activates your plan automatically.</p></div></div>}
 {b?.status==='created'&&b.subscriptionId&&c.keyId&&<div className="actions spaced"><button type="button" className="btn primary" disabled={busy} onClick={()=>void pay(data)}>Pay now</button></div>}
 {b?.status==='created'&&b.checkoutUrl&&<a className="btn secondary" href={b.checkoutUrl} target="_blank" rel="noopener noreferrer">Open Razorpay payment page <ExternalLink size={16}/></a>}
 {b&&['creating','uncertain'].includes(b.status)&&<div className="notice warning">Payment creation must be reconciled. Do not start a duplicate subscription. Contact Urbexon support if the status remains unchanged.</div>}
 {b?.status==='created'&&!b.checkoutUrl&&<div className="notice warning">The payment link is unavailable. Refresh or contact support.</div>}
 {canCancel&&<div className="actions spaced"><button className="btn secondary" disabled={busy} onClick={()=>setConfirmModal({
  title:b.active?'Cancel auto-renewal?':'Cancel authorisation?',
  body:b.active?'Your paid access remains active until the end of the current billing cycle, and will not renew after that.':'This pending Razorpay authorisation will be cancelled so you can choose a different plan.',
  confirmLabel:'Confirm cancellation',
  danger:true,
  onConfirm:()=>{setConfirmModal(null);void action('cancel')}
 })}>Cancel subscription</button></div>}
 </section>

 <Invoices path={path} refreshKey={(b?.paidUntil??'')+':'+(b?.paidCount??0)}/>

 <section className="card"><div className="card-head"><div><h2>Website plans</h2><p>One subscription per pharmacy website. Your chosen design is applied automatically after payment.</p></div></div>
 <div className="cycle-row">
  <div className="cycle-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={cycle==='monthly'} onClick={()=>setCycle('monthly')}>Monthly</button><button type="button" aria-pressed={cycle==='annual'} onClick={()=>setCycle('annual')}>Yearly</button></div>
  {cycle==='annual'&&<span className="cycle-save-pill"><Sparkles size={13}/> Annual savings applied</span>}
 </div>
 <p className="tiny muted spaced">By subscribing you accept the <a className="text-link" href="/terms" target="_blank">Terms</a> and the <a className="text-link" href="/refund-policy" target="_blank">refund and cancellation policy</a>.</p>
 <div className="billing-plans three bp-visual">{(c.tiers??[]).map((t:Tier)=>{const amount=t[cycle],period=cycle==='monthly'?'month':'year',current=b?.tier===t.id&&b.plan===cycle,scheduled=b?.pendingTier===t.id&&b.pendingPlan===cycle,name=t.name+' '+(cycle==='monthly'?'monthly':'yearly'),choice={tier:t.id,plan:cycle,amount},isRec=t.id==='premium';return <div className={'plan bp-card '+(isRec?'recommended ':'')+(current&&b?.active?'is-current':'')} key={t.id}>
  <div className="bp-shot">
   <img src={'/templates/'+t.id+'.webp'} alt={t.name+' template preview'} loading="lazy"/>
   {current&&b?.active?<span className="bp-badge active">Current plan</span>:isRec?<span className="bp-badge rec">Recommended</span>:null}
  </div>
  <div className="bp-body">
   <span className={'bp-kicker '+t.id}>{tierBadge(t.id)}</span>
   <h3>{t.name}</h3>
   <p className="bp-tagline">{tierTagline(t.id)}</p>
   <div className="plan-price">{money(amount)} <small>/{period}</small></div>
   <p className="bp-subnote">{cycle==='annual'&&yearlySaving(t)>0?'Save '+money(yearlySaving(t))+'/yr · ':'Renews automatically · '}{c.gstPercent?'Incl. '+c.gstPercent+'% GST':'Cancel anytime'}</p>
   <ul>{tierPoints(t).slice(0,5).map(x=><li key={x}><Check size={14}/> {x}</li>)}</ul>
   <div className="bp-actions">
    <a className="btn secondary full" href={'/p/demo?preview='+t.id} target="_blank" rel="noopener noreferrer"><Eye size={15}/> Live demo</a>
    {canSwitch&&(!current||b?.pendingPlan)?<button className="btn primary full" disabled={busy||scheduled} onClick={()=>setConfirmModal({
     title:current?'Keep current plan?':'Switch to '+name+'?',
     body:current?'This cancels your scheduled plan change and keeps '+name+'.':'Switch to '+name+' ('+money(amount)+' per '+period+') at the end of your current billing cycle.',
     confirmLabel:current?'Keep plan':'Schedule switch',
     onConfirm:()=>{setConfirmModal(null);void action('change-plan',choice)}
    })}>{scheduled?'Scheduled':current?'Keep this plan':'Switch to '+name}</button>:<button className={'btn full '+(isRec?'primary':'secondary')} disabled={busy||!canCreate} onClick={()=>setConfirmModal({
     title:'Start '+name+' plan',
     body:'Start '+name+' at '+money(amount)+' per '+period+' for '+store.profile.name+'? Razorpay checkout will open next so you can authorise the payment.',
     confirmLabel:'Continue to payment',
     onConfirm:()=>{setConfirmModal(null);void action('create',choice)}
    })}>{!c.enabled?'Coming soon':busy?'Please wait…':current&&!canCreate?(b?.status==='created'?'Payment pending':'Current plan'):'Choose '+t.name}</button>}
   </div>
  </div>
 </div>})}</div>
 <p className="tiny muted spaced">{c.required?'A paid subscription is required to publish or update a website.':'No plan is needed to publish during the launch period.'}{typeof c.graceDays==='number'&&c.graceDays>0?' Grace period: '+c.graceDays+' day(s) after expiry.':''}{c.autoUnpublish?' Expired stores are hidden after the grace period.':' Existing published statutory information stays visible during billing interruptions.'}</p>
 {(c.tiers??[]).length>0&&<div className="bp-compare">
  <h3>Compare all 3 plans side by side</h3>
  <div className="table-wrap">
   <table className="bp-compare-table">
    <thead><tr><th>Feature</th>{(c.tiers??[]).map(t=><th key={t.id} className={t.id==='premium'?'rec-col':''}><strong>{t.name}</strong><span>{money(t[cycle])}/{cycle==='monthly'?'mo':'yr'}</span></th>)}</tr></thead>
    <tbody>
     {compareRows(c.tiers??[]).map(row=><tr key={row.label}><td>{row.label}</td>{row.vals.map((on,i)=><td key={i} className={(c.tiers??[])[i]?.id==='premium'?'rec-col':''}>{on?<span className="bp-yes" aria-label="Included"><Check size={15}/></span>:<span className="bp-no" aria-label="Not included">—</span>}</td>)}</tr>)}
    </tbody>
   </table>
  </div>
 </div>}
 </section>

 <section className="card"><div className="card-head"><div><h2>Recent billing activity</h2><p>Verified gateway notification history.</p></div></div>{!history.length?<p className="muted">No verified payment notifications yet.</p>:<div className="table-wrap"><table><thead><tr><th>Event</th><th>Status</th><th>Outcome</th><th>Received</th><th>Paid through</th></tr></thead><tbody>{history.map((e,i)=><tr key={e.createdAt+i}><td>{e.event.replace('subscription.','').replaceAll('_',' ')}</td><td>{label(e.status)}</td><td>{e.outcome==='failed'?'Failed':'Processed'}{e.error?<small className="table-secondary">{e.error}</small>:null}</td><td>{dateLabel(e.createdAt)}</td><td>{dateLabel(e.paidUntil)}</td></tr>)}</tbody></table></div>}</section>

 {confirmModal&&<div className="ux-modal-backdrop" role="dialog" aria-modal="true" aria-label={confirmModal.title} onClick={e=>{if(e.target===e.currentTarget)setConfirmModal(null)}}>
  <div className="ux-modal">
   <div className="ux-modal-head"><h3>{confirmModal.title}</h3><button type="button" className="icon-btn" aria-label="Close" onClick={()=>setConfirmModal(null)}><X size={18}/></button></div>
   <div className="ux-modal-body"><p>{confirmModal.body}</p></div>
   <div className="ux-modal-foot">
    <button type="button" className="btn secondary" onClick={()=>setConfirmModal(null)}>Cancel</button>
    <button type="button" className={'btn '+(confirmModal.danger?'danger':'primary')} onClick={confirmModal.onConfirm}>{confirmModal.confirmLabel}</button>
   </div>
  </div>
 </div>}

 {flow&&<div className="ux-modal-backdrop" role="dialog" aria-modal="true" aria-label="Subscription activation">
  <div className="ux-modal ux-flow-modal">
   {flow.stage==='verifying'&&<>
    <div className="ux-flow-icon verifying"><RefreshCw size={28} className="spin"/></div>
    <h3>Verifying your payment…</h3>
    <p className="muted">Confirming with Razorpay and applying your plan automatically. This usually takes just a few seconds.</p>
   </>}
   {flow.stage==='pending'&&<>
    <div className="ux-flow-icon pending"><Clock size={28}/></div>
    <h3>Payment received</h3>
    <p className="muted">Bank confirmation can take a minute. Your plan and invoice will appear automatically once verified.</p>
    <div className="ux-modal-foot center">
     <button type="button" className="btn secondary" onClick={()=>setFlow(null)}>Close</button>
     <button type="button" className="btn primary" onClick={()=>{setFlow(null);void action('refresh')}}><RefreshCw size={15}/> Refresh status</button>
    </div>
   </>}
   {flow.stage==='active'&&<>
    <div className="ux-flow-icon active"><Sparkles size={28}/></div>
    <h3>{tierName(flow.billing?.tier)} Plan Activated!</h3>
    <p className="muted">Your {tierName(flow.billing?.tier)||'selected'} template has been automatically applied to <strong>{store.profile.name}</strong>{flow.billing?.paidUntil?' · Valid until '+dateLabel(flow.billing.paidUntil):''}.</p>
    {flow.invoice&&<div className="ux-flow-invoice">
     <div><strong>Invoice {flow.invoice.number}</strong><small>{flow.invoice.emailedAt?'Sent to your email':'Available to download'}</small></div>
     <button type="button" className="btn secondary btn-sm" onClick={()=>{downloadInvoiceHtml(flow.invoice!);toast.success('Invoice '+flow.invoice!.number+' downloaded.')}}><Download size={14}/> Download</button>
    </div>}
    {onGoPublish&&<div className="ux-flow-countdown">
     <span>Opening <strong>{nextLabel}</strong> in {flow.countdown}s…</span>
     <div className="ux-flow-bar"><i style={{width:((4-flow.countdown)/4*100)+'%'}}/></div>
    </div>}
    <div className="ux-modal-foot center">
     <button type="button" className="btn secondary" onClick={()=>setFlow(null)}>Stay on Subscription</button>
     {onGoPublish&&<button type="button" className="btn primary" onClick={()=>{setFlow(null);onGoPublish()}}>Open {nextLabel} <ArrowRight size={15}/></button>}
    </div>
   </>}
  </div>
 </div>}
 </div>;
}

import Loader from './Loader';
import {useEffect,useState} from 'react';
import {CreditCard,RefreshCw,ExternalLink,AlertCircle,Check,Clock,ArrowLeftRight} from 'lucide-react';
import {api} from './api';
import {dateLabel,type BillingConfig,type Cycle,type Store,type Tier,type TierId} from './types';
import Invoices from './Invoices';
import {openCheckout} from './checkout';
import {money,tierPoints,yearlySaving} from './plans';
type Billing={tier:TierId|null;amount:number|null;pendingTier?:TierId|null;plan:'monthly'|'annual';pendingPlan?:('monthly'|'annual')|null;pendingPlanEffectiveAt?:string|null;status:string;paidUntil:string|null;paidCount:number;cancelRequested:boolean;checkoutUrl:string|null;active:boolean;canSwitch?:boolean;subscriptionId?:string|null;accessState?:'none'|'active'|'grace'|'expired';daysRemaining?:number;graceEndsAt?:string|null;updatedAt:string};
type Data={config:BillingConfig;billing:Billing|null;grant?:{tier:TierId;until:string}|null};
type Event={event:string;status:string;paidUntil:string|null;outcome?:'processed'|'failed';error?:string;createdAt:string};
const labels:Record<string,string>={creating:'Creating subscription',uncertain:'Verification required',created:'Awaiting authorisation',authenticated:'Mandate authorised',active:'Active',pending:'Payment pending',halted:'Payment halted',paused:'Paused',cancelled:'Cancelled',completed:'Completed',expired:'Expired'};
const label=(value:string)=>labels[value]||value;
const tierName=(id?:string|null)=>id?id.replace(/^./,c=>c.toUpperCase()):'';
export default function BillingPanel({store}:{store:Store}){
 const [data,setData]=useState<Data|null>(null),[history,setHistory]=useState<Event[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[cycle,setCycle]=useState<Cycle>('monthly');
 const path='/stores/'+store.id+'/billing';
 const message=(e:unknown)=>e instanceof Error?e.message:'Something went wrong.';
 async function load(){setLoading(true);setError('');try{const [b,h]=await Promise.all([api<Data>(path),api<Event[]>(path+'/history')]);setData(b);setHistory(h)}catch(e){setError(message(e))}finally{setLoading(false)}}
 useEffect(()=>{void load()},[store.id]);
 /** Razorpay's payment window on this page. The hosted link stays as a fallback. */
 async function pay(d:Data){
  const b=d.billing;if(!d.config.keyId||!b?.subscriptionId)return;
  setError('');setNotice('');
  try{
   await openCheckout({keyId:d.config.keyId,subscriptionId:b.subscriptionId,description:tierName(b.tier)+' plan for '+store.profile.name,
    onPaid:async proof=>{setBusy(true);try{const next=await api<Data>(path+'/verify-payment','POST',proof);setData(next);setNotice(next.billing?.active?'Payment received. Your plan is active.':'Payment received. Activation can take a minute; then press Refresh status.')}catch(e){setError(message(e))}finally{setBusy(false)}},
    onFailed:reason=>setError('Payment failed: '+reason),
    onClosed:()=>setNotice('Payment was not completed. You can try again.')});
  }catch(e){setError(message(e))}
 }
 async function action(act:'create'|'refresh'|'cancel'|'change-plan',choice?:{tier:TierId;plan:Cycle;amount:number}){setBusy(true);setError('');setNotice('');try{const next=await api<Data>(path+'/'+act,'POST',choice??{});setData(next);if(act==='create')void pay(next);setHistory(await api<Event[]>(path+'/history'));if(act==='change-plan')setNotice('Plan change scheduled for the end of the current billing cycle.');if(act==='refresh')setNotice('Subscription status refreshed.')}catch(e){setError(message(e));try{setData(await api<Data>(path))}catch{/* retain the last known status */}}finally{setBusy(false)}}
 if(loading)return <Loader label="Loading subscription…"/>;
 if(!data)return <div className="card"><p role="alert">{error||'Subscription details unavailable.'}</p><button className="btn secondary spaced" onClick={load}>Retry</button></div>;
 const {billing:b,config:c,grant}=data,terminal=b&&['cancelled','expired','completed'].includes(b.status),canCreate=c.enabled&&(!b||(terminal&&!b.active)),canCancel=b&&!terminal&&!b.cancelRequested&&!['creating','uncertain'].includes(b.status),live=c.enabled&&b&&!terminal&&!b.cancelRequested&& !['creating','uncertain','created'].includes(b.status),canSwitch=live&&b.canSwitch!==false;
 return <div className="form-stack">
 {error&&<div className="notice error" role="alert"><AlertCircle size={18}/>{error}</div>}
 {notice&&<div className="notice success" role="status"><Check size={18}/>{notice}</div>}
 {!c.required&&<div className="notice success" role="status"><Check size={18}/> Free launch period: you can publish with any design without paying.{c.enabled?' A plan is optional for now.':' Online payment is not open yet.'}</div>}
 {c.enabled&&c.testMode&&<div className="notice warning">Razorpay test mode — no live payment is collected.</div>}
 {b?.active&&!store.published&&<div className="notice success" role="status"><Check size={18}/> Next step: open Website &amp; QR and press Publish website.</div>}
 {grant&&<div className="notice success"><Check size={18}/> Urbexon has given this pharmacy the {tierName(grant.tier)} plan free until {dateLabel(grant.until)}. You do not need to pay for it.</div>}
 {b?.accessState==='grace'&&<div className="notice warning"><Clock size={18}/> Your paid term ended. Grace period active{b.graceEndsAt?' until '+dateLabel(b.graceEndsAt):''} ({b.daysRemaining??0} day(s) left). Renew to keep uninterrupted access.</div>}
 {b?.accessState==='expired'&&<div className="notice error"><AlertCircle size={18}/> Your subscription and grace period have expired.{c.autoUnpublish?' Your public website is hidden until renewed.':' Renew soon to avoid interruption.'}</div>}
 <section className="card"><div className="card-head"><div><h2>Subscription status</h2><p>Website hosting and management for {store.profile.name}.</p></div><CreditCard size={22}/></div>
 <div className="billing-status"><div><span className={'status '+(b?.active?'live':b?.accessState==='grace'?'draft':'draft')}><span/>{b?label(b.status):'No subscription'}</span>{b&&<p className="tiny">{tierName(b.tier)||'Website'} plan, {b.plan==='annual'?'yearly':'monthly'}{b.amount?' at '+money(b.amount):''}</p>}<h3>{b?.active?'Paid access available'+(b.daysRemaining?' ('+b.daysRemaining+'d left)':''):b?.accessState==='grace'?'Grace period active':b?'No current paid term':'Choose a subscription'}</h3><p>{b?.paidUntil?'Paid through '+dateLabel(b.paidUntil):'A paid term begins only after a verified charge.'}</p></div><div className="actions">{b&&<button className="btn secondary" disabled={busy||!c.enabled} onClick={()=>void action('refresh')}><RefreshCw size={16}/> Refresh status</button>}</div></div>
 {b?.pendingPlan&&<div className="notice"><ArrowLeftRight size={18}/> Switch to <strong>{tierName(b.pendingTier)} {b.pendingPlan==='annual'?'yearly':'monthly'}</strong> plan scheduled{b.pendingPlanEffectiveAt?' for '+dateLabel(b.pendingPlanEffectiveAt):' at cycle end'}.</div>}
 {b?.cancelRequested&&<div className="notice warning">Cancellation requested. The paid term remains available until its end.</div>}
 {b?.status==='created'&&<p className="tiny muted spaced">To choose a different plan, cancel this subscription first.</p>}
 {live&&b.canSwitch===false&&<div className="notice"><ArrowLeftRight size={18}/> You pay by UPI or bank autopay, which cannot be switched. To change plans, cancel the renewal and choose the new plan after your paid term ends.</div>}
 {b?.status==='created'&&b.checkoutUrl&&<div className="notice"><Clock size={18}/><div><strong>Complete authorisation on Razorpay.</strong><p>After returning, refresh your status. This screen never marks a payment successful without provider verification.</p></div></div>}
 {b?.status==='created'&&b.subscriptionId&&c.keyId&&<div className="actions spaced"><button type="button" className="btn primary" disabled={busy} onClick={()=>void pay(data)}>Pay now</button></div>}
 {b?.status==='created'&&b.checkoutUrl&&<a className="btn secondary" href={b.checkoutUrl} target="_blank" rel="noopener noreferrer">Open Razorpay payment page <ExternalLink size={16}/></a>}
 {b&&['creating','uncertain'].includes(b.status)&&<div className="notice warning">Payment creation must be reconciled. Do not start a duplicate subscription. Contact Urbexon support if the status remains unchanged.</div>}
 {b?.status==='created'&&!b.checkoutUrl&&<div className="notice warning">The payment link is unavailable. Refresh or contact support.</div>}
 {canCancel&&<div className="actions spaced"><button className="btn secondary" disabled={busy} onClick={()=>{if(window.confirm(b.active?'Cancel renewal after your current paid billing cycle?':'Cancel this subscription authorisation?'))void action('cancel')}}>Cancel subscription</button></div>}
 </section>
 <Invoices path={path} refreshKey={(b?.paidUntil??"")+":"+(b?.paidCount??0)}/>
 <section className="card"><div className="card-head"><div><h2>Website plans</h2><p>One subscription per pharmacy website. No medicine transactions are processed.</p></div></div>
 <div className="cycle-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={cycle==='monthly'} onClick={()=>setCycle('monthly')}>Monthly</button><button type="button" aria-pressed={cycle==='annual'} onClick={()=>setCycle('annual')}>Yearly</button></div>
 <p className="tiny muted spaced">By subscribing you accept the <a className="text-link" href="/terms" target="_blank">Terms</a> and the <a className="text-link" href="/refund-policy" target="_blank">refund and cancellation policy</a>.</p>
 <div className="billing-plans three">{(c.tiers??[]).map((t:Tier)=>{const amount=t[cycle],period=cycle==='monthly'?'month':'year',current=b?.tier===t.id&&b.plan===cycle,scheduled=b?.pendingTier===t.id&&b.pendingPlan===cycle,name=t.name+' '+(cycle==='monthly'?'monthly':'yearly'),choice={tier:t.id,plan:cycle,amount};return <div className="plan" key={t.id}><h3>{t.name}</h3><div className="plan-price">{money(amount)} <small>/{period}</small></div><p>{cycle==='annual'&&yearlySaving(t)>0?'Save '+money(yearlySaving(t))+' a year. ':''}Renews automatically until you cancel.{c.gstPercent?' Includes '+c.gstPercent+'% GST.':''}</p><ul>{tierPoints(t).map(x=><li key={x}><Check size={15}/> {x}</li>)}</ul>
 {canSwitch&&(!current||b?.pendingPlan)?<button className="btn secondary" disabled={busy||scheduled} onClick={()=>{if(window.confirm(current?'Stay on '+name+' and cancel the scheduled change?':'Switch to '+name+' ('+money(amount)+' per '+period+') at the end of your current billing cycle?'))void action('change-plan',choice)}}>{scheduled?'Scheduled':current?'Keep this plan':'Switch to '+name}</button>:<button className={'btn '+(t.id==='premium'?'primary':'secondary')} disabled={busy||!canCreate} onClick={()=>{if(window.confirm('Start '+name+' at '+money(amount)+' per '+period+' for '+store.profile.name+'? Razorpay will ask for your authorisation.'))void action('create',choice)}}>{!c.enabled?'Coming soon':busy?'Please wait…':current&&!canCreate?(b?.status==='created'?'Payment pending':'Current plan'):'Choose '+t.name}</button>}</div>})}</div>
 <p className="tiny muted spaced">{c.required?'A paid subscription is required to publish or update a website.':'No plan is needed to publish during the launch period.'}{typeof c.graceDays==='number'&&c.graceDays>0?' Grace period: '+c.graceDays+' day(s) after expiry.':''}{c.autoUnpublish?' Expired stores are hidden after the grace period.':' Existing published statutory information stays visible during billing interruptions.'}</p></section>
 <section className="card"><div className="card-head"><div><h2>Recent billing activity</h2><p>Verified gateway notification history.</p></div></div>{!history.length?<p className="muted">No verified payment notifications yet.</p>:<div className="table-wrap"><table><thead><tr><th>Event</th><th>Status</th><th>Outcome</th><th>Received</th><th>Paid through</th></tr></thead><tbody>{history.map((e,i)=><tr key={e.createdAt+i}><td>{e.event.replace('subscription.','').replaceAll('_',' ')}</td><td>{label(e.status)}</td><td>{e.outcome==='failed'?'Failed':'Processed'}{e.error?<small className="table-secondary">{e.error}</small>:null}</td><td>{dateLabel(e.createdAt)}</td><td>{dateLabel(e.paidUntil)}</td></tr>)}</tbody></table></div>}</section></div>
}

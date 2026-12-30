import {useState,type ReactNode} from 'react';
import {HelpDialog} from './HelpDesk';
import Logo from './Logo';
import {runtime} from './types';

export const legalLinks=[['terms','Terms of service'],['privacy','Privacy policy'],['refund-policy','Refunds and cancellation'],['contact','Contact us']] as const;
export type LegalPage=typeof legalLinks[number][0];
export const legalPage=(path:string):LegalPage|null=>legalLinks.find(([id])=>path.replace(/\/+$/,'')==='/'+id)?.[0]??null;
const updated='30 December 2026';

function Part({title,children}:{title:string;children:ReactNode}){return <><h2>{title}</h2>{children}</>}

export default function LegalPages({page}:{page:LegalPage}){
 const [help,setHelp]=useState(false);
 const company=runtime.legalName||'Urbexon Software Solutions LLP',phone=runtime.supportPhone,email=runtime.supportEmail,address=runtime.businessAddress;
 const grace=runtime.billing?.graceDays??7,hides=runtime.billing?.autoUnpublish;
 const reach=<a href="/contact">contact us</a>;
 const body:Record<LegalPage,ReactNode>={
  terms:<>
   <p>Urbexon Pharmacy is operated by {company}. By creating an account or subscribing you agree to these terms.</p>
   <Part title="The service"><p>We provide a website for a pharmacy showing its details, licence and pharmacist information and medicine stock. We do not sell, prescribe, store or deliver medicines, and the website does not take medicine orders or payments.</p></Part>
   <Part title="Your responsibility"><p>You must hold the licences your pharmacy needs. You are responsible for keeping your details, stock, prices, offers and opening hours correct, for having permission to publish every name and photo, and for following the laws that apply to pharmacies, including rules on medicine advertising.</p></Part>
   <Part title="Subscriptions"><p>Paid plans are billed in advance, monthly or yearly, through Razorpay and renew automatically until you cancel. A new price applies to new subscriptions and plan changes, not to the price you already agreed to. See our <a href="/refund-policy">refund and cancellation policy</a>.</p>
    <p>If a paid term ends without renewal, paid features stop. After a grace period of {grace} days your custom domain stops working{hides?' and your website is hidden until you renew':''}.</p></Part>
   <Part title="Custom domains"><p>You buy and renew your domain with your own domain seller and remain its owner. You must be able to prove control of it before we connect it.</p></Part>
   <Part title="Suspension"><p>We may hide or suspend a website that appears unlawful, misleading or harmful, or whose licence details cannot be confirmed.</p></Part>
   <Part title="Availability and liability"><p>We work to keep the service running but do not promise it will never be interrupted. To the extent the law allows, our total liability is limited to what you paid us in the three months before the claim.</p></Part>
   <Part title="Changes and law"><p>We may update these terms and will show the new date here. Indian law applies. Questions: {reach}.</p></Part>
  </>,
  privacy:<>
   <p>This explains what {company} collects through Urbexon Pharmacy and why.</p>
   <Part title="Pharmacy owners"><p>Your name, email and a protected (hashed) form of your password, to run your account. If you use Google sign-in, which runs on Google Firebase, Google gives us your name, email and account ID. Pharmacy details you enter, such as address, phone, licence, pharmacist name, registration number, photo and stock. These are shown publicly on your website when you publish it.</p></Part>
   <Part title="Website visitors"><p>We count daily page views, QR scans and taps on call, WhatsApp and directions, without recording who the visitor is. If you ask to be told when a medicine is back in stock, your mobile number and name (if given) go to that pharmacy and are deleted after 90 days. If you ask us to call you back, we keep your name and number to make that call.</p></Part>
   <Part title="Cookies"><p>One sign-in cookie keeps owners logged in for up to 7 days. We do not use advertising cookies.</p></Part>
   <Part title="Who processes data for us"><p>Our hosting, database and image storage providers, and Razorpay for payments. Card, UPI and bank details are entered on Razorpay and never reach our servers. A pharmacy website can also load a Google map and web fonts, which are provided by Google. We do not sell personal data.</p></Part>
   <Part title="Your choices"><p>To see, correct or delete your data, {reach}. We may keep billing records for as long as tax and accounting law requires.</p></Part>
  </>,
  'refund-policy':<>
   <p>This policy covers subscriptions for Urbexon Pharmacy, sold by {company}.</p>
   <Part title="Cancelling"><p>You can cancel any time from the Subscription screen in your dashboard. Renewal stops and your plan stays active until the end of the period you already paid for.</p></Part>
   <Part title="Refunds"><p>Payments for a period that has started are not refunded, in full or in part.</p>
    <p>If you were charged twice, charged after cancelling, or charged the wrong amount, tell us within 7 days and we will refund the extra amount to the original payment method, normally within 5 to 7 working days.</p></Part>
   <Part title="Changing plans"><p>A plan change takes effect at the end of your current billing period. A UPI or bank autopay subscription cannot be switched: cancel the renewal and choose the new plan when your paid period ends.</p></Part>
   <Part title="Delivery"><p>This is an online service. Nothing is shipped; paid features are available once Razorpay confirms your payment.</p></Part>
   <Part title="Help"><p>For any payment question, {reach}.</p></Part>
  </>,
  contact:<>
   <p>Urbexon Pharmacy is a service of {company}.</p>
   <dl className="lg-contact">
    {phone&&<><dt>Phone</dt><dd><a href={'tel:'+phone.replace(/[^\d+]/g,'')}>{phone}</a></dd></>}
    {email&&<><dt>Email</dt><dd><a href={'mailto:'+email}>{email}</a></dd></>}
    {address&&<><dt>Address</dt><dd>{address}</dd></>}
    <dt>Website</dt><dd><a href="https://software.urbexon.in/" target="_blank" rel="noopener noreferrer">software.urbexon.in</a></dd>
   </dl>
   <p>You can also leave your number and we will call you.</p>
   <button type="button" className="hd-submit lg-call" onClick={()=>setHelp(true)}>Request a call back</button>
  </>
 };
 const title=legalLinks.find(([id])=>id===page)![1];
 return <div className="lg-page">
  <header><a href="/" className="lg-brand"><Logo/></a></header>
  <main><h1>{title}</h1>{page!=='contact'&&<p className="tiny muted">Last updated {updated}</p>}{body[page]}</main>
  <footer>{legalLinks.map(([id,label])=><a key={id} href={'/'+id} aria-current={id===page?'page':undefined}>{label}</a>)}</footer>
  <HelpDialog open={help} onClose={()=>setHelp(false)}/>
 </div>;
}

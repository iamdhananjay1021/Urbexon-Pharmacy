import type {Brand,Mail} from './mail-core.js';

// HTTP APIs only: free hosting plans commonly block the SMTP ports.
const env=(name:string,fallback='')=>(process.env[name]??'').trim()||fallback;
// The sender's domain has to be verified in Resend.
const sender=()=>`${env('MAIL_FROM_NAME','Urbexon Pharmacy')} <${env('MAIL_FROM','no-reply@urbexon.in')}>`;
export const mailReady=()=>!!(env('RESEND_API_KEY')||env('MAIL_WEBHOOK_URL'));
export const brand=(origin:string):Brand=>({origin,company:env('BILLING_LEGAL_NAME','Urbexon Software Solutions LLP'),supportEmail:env('SUPPORT_EMAIL','urbexonsupport@gmail.com'),supportPhone:env('SUPPORT_PHONE'),address:env('BUSINESS_ADDRESS')});

/** Never throws: a failed email must not break signup or reveal whether an account exists. */
export async function sendMail(to:{email:string;name:string},mail:Mail,extra:Record<string,string>={}):Promise<boolean>{
 if(!mailReady())return false;
 try{
  const key=env('RESEND_API_KEY');
  const r=key
   ?await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({from:sender(),to:[to.email],reply_to:env('SUPPORT_EMAIL','urbexonsupport@gmail.com'),subject:mail.subject,html:mail.html,text:mail.text}),signal:AbortSignal.timeout(8000)})
   :await fetch(env('MAIL_WEBHOOK_URL'),{method:'POST',headers:{'Content-Type':'application/json',...(env('MAIL_WEBHOOK_SECRET')?{'X-Mail-Secret':env('MAIL_WEBHOOK_SECRET')}:{})},body:JSON.stringify({to:to.email,name:to.name,...mail,...extra}),signal:AbortSignal.timeout(8000)});
  if(!r.ok)console.error('Email was not accepted by the mail service: HTTP '+r.status+' '+(await r.text().catch(()=>'')).slice(0,200));
  return r.ok;
 }catch{console.error('Email could not be sent.');return false}
}

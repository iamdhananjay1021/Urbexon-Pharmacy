// Email layout and wording. No imports, so the tests can load it directly.
export type Brand={origin:string;company:string;supportEmail:string;supportPhone:string;address:string};
export type Mail={subject:string;html:string;text:string};

export const escapeHtml=(v:string)=>v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Anyone can type any name at signup, so a name that looks like a link is never repeated in our email. */
export const greetingName=(name:string)=>{const n=name.replace(/[\r\n\t]+/g,' ').trim().slice(0,60);return !n||/https?:|www\.|[/\\@<>]|\.[a-z]{2,}\b/i.test(n)?'there':n};

type Parts={subject:string;preview:string;title:string;name:string;lines:string[];button?:{label:string;url:string};steps?:string[];note?:string};

function layout(brand:Brand,p:Parts):Mail{
 const e=escapeHtml,font="font-family:Arial,'Helvetica Neue',Helvetica,sans-serif",hello='Hello '+greetingName(p.name)+',';
 const para=(t:string)=>`<p style="margin:0 0 14px;${font};font-size:15px;line-height:1.6;color:#3d4f48">${e(t)}</p>`;
 const steps=p.steps?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 18px">${p.steps.map((s,i)=>`<tr><td width="34" valign="top" style="padding:6px 0"><div style="width:24px;height:24px;border-radius:12px;background:#e8f3ed;color:#146447;text-align:center;line-height:24px;${font};font-size:13px;font-weight:bold">${i+1}</div></td><td style="padding:8px 0;${font};font-size:14px;line-height:1.5;color:#3d4f48">${e(s)}</td></tr>`).join('')}</table>`:'';
 const button=p.button?`<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td style="background:#176d59;border-radius:8px"><a href="${e(p.button.url)}" style="display:inline-block;padding:13px 26px;${font};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none">${e(p.button.label)}</a></td></tr></table><p style="margin:0 0 14px;${font};font-size:12px;line-height:1.5;color:#7a8881">If the button does not work, copy this link into your browser:<br><a href="${e(p.button.url)}" style="color:#176d59;word-break:break-all">${e(p.button.url)}</a></p>`:'';
 const contact=[brand.supportEmail,brand.supportPhone].filter(Boolean);
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#f2f5f4">
<div style="display:none;max-height:0;overflow:hidden">${e(p.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f4"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e1e8e5;border-radius:14px;overflow:hidden">
<tr><td style="height:5px;background:#176d59;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td align="center" style="padding:26px 30px 18px;border-bottom:1px solid #edf1ef"><img src="${e(brand.origin)}/brand/logo.png" alt="Urbexon Pharmacy" width="180" style="display:block;width:180px;max-width:70%;height:auto;border:0"></td></tr>
<tr><td style="padding:28px 30px 12px">
<h1 style="margin:0 0 16px;${font};font-size:21px;line-height:1.35;color:#10251d">${e(p.title)}</h1>
${para(hello)}${p.lines.map(para).join('')}${steps}${button}${p.note?`<p style="margin:0 0 14px;padding:12px 14px;background:#f6f8f7;border-radius:8px;${font};font-size:13px;line-height:1.55;color:#5c6d66">${e(p.note)}</p>`:''}
</td></tr>
<tr><td style="padding:6px 30px 24px;${font};font-size:13px;line-height:1.6;color:#5c6d66">Need help? ${brand.supportEmail?`Write to <a href="mailto:${e(brand.supportEmail)}" style="color:#176d59">${e(brand.supportEmail)}</a>`:'Contact support'}${brand.supportPhone?` or call ${e(brand.supportPhone)}`:''}.</td></tr>
<tr><td align="center" style="padding:18px 30px;background:#10251d;${font};font-size:12px;line-height:1.7;color:#b9cbc3"><strong style="color:#ffffff">Urbexon Pharmacy</strong><br>Managed by ${e(brand.company)}${brand.address?`<br>${e(brand.address)}`:''}<br><a href="${e(brand.origin)}" style="color:#8fd0b8">${e(brand.origin.replace(/^https?:\/\//,''))}</a></td></tr>
</table></td></tr></table></body></html>`;
 const text=[p.title,'',hello,'',...p.lines,...(p.steps?['',...p.steps.map((s,i)=>`${i+1}. ${s}`)]:[]),...(p.button?['',p.button.label+': '+p.button.url]:[]),...(p.note?['',p.note]:[]),'','Need help? '+contact.join(' | '),'Urbexon Pharmacy, managed by '+brand.company,...(brand.address?[brand.address]:[])].join('\n');
 return {subject:p.subject,html,text};
}

export const welcomeMail=(brand:Brand,name:string)=>layout(brand,{subject:'Welcome to Urbexon Pharmacy',preview:'Your account is ready. Set up your pharmacy website.',title:'Welcome to Urbexon Pharmacy',name,
 lines:['Your account is ready. You can now build a website for your medical store.'],
 steps:['Add your store, drug licence and pharmacist details.','Add your medicine stock.','Choose a design and a plan, then publish.','Print your counter QR code and place it at your shop.'],
 button:{label:'Open your dashboard',url:brand.origin},note:'If you did not create this account, you can ignore this email or write to us.'});

export const resetMail=(brand:Brand,name:string,url:string,minutes:number)=>layout(brand,{subject:'Reset your Urbexon Pharmacy password',preview:'Use this link to set a new password.',title:'Reset your password',name,
 lines:['We received a request to reset the password of your account.'],button:{label:'Set a new password',url},
 note:`This link works once and expires in ${minutes} minutes. If you did not ask for it, ignore this email. Your password stays the same.`});

export const passwordChangedMail=(brand:Brand,name:string)=>layout(brand,{subject:'Your Urbexon Pharmacy password was changed',preview:'Your password has been updated.',title:'Password changed',name,
 lines:['The password of your account was just changed, and all signed-in devices were signed out.'],button:{label:'Sign in',url:brand.origin+'/login'},
 note:'If this was not you, contact us immediately.'});

export const invoiceMail=(brand:Brand,name:string,inv:{number:string;issuedAt:string;description:string;totalPaise:number;taxablePaise:number;cgstPaise:number;sgstPaise:number;igstPaise:number;percent:number;reference:string;storeId?:string})=>{
 const fmt=(p:number)=>'INR '+(p/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const url=brand.origin+'/'+(inv.storeId?'?tab=Subscription&store='+encodeURIComponent(inv.storeId):'?tab=Subscription');
 const lines=[
  `Thank you for your payment. Your invoice ${inv.number} is ready.`,
  `Plan: ${inv.description}`,
  `Date: ${inv.issuedAt}`,
  ...(inv.percent>0?[
   `Taxable value: ${fmt(inv.taxablePaise)}`,
   ...(inv.igstPaise>0?[`IGST (${inv.percent}%): ${fmt(inv.igstPaise)}`]:[`CGST (${inv.percent/2}%): ${fmt(inv.cgstPaise)} · SGST (${inv.percent/2}%): ${fmt(inv.sgstPaise)}`])
  ]:[]),
  `Total paid: ${fmt(inv.totalPaise)}`,
  `Payment reference: ${inv.reference}`
 ];
 return layout(brand,{
  subject:`Invoice ${inv.number} — Urbexon Pharmacy`,
  preview:`Payment received (${fmt(inv.totalPaise)}). Invoice ${inv.number} is ready.`,
  title:`Payment received — Invoice ${inv.number}`,
  name,
  lines,
  button:{label:'View & download invoice',url},
  note:'You can view, download, or print this invoice anytime from your Profile / Subscription section in the dashboard.'
 });
};

export const otpMail=(brand:Brand,name:string,code:string,minutes=10)=>layout(brand,{
 subject:`${code} is your Urbexon Pharmacy verification code`,
 preview:`Your 6-digit verification code is ${code}. Valid for ${minutes} minutes.`,
 title:'Verify your email address',
 name,
 lines:[
  'Use the 6-digit verification code below to finish creating your Urbexon Pharmacy account:',
  `Verification code: ${code}`,
 ],
 note:`This code expires in ${minutes} minutes. Do not share it with anyone. If you did not try to sign up, you can safely ignore this email.`
});

export const reminderMail=(brand:Brand,name:string,opts:{subject:string;title:string;lines:string[];ctaLabel?:string;ctaUrl?:string;note?:string})=>layout(brand,{
 subject:opts.subject.slice(0,140),
 preview:opts.lines[0]?.slice(0,120)??opts.title,
 title:opts.title.slice(0,100),
 name,
 lines:opts.lines.slice(0,6),
 ...(opts.ctaLabel&&opts.ctaUrl?{button:{label:opts.ctaLabel,url:opts.ctaUrl}}:{}),
 note:opts.note??'You are receiving this email as a registered Urbexon Pharmacy store owner.'
});

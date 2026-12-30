import {parse} from 'tldts';
export type DnsRecord={type:'TXT'|'A'|'CNAME';name:string;value:string;purpose:string;optional?:boolean};
const opts={allowPrivateDomains:true};
export const registrable=(host:string)=>parse(host,opts).domain;
export const isApex=(host:string)=>registrable(host)===host;
/** Returns a bare hostname, or null when the input is not a public domain a customer could own. */
export function normalizeDomain(input:string,platformOrigin:string):string|null{
 const raw=input.trim().toLowerCase();
 if(!raw||raw.length>300||/[\s@\\]/.test(raw))return null;
 let host:string;
 try{const u=new URL(/^https?:\/\//.test(raw)?raw:'https://'+raw);if(u.port||u.username||u.password)return null;host=u.hostname.replace(/\.$/,'').replace(/^www\./,'')}catch{return null}
 const p=parse(host,opts);
 if(!p.domain||p.isIp||!p.isIcann||host.length>200||!host.split('.').every(l=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(l)))return null;
 // Never let a customer claim a hostname that belongs to this platform.
 if(p.domain===registrable(new URL(platformOrigin).hostname))return null;
 return host;
}
export const txtName=(host:string)=>'_urbexon.'+host;
export const txtValue=(token:string)=>'urbexon-verify='+token;
/** DNS panels expect names relative to the registered domain, with @ for the root. */
export function relativeName(host:string){const d=registrable(host);return !d||host===d?'@':host.slice(0,-(d.length+1))}
export const defaultTargets={ipv4:'76.76.21.21',cname:'cname.vercel-dns-0.com'};
export function dnsRecords(host:string,token:string,targets=defaultTargets,extra:DnsRecord[]=[]):DnsRecord[]{
 const apex=isApex(host);
 return [
  {type:'TXT',name:relativeName(txtName(host)),value:txtValue(token),purpose:'Proves you own the domain'},
  apex?{type:'A',name:'@',value:targets.ipv4,purpose:'Opens your website'}:{type:'CNAME',name:relativeName(host),value:targets.cname,purpose:'Opens your website'},
  ...(apex?[{type:'CNAME' as const,name:'www',value:targets.cname,purpose:'Sends www visitors to your website',optional:true}]:[]),
  ...extra
 ];
}

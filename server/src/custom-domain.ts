import {randomBytes} from 'node:crypto';
import {Resolver} from 'node:dns/promises';
import type {Request,Response} from 'express';
import mongoose from 'mongoose';
import {z} from 'zod';
import {Store} from './models.js';
import {customDomainAllowed} from './billing.js';
import {defaultTargets,dnsRecords,isApex,normalizeDomain,relativeName,txtName,txtValue,type DnsRecord} from './custom-domain-core.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const platformOrigin=process.env.APP_ORIGIN??'http://localhost:5173';
const vercel={token:(process.env.VERCEL_TOKEN??'').trim(),project:(process.env.VERCEL_PROJECT_ID??'').trim(),team:(process.env.VERCEL_TEAM_ID??'').trim()};
/** Without Vercel credentials an administrator adds the domain in Vercel and activates it. */
export const automaticDomains=!!(vercel.token&&vercel.project);

async function vercelApi(path:string,method='GET',body?:unknown):Promise<{status:number;data:any}>{
 const url=new URL('https://api.vercel.com'+path);if(vercel.team)url.searchParams.set('teamId',vercel.team);
 let r:globalThis.Response;
 try{r=await fetch(url,{method,headers:{Authorization:'Bearer '+vercel.token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)})}
 catch{throw fail(503,'Domain service is unavailable. Try again in a few minutes.')}
 return {status:r.status,data:await r.json().catch(()=>({}))};
}
const projectPath='/projects/'+encodeURIComponent(vercel.project)+'/domains';
const hostingError=(status:number,data:any)=>{console.error('Vercel domain request failed:',status,data?.error?.code??'');return fail(502,'Hosting could not connect this domain. Contact Urbexon support.')};
async function ensureOnVercel(name:string,redirect?:string){
 const added=await vercelApi('/v10'+projectPath,'POST',{name,...(redirect?{redirect,redirectStatusCode:308}:{})});
 if(added.status===200)return added.data;
 if(added.status===409){
  const existing=await vercelApi('/v9'+projectPath+'/'+encodeURIComponent(name));
  if(existing.status===200)return existing.data;
  throw fail(409,'This domain is connected to another Vercel project. Remove it there first.');
 }
 throw hostingError(added.status,added.data);
}
async function removeFromVercel(name:string){
 const r=await vercelApi('/v9'+projectPath+'/'+encodeURIComponent(name),'DELETE');
 if(r.status!==200&&r.status!==404)throw hostingError(r.status,r.data);
}
async function connectOnVercel(host:string){
 let d=await ensureOnVercel(host);
 if(isApex(host))await ensureOnVercel('www.'+host,host);
 if(d.verified!==true){const v=await vercelApi('/v9'+projectPath+'/'+encodeURIComponent(host)+'/verify','POST');if(v.status===200)d={...d,...v.data}}
 const c=await vercelApi('/v6/domains/'+encodeURIComponent(host)+'/config?projectIdOrName='+encodeURIComponent(vercel.project));
 if(c.status!==200)throw hostingError(c.status,c.data);
 const best=(list:any)=>Array.isArray(list)?[...list].sort((a,b)=>a.rank-b.rank)[0]?.value:undefined;
 const ip=best(c.data.recommendedIPv4),cname=best(c.data.recommendedCNAME);
 const targets={ipv4:(Array.isArray(ip)?ip[0]:ip)||defaultTargets.ipv4,cname:String(cname||defaultTargets.cname).replace(/\.$/,'')};
 const extra:DnsRecord[]=d.verified===true?[]:(d.verification??[]).filter((v:any)=>v?.type==='TXT').map((v:any)=>({type:'TXT',name:relativeName(String(v.domain)),value:String(v.value),purpose:'Moves the domain from another Vercel account'}));
 return {ready:d.verified===true&&c.data.misconfigured===false,targets,extra};
}
async function hasOwnershipRecord(host:string,token:string){
 const resolver=new Resolver({timeout:4000,tries:2});resolver.setServers(['1.1.1.1','8.8.8.8']);
 try{return (await resolver.resolveTxt(txtName(host))).some(parts=>parts.join('').trim()===txtValue(token))}
 catch(e:any){if(['ENOTFOUND','ENODATA'].includes(e?.code))return false;throw fail(503,'DNS lookup failed. Try again in a few minutes.')}
}

export type Owned={_id:mongoose.Types.ObjectId;customDomain?:any};
async function owned(req:Request,res:Response):Promise<Owned>{
 const id=String(req.params.id);if(!mongoose.isValidObjectId(id))throw fail(404,'Store not found.');
 const s=await Store.findOne({_id:id,owner:res.locals.user._id}).select('customDomain').lean();
 if(!s)throw fail(404,'Store not found.');return s as Owned;
}
export const domainView=async(id:mongoose.Types.ObjectId)=>reload(id);
const view=async(s:Owned)=>{const d=s.customDomain;return {automatic:automaticDomains,...await customDomainAllowed(s._id),domain:d?.host?{host:d.host,status:d.status,message:d.message??'',checkedAt:d.checkedAt??null,records:dnsRecords(d.host,d.token,d.targets??defaultTargets,d.extra??[])}:null}};
const reload=async(id:mongoose.Types.ObjectId)=>view(await Store.findById(id).select('customDomain').lean() as Owned);

export async function getDomain(req:Request,res:Response){res.json(await view(await owned(req,res)))}
export async function setDomain(req:Request,res:Response){
 const s=await owned(req,res),{domain}=z.object({domain:z.string().max(300)}).strict().parse(req.body);
 res.status(201).json(await addDomain(s,domain));
}
/** Shared by the owner and the super-admin; the second argument is the typed domain. */
export async function addDomain(s:Owned,domain:string){
 const access=await customDomainAllowed(s._id);if(!access.allowed)throw fail(402,access.reason);
 if(s.customDomain?.host)throw fail(409,'Remove the current domain before adding another.');
 const host=normalizeDomain(domain,platformOrigin);
 if(!host)throw fail(422,'Enter a domain you own, such as balajimedical.com.');
 if(await Store.exists({claimedDomain:host}))throw fail(409,'This domain is already connected to another pharmacy. Contact Urbexon support if you own it.');
 const r=await Store.updateOne({_id:s._id,'customDomain.host':{$exists:false}},{$set:{customDomain:{host,token:randomBytes(18).toString('hex'),status:'pending',message:'',checkedAt:null}}});
 if(!r.modifiedCount)throw fail(409,'The domain changed in another tab. Refresh and try again.');
 return reload(s._id);
}
export async function checkDomain(req:Request,res:Response){res.json(await verifyDomain(await owned(req,res)))}
export async function verifyDomain(s:Owned){
 const d=s.customDomain;if(!d?.host)throw fail(404,'Add a domain first.');
 const access=await customDomainAllowed(s._id);if(!access.allowed)throw fail(402,access.reason);
 const same={_id:s._id,'customDomain.host':d.host,'customDomain.token':d.token};
 const save=(set:Record<string,unknown>)=>Store.updateOne(same,{$set:{'customDomain.checkedAt':new Date(),...set}});
 if(!await hasOwnershipRecord(d.host,d.token)){
  // A working domain is not switched off because a TXT record was tidied away later.
  if(d.status==='pending')await save({'customDomain.message':'The TXT record was not found yet. DNS changes can take up to 48 hours.'});
  else await save({});
  if(d.status==='pending')return reload(s._id);
 }
 if(d.status==='pending'){
  try{const r=await save({claimedDomain:d.host,'customDomain.status':'verified','customDomain.message':'Ownership confirmed.'});if(!r.matchedCount)throw fail(409,'The domain changed in another tab. Refresh and try again.')}
  catch(e:any){if(e?.code===11000)throw fail(409,'This domain is already connected to another pharmacy. Contact Urbexon support.');throw e}
 }
 if(automaticDomains){
  const c=await connectOnVercel(d.host);
  await save({'customDomain.status':c.ready?'active':d.status==='active'?'active':'verified','customDomain.targets':c.targets,'customDomain.extra':c.extra,'customDomain.message':c.ready?'':c.extra.length?'Add the extra TXT record shown below, then check again.':'Ownership confirmed. The website record is not pointing here yet.'});
 }else if(d.status!=='active')await save({'customDomain.message':'Ownership confirmed. Urbexon will finish connecting your domain.'});
 return reload(s._id);
}
/** Clears hosting first, so a failure never leaves a domain attached without a record of it. */
export async function detachDomain(id:mongoose.Types.ObjectId,d:any,extraUpdate:Record<string,unknown>={}){
 if(automaticDomains&&d.status!=='pending'){if(isApex(d.host))await removeFromVercel('www.'+d.host);await removeFromVercel(d.host)}
 await Store.updateOne({_id:id,'customDomain.host':d.host},{$unset:{customDomain:1,claimedDomain:1},...extraUpdate});
}
export async function removeDomain(req:Request,res:Response){
 const s=await owned(req,res);if(s.customDomain?.host)await detachDomain(s._id,s.customDomain);
 res.json(await reload(s._id));
}
export async function slugForDomain(host:string){
 const s=await Store.findOne({claimedDomain:host,'customDomain.status':'active'}).select('slug').lean();
 // A super-admin "always off", or a paid term that has run out, also stops a connected domain.
 return s&&(await customDomainAllowed(s._id)).allowed?s.slug:null;
}
/** Hosts that serve the Urbexon app itself rather than a pharmacy. */
export function isPlatformHost(host:string){return host===new URL(platformOrigin).hostname||host==='localhost'||/^[\d.]+$/.test(host)||host.includes(':')||host.endsWith('.vercel.app')}

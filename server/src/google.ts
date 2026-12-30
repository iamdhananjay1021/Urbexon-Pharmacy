import {createPublicKey,verify,type JsonWebKey} from 'node:crypto';
import type {Request} from 'express';
import {z} from 'zod';
import {Session,User} from './models.js';
import {hashPassword,token} from './security.js';

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});
const env=(name:string)=>(process.env[name]??'').trim();
/** Firebase web settings are public; without them the Google button stays hidden. */
export function firebaseConfig(){
 const apiKey=env('FIREBASE_API_KEY'),projectId=env('FIREBASE_PROJECT_ID');
 return apiKey&&projectId?{apiKey,projectId,authDomain:env('FIREBASE_AUTH_DOMAIN')||projectId+'.firebaseapp.com',appId:env('FIREBASE_APP_ID')}:null;
}
type Claims={iss:string;aud:string;sub:string;exp:number;iat:number;email?:string;email_verified?:boolean;name?:string;firebase?:{sign_in_provider?:string;identities?:Record<string,string[]>}};
let cache:{keys:(JsonWebKey&{kid:string})[];until:number}|null=null;
async function keyFor(kid:string){
 // Google rotates its keys, so an unknown key id is looked up again.
 if(!cache||cache.until<Date.now()||!cache.keys.some(k=>k.kid===kid)){
  let r:Response;
  try{r=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',{signal:AbortSignal.timeout(8000)})}catch{throw fail(503,'Google sign-in is unavailable. Try again shortly.')}
  if(!r.ok)throw fail(503,'Google sign-in is unavailable. Try again shortly.');
  cache={keys:((await r.json()) as {keys:(JsonWebKey&{kid:string})[]}).keys,until:Date.now()+3600_000};
 }
 return cache.keys.find(k=>k.kid===kid);
}
const decode=(part:string)=>JSON.parse(Buffer.from(part,'base64url').toString('utf8'));
async function verifyIdToken(credential:string):Promise<Claims>{
 const bad=()=>fail(401,'Google sign-in could not be verified. Try again.');
 const parts=credential.split('.') as [string,string,string];if(parts.length!==3)throw bad();
 let header:any,claims:Claims;
 try{header=decode(parts[0]);claims=decode(parts[1])}catch{throw bad()}
 if(header?.alg!=='RS256'||typeof header.kid!=='string')throw bad();
 const jwk=await keyFor(header.kid);
 if(!jwk||!verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(parts[2],'base64url')))throw bad();
 const project=env('FIREBASE_PROJECT_ID');
 if(claims.iss!=='https://securetoken.google.com/'+project||claims.aud!==project||!claims.sub||!(claims.exp*1000>Date.now())||!(claims.iat*1000<Date.now()+300_000))throw bad();
 // Another Firebase sign-in method must not pass for Google.
 if(claims.firebase?.sign_in_provider!=='google.com')throw fail(401,'Use the Google button to sign in.');
 if(!claims.email||claims.email_verified!==true)throw fail(403,'Your Google email address is not verified.');
 return claims;
}
/** Returns the account for a Google sign-in, creating or linking it when that is safe. */
export async function googleUser(req:Request){
 if(!firebaseConfig())throw fail(503,'Google sign-in is not set up.');
 const {credential}=z.object({credential:z.string().min(20).max(8000)}).strict().parse(req.body);
 const c=await verifyIdToken(credential),email=c.email!.trim().toLowerCase(),sub=c.firebase?.identities?.['google.com']?.[0]??c.sub;
 let user=await User.findOne({googleSub:sub}).lean() as any;
 if(!user){
  const existing=await User.findOne({email}).lean() as any;
  if(!existing){
   const name=(c.name??'').trim().slice(0,100)||email.split('@')[0];
   try{return (await User.create({name,email,googleSub:sub,passwordHash:await hashPassword(token())})).toObject() as any}
   catch(e:any){if(e?.code===11000)throw fail(409,'This account was just created. Try again.');throw e}
  }
  // Only a Gmail address is certain to belong to the person signing in today.
  if(existing.googleSub||!email.endsWith('@gmail.com'))throw fail(409,'An account with this email already exists. Sign in with your password.');
  if(existing.role==='superadmin')user=existing;
  else{
   // Signup does not verify email, so someone else may have set this password. Replace it and end old sessions.
   user=await User.findOneAndUpdate({_id:existing._id},{$set:{googleSub:sub,passwordHash:await hashPassword(token())},$inc:{revision:1}},{new:true}).lean();
   await Session.deleteMany({userId:existing._id});
  }
 }
 if(user.role==='superadmin')throw fail(403,'Super-admin accounts sign in with a password.');
 return user;
}

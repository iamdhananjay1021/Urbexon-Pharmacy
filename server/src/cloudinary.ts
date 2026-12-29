import {validPhotoData} from './admin-core.js';
import {isCloudinaryUrl,signCloudinaryParams} from './cloudinary-core.js';
export {isCloudinaryUrl,signCloudinaryParams};

const fail=(status:number,message:string)=>Object.assign(new Error(message),{status});

const cloudName=()=>(process.env.CLOUDINARY_CLOUD_NAME??'').trim();
const apiKey=()=>(process.env.CLOUDINARY_API_KEY??'').trim();
const apiSecret=()=>(process.env.CLOUDINARY_API_SECRET??'').trim();
const baseFolder=()=>(process.env.CLOUDINARY_FOLDER??'urbexon-pharmacy').trim().replace(/[^a-zA-Z0-9/_-]/g,'')||'urbexon-pharmacy';

export const cloudinaryEnabled=()=>!!(cloudName()&&apiKey()&&apiSecret());

export function isAllowedImageValue(value:string):boolean{
 if(value==='')return true;
 if(/^\/sample-products\/[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(value))return true;
 return isCloudinaryUrl(value)||validPhotoData(value);
}

export async function uploadImageToCloudinary(dataUrl:string,kind:'pharmacist'|'banner'|'product'|'logo',storeOwnerId:string):Promise<{url:string;storage:'cloudinary'|'inline'}>{
 if(!validPhotoData(dataUrl))throw fail(422,'Valid JPEG, PNG or WEBP image under 500 KB only.');
 if(!cloudinaryEnabled())return {url:dataUrl,storage:'inline'};

 const name=cloudName();
 const key=apiKey();
 const secret=apiSecret();
 const timestamp=String(Math.floor(Date.now()/1000));
 const folder=`${baseFolder()}/${kind}/${storeOwnerId.replace(/[^a-f0-9]/gi,'').slice(0,24)||'shared'}`;
 const signature=signCloudinaryParams({folder,timestamp},secret);

 const body=new URLSearchParams({
  file:dataUrl,
  api_key:key,
  timestamp,
  folder,
  signature
 });

 let response:globalThis.Response;
 try{
  response=await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(name)}/image/upload`,{
   method:'POST',
   headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:body.toString(),
   signal:AbortSignal.timeout(15000)
  });
 }catch{
  throw fail(503,'Image upload service unavailable. Please try again.');
 }
 if(!response.ok)throw fail(502,'Cloudinary upload failed. Check your Cloudinary credentials.');
 const json=await response.json() as {secure_url?:unknown};
 if(typeof json.secure_url!=='string'||!isCloudinaryUrl(json.secure_url)){
  throw fail(502,'Unexpected image URL returned by Cloudinary.');
 }
 return {url:json.secure_url,storage:'cloudinary'};
}

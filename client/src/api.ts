export class ApiError extends Error{constructor(message:string,public status:number){super(message)}}
export async function api<T>(url:string,method='GET',body?:unknown):Promise<T>{
 let r:Response;
 try{r=await fetch('/api'+url,{method,credentials:'same-origin',signal:AbortSignal.timeout(15000),headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});}catch{throw new ApiError('Connection lost. Check the server and try again.',0)}
 const json=await r.json().catch(()=>null);
 if(!r.ok)throw new ApiError(json?.error||'Request failed. Try again.',r.status);
 if(!json)throw new ApiError('The server returned an unexpected response.',r.status);
 return json;
}
export async function uploadImageFile(file:File,kind:'pharmacist'|'banner'|'product'|'logo'):Promise<{url:string;storage:'cloudinary'|'inline'}>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>500000){
  throw new Error('Choose a JPEG, PNG or WEBP image under 500 KB.');
 }
 const dataUrl=await new Promise<string>((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result));
  reader.onerror=()=>reject(new Error('Could not read image file.'));
  reader.readAsDataURL(file);
 });
 return api<{url:string;storage:'cloudinary'|'inline'}>('/uploads/image','POST',{image:dataUrl,kind});
}

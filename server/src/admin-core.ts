export const isAdmin=(role:unknown)=>role==='superadmin';
export const canSignIn=(disabledAt:unknown)=>disabledAt==null;
export const canPublishStore=(moderation:unknown)=>moderation!=='suspended';
export const effectiveStoreState=(moderation:unknown,published:boolean)=>moderation==='suspended'?'suspended':published?'published':'draft';
export const escapeRegex=(input:string)=>input.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const revisionFilter=(field:'version'|'revision',value:number)=>value===0?{$or:[{[field]:0},{[field]:{$exists:false}}]}:{[field]:value};
export function nextSlots(existing:(number|null|undefined)[],max=20){
 const used=new Set(existing.filter((v):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<max));
 const legacy=existing.length-used.size;
 const available=Array.from({length:max},(_,i)=>i).filter(i=>!used.has(i));
 return available.slice(0,Math.max(0,available.length-legacy));
}
export function validPhotoData(value:string){
 if(value==='')return true;
 const m=value.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
 if(!m||!m[2]||m[2].length%4!==0)return false;
 const data=Buffer.from(m[2],'base64');
 if(data.length>500000||data.length<12)return false;
 if(m[1]==='png')return data.length>=45&&data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&data.toString('ascii',12,16)==='IHDR'&&data.toString('ascii',data.length-8,data.length-4)==='IEND';
 if(m[1]==='jpeg')return data[0]===255&&data[1]===216&&data[2]===255&&data[data.length-2]===255&&data[data.length-1]===217;
 return data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'&&data.readUInt32LE(4)+8===data.length;
}

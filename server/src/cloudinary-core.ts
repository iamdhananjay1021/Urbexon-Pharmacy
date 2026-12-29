import {createHash} from 'node:crypto';

export function isCloudinaryUrl(value:string):boolean{
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname==='res.cloudinary.com'&&u.pathname.length>5;
 }catch{
  return false;
 }
}

export function signCloudinaryParams(params:Record<string,string>,secret:string):string{
 const payload=Object.keys(params).sort().map(k=>`${k}=${params[k]}`).join('&');
 return createHash('sha1').update(payload+secret).digest('hex');
}

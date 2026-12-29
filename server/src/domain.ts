const fixedReserved='www admin api app mail smtp imap pop webmail support help login dashboard assets cdn static pharmacy root status billing dev test shop store software minutes hour m mefigox livzolive ftp ns1 ns2 mx autodiscover auth docs staging portal demo checkout payments files'.split(' ');
export function reservedSlugs(extra=''){return new Set([...fixedReserved,...extra.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)])}
export function safeSlug(value:string,reserved=reservedSlugs()){return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&value.length>=3&&value.length<=48&&!reserved.has(value)}
export type HostRoute={kind:'admin'}|{kind:'tenant',slug:string}|{kind:'unknown'};
export function classifyHost(hostHeader:string|undefined,adminOrigin:string,baseDomain:string,reserved=reservedSlugs()):HostRoute {
 if(!hostHeader||/[\s/@?#,\\]/.test(hostHeader))return {kind:'unknown'};
 let host:URL;try{host=new URL('http://'+hostHeader)}catch{return {kind:'unknown'}}
 const hostname=host.hostname.toLowerCase().replace(/\.$/,'');
 const admin=new URL(adminOrigin).hostname.toLowerCase();
 if(hostname===admin)return {kind:'admin'};
 if(baseDomain&&hostname.endsWith('.'+baseDomain)){const slug=hostname.slice(0,-baseDomain.length-1);if(safeSlug(slug,reserved))return {kind:'tenant',slug}}
 return {kind:'unknown'};
}
export function tenantUrl(slug:string,adminOrigin:string,baseDomain:string){const u=new URL(adminOrigin);return baseDomain?u.protocol+'//'+slug+'.'+baseDomain+(u.port?':'+u.port:'')+'/':u.origin+'/p/'+slug}

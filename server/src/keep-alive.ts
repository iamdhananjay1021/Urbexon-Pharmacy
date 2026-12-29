// Render's free plan sleeps a service after 15 minutes without inbound traffic.
// Requesting our own public URL goes through Render's proxy, so it counts as traffic.
const PING_INTERVAL_MS=10*60_000;

export function startKeepAlive(baseUrl=process.env.RENDER_EXTERNAL_URL,intervalMs=PING_INTERVAL_MS){
 // Render sets RENDER_EXTERNAL_URL automatically; it is absent in local development.
 if(!baseUrl||process.env.KEEP_ALIVE==='false')return;
 const url=new URL('/api/health',baseUrl);
 const ping=async()=>{
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(30_000)});
   await res.arrayBuffer();
   if(!res.ok)console.warn('Keep-alive ping returned',res.status);
  }catch(err){console.warn('Keep-alive ping failed:',err instanceof Error?err.name:'Error')}
 };
 const timer=setInterval(()=>void ping(),intervalMs);
 timer.unref();
 console.log('Keep-alive enabled');
 return timer;
}

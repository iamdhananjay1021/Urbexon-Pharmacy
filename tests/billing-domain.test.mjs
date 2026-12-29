import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {reservedSlugs,safeSlug,classifyHost,tenantUrl} from '../server/src/domain.ts';
import {validWebhook,safeCheckoutUrl,paidThrough,hasPaidAccess,subscriptionAccess,isExpiringSoon,gstBreakup} from '../server/src/billing-core.ts';

test('domain isolation: root and existing services are not pharmacy tenants',()=>{
 const origin='https://pharmacy.urbexon.in',domain='urbexon.in';
 for(const h of ['urbexon.in','software.urbexon.in','www.urbexon.in','admin.urbexon.in','evil.urbexon.in.example.test','nested.foo.urbexon.in','bad--name.urbexon.in','user@pharmacy.urbexon.in','pharmacy.urbexon.in/path','balaji.urbexon.in,other.test']){
  assert.equal(classifyHost(h,origin,domain).kind,'unknown',h);
 }
 assert.equal(classifyHost('pharmacy.urbexon.in',origin,domain).kind,'admin');
 assert.deepEqual(classifyHost('balajimedical.urbexon.in',origin,domain),{kind:'tenant',slug:'balajimedical'});
 assert.equal(classifyHost('special.urbexon.in',origin,domain,reservedSlugs('special')).kind,'unknown');
 assert.equal(safeSlug('www'),false);assert.equal(safeSlug('-invalid'),false);
});
test('runtime canonical URLs use wildcard domain or path fallback',()=>{
 assert.equal(tenantUrl('balajimedical','https://pharmacy.urbexon.in','urbexon.in'),'https://balajimedical.urbexon.in/');
 assert.equal(tenantUrl('balajimedical','http://localhost:5173',''),'http://localhost:5173/p/balajimedical');
 assert.equal(tenantUrl('balajimedical','http://pharmacy.urbexon.test:4000','urbexon.test'),'http://balajimedical.urbexon.test:4000/');
});
test('raw HMAC signature rejects tampering and invalid input',()=>{
 const raw=Buffer.from('{"event":"subscription.charged"}'),secret='unit-test-secret';
 const sig=createHmac('sha256',secret).update(raw).digest('hex');
 assert.equal(validWebhook(raw,sig,secret),true);
 assert.equal(validWebhook(Buffer.from(raw.toString()+' '),sig,secret),false);
 assert.equal(validWebhook(raw,'abcd',secret),false);
 assert.equal(validWebhook(raw,sig,''),false);
});
test('payment link only accepts secure provider URLs',()=>{
 assert.equal(safeCheckoutUrl('https://rzp.io/rzp/test'),'https://rzp.io/rzp/test');
 for(const u of ['http://rzp.io/rzp/a','https://rzp.io.evil.example/','https://rzp.io@evil.example/','javascript:alert(1)','https://rzp.io:444/'])assert.equal(safeCheckoutUrl(u),null);
});
test('authorisation alone and failed renewal never grant a paid term',()=>{
 const t=2000000000;
 assert.equal(paidThrough(null,{status:'authenticated',paid_count:0,current_end:t}),null);
 assert.equal(paidThrough(null,{status:'active',paid_count:0,current_end:t}),null);
 const first=paidThrough(null,{status:'active',paid_count:1,current_end:t});
 assert.equal(first.getTime(),t*1000);
 assert.equal(paidThrough(first,{status:'halted',paid_count:1,current_end:t+999},1).getTime(),t*1000);
 assert.equal(paidThrough(first,{status:'active',paid_count:1,current_end:t+999},1).getTime(),t*1000);
 assert.equal(paidThrough(first,{status:'active',paid_count:2,current_end:t+999},1).getTime(),(t+999)*1000);
 assert.equal(paidThrough(first,{status:'cancelled',paid_count:1,current_end:t+999},1).getTime(),t*1000);
 assert.equal(hasPaidAccess(first,t*1000-1),true);
 assert.equal(hasPaidAccess(first,t*1000),false);
});
test('subscription grace period, expiring-soon detection and GST breakup',()=>{
 const day=86400000,now=Date.UTC(2026,11,1);
 assert.equal(subscriptionAccess(null,7,now).state,'none');
 assert.equal(subscriptionAccess(null,7,now).allowedWithGrace,false);
 const active=new Date(now+5*day);
 assert.deepEqual({state:subscriptionAccess(active,7,now).state,allowed:subscriptionAccess(active,7,now).allowedWithGrace,days:subscriptionAccess(active,7,now).daysRemaining},{state:'active',allowed:true,days:5});
 assert.equal(isExpiringSoon(active,7,now),true);
 assert.equal(isExpiringSoon(new Date(now+10*day),7,now),false);
 const grace=new Date(now-2*day);
 const g=subscriptionAccess(grace,7,now);
 assert.equal(g.state,'grace');assert.equal(g.allowedWithGrace,true);assert.equal(g.daysRemaining,5);
 assert.equal(isExpiringSoon(grace,7,now),false);
 const expired=new Date(now-8*day);
 const ex=subscriptionAccess(expired,7,now);
 assert.equal(ex.state,'expired');assert.equal(ex.allowedWithGrace,false);assert.equal(ex.daysRemaining,0);
 assert.equal(subscriptionAccess(new Date(now-1000),0,now).state,'expired');
 const tax=gstBreakup(29900,18);
 assert.equal(tax.totalPaise,29900);assert.equal(tax.basePaise+tax.gstPaise,29900);assert.equal(tax.gstPercent,18);
 assert.deepEqual(gstBreakup(29900,0),{totalPaise:29900,basePaise:29900,gstPaise:0,gstPercent:0});
});

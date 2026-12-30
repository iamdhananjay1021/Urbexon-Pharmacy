import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const enabled=process.env.RUN_API_TESTS==='1';
const api=process.env.TEST_API_URL||'http://localhost:4000';
const origin=process.env.TEST_ORIGIN||'http://localhost:5173';
const uid=randomUUID().slice(0,8);
let cookie='',other='';
async function req(route,method='GET',body,session=cookie){
 const response=await fetch(api+'/api'+route,{method,headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...(session?{Cookie:session}:{})},body:body?JSON.stringify(body):undefined});
 return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
test('registered owner, tenant isolation, draft/publish, conflicts, public fields', {skip:!enabled},async()=>{
 const reg=await req('/auth/register','POST',{name:'Integration Test',email:uid+'@example.test',password:'example-test-password'},'');assert.equal(reg.status,200);cookie=reg.cookie;
 const second=await req('/auth/register','POST',{name:'Other Tenant',email:uid+'-other@example.test',password:'example-test-password'},'');assert.equal(second.status,200);other=second.cookie;
 const profile={name:'Test Pharmacy',slug:'integration-'+uid,address:'Test address',phone:'',licenseNumber:'TEST-LICENCE',licenseHolder:'Test Holder',pharmacist:'Test Pharmacist',registration:'TEST-REG',photo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=',photoConsent:true,hospital:false,theme:'sage',about:''};
 let r=await req('/stores','POST',profile);assert.equal(r.status,201);const id=r.data.id;
 const config=await req('/config','GET',undefined,'');assert.equal(config.status,200);assert.equal(config.data.tenantSlug,null);
 assert.equal((await req('/stores/'+id+'/billing','GET',undefined,other)).status,404);
 assert.equal((await req('/stores/'+id+'/billing/history','GET',undefined,other)).status,404);
 const bill=await req('/stores/'+id+'/billing');assert.equal(bill.status,200);assert.equal(bill.data.billing,null);
 if(!bill.data.config.enabled){assert.equal((await req('/stores/'+id+'/billing/create','POST',{tier:'starter',plan:'monthly',amount:49900})).status,503)}

 assert.equal((await req('/stores','POST',profile,other)).status,409);
 assert.equal((await req('/stores/'+id+'/profile','PUT',{profile,version:0},other)).status,404);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).status,404);
 assert.equal((await req('/stores/'+id+'/publish','POST',{version:0})).status,422);
 const row={id:randomUUID(),medicine:'Test medicine',manufacturer:'Test manufacturer',generic:'Test generic',quantity:5,purchasePrice:5,salePrice:10};
 assert.equal((await req('/stores/'+id+'/stock','PUT',{stock:[{...row,quantity:-1}],version:0})).status,422);
 r=await req('/stores/'+id+'/stock','PUT',{stock:[row],version:0});assert.equal(r.status,200);assert.equal(r.data.version,1);
 assert.equal((await req('/stores/'+id+'/profile','PUT',{profile,version:0})).status,409);
 r=await req('/stores/'+id+'/publish','POST',{version:1});assert.equal(r.status,200);
 r=await req('/public/'+profile.slug,'GET',undefined,'');assert.equal(r.status,200);assert.equal(r.data.stock[0].quantity,5);assert.equal('purchasePrice' in r.data.stock[0],false);assert.equal('owner' in r.data,false);
 r=await req('/stores/'+id+'/stock','PUT',{stock:[{...row,quantity:9}],version:2});assert.equal(r.status,200);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).data.stock[0].quantity,5);
 r=await req('/stores/'+id+'/publish','POST',{version:3});assert.equal(r.status,200);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).data.stock[0].quantity,9);
 r=await req('/stores/'+id+'/unpublish','POST',{version:4});assert.equal(r.status,200);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).status,404);
 assert.equal((await req('/auth/logout','POST')).status,200);
 assert.equal((await req('/auth/me')).status,401);
});

const adminEnabled=enabled&&!!process.env.TEST_ADMIN_EMAIL&&!!process.env.TEST_ADMIN_PASSWORD;
test('superadmin-only control, suspension, audit, owner disable and session revocation',{skip:!adminEnabled},async()=>{
 const sign=await req('/auth/login','POST',{email:process.env.TEST_ADMIN_EMAIL,password:process.env.TEST_ADMIN_PASSWORD},'');assert.equal(sign.status,200);assert.equal(sign.data.role,'superadmin');const admin=sign.cookie;
 assert.equal((await req('/stores','GET',undefined,admin)).status,403);
 const name='Test Owner '+uid, email='admin-test-'+uid+'@example.test';
 assert.equal((await req('/auth/register','POST',{name,email,password:'owner-test-password',role:'superadmin'},'')).status,422);
 const owner=await req('/auth/register','POST',{name,email,password:'owner-test-password'},'');assert.equal(owner.status,200);const own=owner.cookie;
 assert.equal((await req('/admin/overview','GET',undefined,own)).status,403);
 const profile={name:'Admin test pharmacy '+uid,slug:'admin-test-'+uid,address:'Test premises',phone:'',licenseNumber:'TEST-LICENCE',licenseHolder:'Test Holder',pharmacist:'Test Pharmacist',registration:'TEST-REG',photo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=',photoConsent:true,hospital:false,theme:'sage',about:''};
 let r=await req('/stores','POST',profile,own);assert.equal(r.status,201);const id=r.data.id;
 const row={id:randomUUID(),medicine:'Test medicine',manufacturer:'Test manufacturer',generic:'Test generic',quantity:5,purchasePrice:null,salePrice:null};
 r=await req('/stores/'+id+'/stock','PUT',{stock:[row],version:0},own);assert.equal(r.status,200);
 r=await req('/stores/'+id+'/publish','POST',{version:1},own);assert.equal(r.status,200);
 r=await req('/admin/stores?q='+encodeURIComponent(profile.slug),'GET',undefined,admin);assert.equal(r.status,200);assert.equal(r.data.items[0].id,id);
 assert.equal((await req('/admin/stores/'+id+'/moderation','POST',{version:2,action:'suspend',reason:'Test moderation reason'},own)).status,403);
 r=await req('/admin/stores/'+id+'/moderation','POST',{version:2,action:'suspend',reason:'Test moderation reason'},admin);assert.equal(r.status,200);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).status,404);
 assert.equal((await req('/stores/'+id+'/publish','POST',{version:3},own)).status,403);
 assert.equal((await req('/admin/stores/'+id+'/moderation','POST',{version:2,action:'restore',reason:'Old version should fail'},admin)).status,409);
 assert.equal((await req('/admin/stores/'+id+'/moderation','POST',{version:3,action:'restore',reason:'Test restoration'},admin)).status,200);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).status,200);
 r=await req('/admin/owners?q='+encodeURIComponent(email),'GET',undefined,admin);assert.equal(r.status,200);const ownerId=r.data.items[0].id;
 assert.equal((await req('/admin/owners/'+ownerId+'/status','POST',{revision:0,action:'disable',reason:'Test account disable'},admin)).status,200);
 assert.equal((await req('/auth/me','GET',undefined,own)).status,401);
 assert.equal((await req('/public/'+profile.slug,'GET',undefined,'')).status,200);
 assert.equal((await req('/admin/owners/'+ownerId+'/status','POST',{revision:1,action:'enable',reason:'Test account restore'},admin)).status,200);
 assert.equal((await req('/auth/me','GET',undefined,own)).status,401);
 const newOwner=await req('/auth/login','POST',{email,password:'owner-test-password'},'');assert.equal(newOwner.status,200);
 assert.equal((await req('/stores/'+id+'/profile','PUT',{profile:{...profile,photoConsent:false},version:4},newOwner.cookie)).status,200);
 r=await req('/public/'+profile.slug,'GET',undefined,'');assert.equal(r.status,200);assert.equal(r.data.profile.photo,'');
 const logs=await req('/admin/audit','GET',undefined,admin);assert.equal(logs.status,200);assert.ok(logs.data.items.some(e=>e.entityId===id&&e.action==='suspend'));
 assert.equal((await req('/stores/'+id+'/unpublish','POST',{version:5},newOwner.cookie)).status,200);
});

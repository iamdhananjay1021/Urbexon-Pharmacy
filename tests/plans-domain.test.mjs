import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultTiers,tierCovers,describeChange} from '../server/src/plans-core.ts';
import {normalizePhone} from '../server/src/phone.ts';
import {normalizeDomain,dnsRecords,isApex,relativeName} from '../server/src/custom-domain-core.ts';
const platform='https://pharmacy.urbexon.in';
test('higher plans include lower designs only',()=>{
 assert.equal(tierCovers('starter','starter'),true);assert.equal(tierCovers('starter','pro'),false);
 assert.equal(tierCovers('pro','premium'),false);assert.equal(tierCovers('premium','pro'),true);
});
test('price changes describe only the plans that changed',()=>{
 const same=structuredClone(defaultTiers);assert.equal(describeChange(defaultTiers,same).changed,false);
 same.pro.monthly=89900;const d=describeChange(defaultTiers,same);
 assert.equal(d.changed,true);assert.match(d.before,/^Pro ₹999\/month/);assert.match(d.after,/^Pro ₹899\/month/);assert.doesNotMatch(d.after,/Starter/);
});
test('custom domains are normalised; unsafe and platform hosts are rejected',()=>{
 for(const [i,o] of [['balajimedical.com','balajimedical.com'],['https://www.BalajiMedical.com/shop?x=1','balajimedical.com'],['shop.balaji.co.in','shop.balaji.co.in'],['www.balaji.co.in','balaji.co.in']])assert.equal(normalizeDomain(i,platform),o,i);
 for(const v of ['','localhost','127.0.0.1','com','co.in','urbexon.in','x.urbexon.in','pharmacy.urbexon.in','x.vercel.app','a.onrender.com','user@evil.com','evil.com:8080','bad_name.com','a b.com','http://[::1]/','foo.invalidtld'])assert.equal(normalizeDomain(v,platform),null,v);
});
test('DNS records suit root domains and subdomains, including .co.in',()=>{
 assert.equal(isApex('balaji.co.in'),true);assert.equal(isApex('shop.balaji.co.in'),false);assert.equal(relativeName('_urbexon.shop.balaji.co.in'),'_urbexon.shop');
 const root=dnsRecords('balaji.co.in','tok');assert.deepEqual(root.map(r=>[r.type,r.name]),[['TXT','_urbexon'],['A','@'],['CNAME','www']]);assert.equal(root[0].value,'urbexon-verify=tok');
 assert.deepEqual(dnsRecords('shop.balaji.co.in','tok').map(r=>[r.type,r.name]),[['TXT','_urbexon.shop'],['CNAME','shop']]);
});
test('callback phone numbers accept Indian mobiles only',()=>{
 for(const v of ['9876543210','+91 98765 43210','09876543210','91-9876543210'])assert.equal(normalizePhone(v),'9876543210',v);
 for(const v of ['','12345','1234567890','98765432101','98765abc10','+1 9876543210'])assert.equal(normalizePhone(v),null,v);
});

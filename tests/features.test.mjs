import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultTiers,effectiveFeatures,describeChange} from '../server/src/plans-core.ts';
import {extrasSchema,emptyExtras,istDay,lastDays} from '../server/src/features-core.ts';
test('features come from the plan unless the super-admin overrides one pharmacy',()=>{
 assert.deepEqual(effectiveFeatures(defaultTiers.starter,null),{report:false,qr:true,alerts:false,offers:false,openStatus:false});
 assert.equal(effectiveFeatures(defaultTiers.premium,{alerts:false}).alerts,false);
 assert.equal(effectiveFeatures(defaultTiers.starter,{report:true}).report,true);
 assert.equal(effectiveFeatures(null,null).qr,false);
});
test('turning a plan feature off is recorded in the price audit text',()=>{
 const next=structuredClone(defaultTiers);next.premium.alerts=false;
 const d=describeChange(defaultTiers,next);assert.equal(d.changed,true);assert.match(d.before,/stock alerts/);assert.doesNotMatch(d.after,/stock alerts/);
});
test('offers and opening time are validated',()=>{
 const ok={...emptyExtras(),openTime:'09:00',closeTime:'22:00',closedDays:[0],offers:[{title:'Free BP check',detail:''}]};
 assert.equal(extrasSchema.safeParse(ok).success,true);
 for(const bad of [{...ok,closeTime:''},{...ok,openTime:'25:00'},{...ok,closedDays:[7]},{...ok,offers:Array(5).fill(ok.offers[0])},{...ok,offers:[{title:' ',detail:''}]},{...ok,extra:1}])assert.equal(extrasSchema.safeParse(bad).success,false);
});
test('report days follow the Indian calendar',()=>{
 assert.equal(istDay(new Date('2026-12-30T18:45:00Z')),'2026-12-31');
 const d=lastDays(30,new Date('2026-12-30T10:00:00Z'));assert.equal(d.length,30);assert.equal(d[29],'2026-12-30');assert.equal(d[0],'2026-12-01');
});

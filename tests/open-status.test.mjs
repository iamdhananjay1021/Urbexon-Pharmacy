import test from 'node:test';
import assert from 'node:assert/strict';
import {openStatus} from '../client/src/openStatus.ts';
const t={openTime:'09:00',closeTime:'22:00',closedDays:[0],closedUntil:'',closedNote:''};
const ist=s=>new Date(s+'+05:30');
test('open and closed follow India time and the weekly off',()=>{
 assert.deepEqual(openStatus(t,ist('2026-12-30T10:00')),{open:true,label:'Open now',note:'till 10:00 PM'});
 assert.equal(openStatus(t,ist('2026-12-30T08:00')).note,'opens today 9:00 AM');
 assert.equal(openStatus(t,ist('2026-12-30T22:00')).note,'opens tomorrow 9:00 AM');
 // 2 January 2027 is a Saturday, and Sunday is off
 assert.equal(openStatus(t,ist('2027-01-02T23:00')).note,'opens Monday 9:00 AM');
});
test('night shifts, 24 hours and holidays',()=>{
 const night={...t,openTime:'18:00',closeTime:'02:00',closedDays:[]};
 assert.equal(openStatus(night,ist('2026-12-31T01:00')).open,true);assert.equal(openStatus(night,ist('2026-12-31T03:00')).open,false);
 assert.equal(openStatus({...t,closeTime:'09:00',closedDays:[]},ist('2026-12-30T03:00')).label,'Open 24 hours');
 assert.equal(openStatus({...t,closedUntil:'2026-12-31',closedNote:'Stock count'},ist('2026-12-30T10:00')).open,false);
 assert.equal(openStatus({...t,closedUntil:'2026-12-29'},ist('2026-12-30T10:00')).open,true);
 assert.equal(openStatus({...t,openTime:'',closeTime:''},ist('2026-12-30T10:00')),null);
});

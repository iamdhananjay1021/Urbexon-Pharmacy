import test from 'node:test';
import assert from 'node:assert/strict';
import {isAdmin,canSignIn,canPublishStore,effectiveStoreState,escapeRegex,revisionFilter,nextSlots,validPhotoData} from '../server/src/admin-core.ts';
test('admin permission is exact, deny all owner and malformed roles',()=>{
 for(const v of ['owner','admin','SuperAdmin',undefined,null,{},true])assert.equal(isAdmin(v),false);
 assert.equal(isAdmin('superadmin'),true);
});
test('disabled accounts cannot sign in; suspended stores cannot publish',()=>{
 assert.equal(canSignIn(null),true);assert.equal(canSignIn(undefined),true);assert.equal(canSignIn(new Date()),false);
 assert.equal(canPublishStore('suspended'),false);assert.equal(canPublishStore(undefined),true);
 assert.equal(effectiveStoreState('suspended',true),'suspended');assert.equal(effectiveStoreState('active',false),'draft');assert.equal(effectiveStoreState('active',true),'published');
});
test('literal search escapes regex characters',()=>{
 const input='(a+)[x].*?^$\\';
 const r=new RegExp(escapeRegex(input),'i');
 assert.equal(r.test(input),true);assert.equal(r.test('anything'),false);
});
test('optimistic revision guards include old documents at version zero only',()=>{
 assert.deepEqual(revisionFilter('version',0),{$or:[{version:0},{version:{$exists:false}}]});
 assert.deepEqual(revisionFilter('revision',3),{revision:3});
});
test('store-slot allocation respects legacy records and fixed limit',()=>{
 assert.deepEqual(nextSlots([0,2],5),[1,3,4]);
 assert.deepEqual(nextSlots([undefined,0,2],5),[1,3]);
 assert.deepEqual(nextSlots(Array.from({length:20},(_,i)=>i)),[]);
 assert.deepEqual(nextSlots(Array.from({length:20},()=>undefined)),[]);
});
test('image upload checks reject truncated, disguised and oversized files',()=>{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=';
 assert.equal(validPhotoData(png),true);
 assert.equal(validPhotoData(''),true);
 assert.equal(validPhotoData('data:image/png;base64,iVBORw0KGgo='),false);
 assert.equal(validPhotoData(png.replace('image/png','image/jpeg')),false);
 assert.equal(validPhotoData('data:image/svg+xml;base64,PHN2Zz4='),false);
 assert.equal(validPhotoData('data:image/png;base64,'+Buffer.alloc(500001).toString('base64')),false);
});

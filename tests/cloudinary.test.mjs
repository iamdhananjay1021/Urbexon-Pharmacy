import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isCloudinaryUrl,signCloudinaryParams} from '../server/src/cloudinary-core.ts';
import {validPhotoData} from '../server/src/admin-core.ts';
const isAllowedImageValue=(v)=>v===''||isCloudinaryUrl(v)||validPhotoData(v);

test('cloudinary URL validator allows only HTTPS res.cloudinary.com',()=>{
 assert.equal(isCloudinaryUrl('https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'),true);
 for(const bad of ['http://res.cloudinary.com/demo/image/upload/v1/a.jpg','https://evil.example/demo.jpg','https://res.cloudinary.com.evil.example/a.jpg','https://user@res.cloudinary.com/demo/a.jpg','https://res.cloudinary.com:8443/demo/a.jpg','javascript:alert(1)']){
  assert.equal(isCloudinaryUrl(bad),false,bad);
  assert.equal(isAllowedImageValue(bad),false,bad);
 }
 assert.equal(isAllowedImageValue(''),true);
 assert.equal(isAllowedImageValue('https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'),true);
});

test('cloudinary signature matches sorted SHA-1 specification',()=>{
 const sig=signCloudinaryParams({timestamp:'1700000000',folder:'urbexon-pharmacy/product/abc'},'my-secret');
 const expected=createHash('sha1').update('folder=urbexon-pharmacy/product/abc&timestamp=1700000000my-secret').digest('hex');
 assert.equal(sig,expected);
});

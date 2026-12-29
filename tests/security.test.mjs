import test from 'node:test';
import assert from 'node:assert/strict';
import {hashPassword,verifyPassword,token,digest} from '../server/src/security.ts';
test('passwords are salted and verified',async()=>{const a=await hashPassword('example-long-password'),b=await hashPassword('example-long-password');assert.notEqual(a,b);assert.equal(await verifyPassword('example-long-password',a),true);assert.equal(await verifyPassword('wrong-password',a),false)});
test('session tokens are random, fixed width, hashable',()=>{const a=token(),b=token();assert.equal(a.length,43);assert.notEqual(a,b);assert.equal(digest(a).length,64);assert.notEqual(digest(a),a)});

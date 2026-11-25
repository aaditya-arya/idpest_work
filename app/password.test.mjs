import test from 'node:test';
import assert from 'node:assert/strict';
import {hashPassword,verifyPassword,digest,token,staffId} from './password.mjs';
test('passwords are salted and reject wrong and malformed values',()=>{const p='An example password 123!';const a=hashPassword(p),b=hashPassword(p);assert.notEqual(a,b);assert.ok(verifyPassword(p,a));assert.equal(verifyPassword('wrong',a),false);assert.equal(verifyPassword(undefined,a),false);assert.equal(verifyPassword(p,'invalid'),false);assert.throws(()=>hashPassword('short'),/12 to 128/)});
test('session tokens have entropy and are stored as digests',()=>{const a=token(),b=token();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);assert.notEqual(digest(a),a);assert.equal(staffId('  Staff.One '),'staff.one')});
test('requested admin password exception is explicit and narrow',()=>{assert.throws(()=>hashPassword('admin'),/12 to 128/);assert.ok(verifyPassword('admin',hashPassword('admin',true)));assert.throws(()=>hashPassword('other',true),/12 to 128/)});

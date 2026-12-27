import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, sha256, slugify } from '../backend/lib/security.js';
test('password hashes are salted and verifiable',async()=>{const a=await hashPassword('a-strong-password');const b=await hashPassword('a-strong-password');assert.notEqual(a,b);assert.equal(await verifyPassword('a-strong-password',a),true);assert.equal(await verifyPassword('wrong-password',a),false);});
test('opaque values hash deterministically',()=>assert.equal(sha256('token'),sha256('token')));
test('slugs discard unsafe characters',()=>assert.equal(slugify(' The Rose Edit! '),'the-rose-edit'));

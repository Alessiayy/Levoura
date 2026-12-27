import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {Session,Subscription,User,Video} from '../backend/models/index.js';

test('MongoDB models enforce core enums and required fields',()=>{const user=new User({email:'person@example.com',username:'person',name:'Person',passwordHash:'hash',role:'OWNER'});assert.equal(user.validateSync().errors.role.kind,'enum');const video=new Video({title:'Example',slug:'example',sourceType:'UNKNOWN'});const errors=video.validateSync().errors;assert.ok(errors.creatorId);assert.equal(errors.sourceType.kind,'enum');});
test('compound ownership indexes are present',()=>{assert.ok(Subscription.schema.indexes().some(([keys,options])=>keys.userId===1&&keys.creatorId===1&&options.unique));assert.ok(Session.schema.indexes().some(([keys])=>keys.tokenHash===1));});
test('startup fails cleanly when MONGODB_URI is missing',()=>{const env={...process.env,MONGODB_URI:''};const run=spawnSync(process.execPath,['backend/server.js'],{cwd:process.cwd(),env,encoding:'utf8',timeout:15000});assert.notEqual(run.status,0);assert.match(run.stderr,/MONGODB_URI is required/);});

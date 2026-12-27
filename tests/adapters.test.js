import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createStorageAdapter, UnconfiguredStorageAdapter } from '../backend/services/storage/index.js';
import { createPaymentAdapter, RazorpayAdapter, UnconfiguredPaymentAdapter } from '../backend/services/payments/index.js';
test('missing storage configuration never simulates an upload',async()=>{const adapter=createStorageAdapter({});assert.ok(adapter instanceof UnconfiguredStorageAdapter);await assert.rejects(()=>adapter.initializeUpload({}),error=>error.code==='STORAGE_NOT_CONFIGURED');});
test('missing payment configuration never grants checkout',async()=>{const adapter=createPaymentAdapter({});assert.ok(adapter instanceof UnconfiguredPaymentAdapter);await assert.rejects(()=>adapter.createCheckout({}),error=>error.code==='PAYMENTS_NOT_CONFIGURED');});
test('Razorpay webhook signatures are verified',()=>{const adapter=new RazorpayAdapter({RAZORPAY_KEY_ID:'id',RAZORPAY_KEY_SECRET:'secret',RAZORPAY_WEBHOOK_SECRET:'webhook'});const raw=Buffer.from('{"event":"payment.captured"}');const signature=createHmac('sha256','webhook').update(raw).digest('hex');assert.equal(adapter.verifyWebhook(raw,signature),true);assert.equal(adapter.verifyWebhook(raw,'bad'),false);});

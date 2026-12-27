import { createHmac } from 'node:crypto';
import { HttpError } from '../../lib/errors.js';
import { safeEqual } from '../../lib/security.js';

export class UnconfiguredPaymentAdapter { get configured(){return false;} async createCheckout(){throw new HttpError(503,'PAYMENTS_NOT_CONFIGURED','Payments are not configured. No subscription has been activated.');} verifyWebhook(){return false;} }
export class RazorpayAdapter {
  constructor(env=process.env){this.key=env.RAZORPAY_KEY_ID;this.secret=env.RAZORPAY_KEY_SECRET;this.webhookSecret=env.RAZORPAY_WEBHOOK_SECRET;}
  get configured(){return Boolean(this.key&&this.secret&&this.webhookSecret);}
  async createCheckout({amountMinor,currency,receipt}) { const auth=Buffer.from(`${this.key}:${this.secret}`).toString('base64'); const response=await fetch('https://api.razorpay.com/v1/orders',{method:'POST',headers:{authorization:`Basic ${auth}`,'content-type':'application/json'},body:JSON.stringify({amount:amountMinor,currency,receipt})}); if(!response.ok)throw new HttpError(502,'PAYMENT_PROVIDER_ERROR','Payment provider rejected the order.'); return response.json(); }
  verifyWebhook(raw,signature){return safeEqual(createHmac('sha256',this.webhookSecret).update(raw).digest('hex'),signature||'');}
}
export class StripeAdapter {
  constructor(env=process.env){this.secret=env.STRIPE_SECRET_KEY;this.webhookSecret=env.STRIPE_WEBHOOK_SECRET;}
  get configured(){return Boolean(this.secret&&this.webhookSecret);}
  async createCheckout(){throw new HttpError(501,'STRIPE_CHECKOUT_TODO','Stripe is selected but checkout price mapping has not been configured.');}
  verifyWebhook(){throw new HttpError(501,'STRIPE_WEBHOOK_TODO','Use the official Stripe SDK for timestamped webhook verification.');}
}
export function createPaymentAdapter(env=process.env){ const provider=env.PAYMENT_PROVIDER?.toLowerCase(); if(!provider)return new UnconfiguredPaymentAdapter(); if(provider==='razorpay')return new RazorpayAdapter(env); if(provider==='stripe')return new StripeAdapter(env); throw new Error(`Unsupported PAYMENT_PROVIDER: ${provider}`); }

// POST /api/stripe-webhook  Stripe tells us when a checkout is paid (or fails).
// In Stripe: Developers > Webhooks > add endpoint https://YOUR-SITE/api/stripe-webhook
// Events: checkout.session.completed, checkout.session.async_payment_succeeded,
//         checkout.session.async_payment_failed, checkout.session.expired
import Stripe from 'stripe';
import { orders, json, notify } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return json({ error: 'Not configured' }, 503);
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const raw = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, req.headers.get('stripe-signature'), secret);
  } catch (e) {
    return json({ error: `Signature check failed: ${e.message}` }, 400);
  }

  const s = event.data.object;
  const orderId = s.client_reference_id || (s.metadata && s.metadata.orderId);
  if (!orderId) return json({ received: true });

  const statusFor = {
    'checkout.session.completed': s.payment_status === 'paid' ? 'paid' : 'awaiting_payment',
    'checkout.session.async_payment_succeeded': 'paid',
    'checkout.session.async_payment_failed': 'payment_failed',
    'checkout.session.expired': 'abandoned',
  }[event.type];
  if (!statusFor) return json({ received: true });

  const store = orders();
  const existing = (await store.get(orderId, { type: 'json' })) || { id: orderId, createdAt: new Date().toISOString() };
  const updated = {
    ...existing,
    status: statusFor,
    updatedAt: new Date().toISOString(),
    amountPaid: s.amount_total != null ? s.amount_total / 100 : existing.amountPaid,
    stripeSessionId: s.id,
    stripePaymentIntent: s.payment_intent || existing.stripePaymentIntent,
    customer: {
      ...(existing.customer || {}),
      name: (s.customer_details && s.customer_details.name) || (existing.customer || {}).name,
      email: (s.customer_details && s.customer_details.email) || (existing.customer || {}).email,
      phone: (s.customer_details && s.customer_details.phone) || (existing.customer || {}).phone,
    },
    shippingAddress: (s.collected_information && s.collected_information.shipping_details && s.collected_information.shipping_details.address)
      || (s.shipping_details && s.shipping_details.address) || existing.shippingAddress || null,
  };
  await store.setJSON(orderId, updated);
  if (statusFor === 'paid') await notify('order_paid', updated);
  return json({ received: true });
};

export const config = { path: '/api/stripe-webhook' };

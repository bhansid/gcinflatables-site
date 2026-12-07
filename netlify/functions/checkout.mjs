// POST /api/checkout  { sku, payment: 'full'|'deposit', name, email, phone, postcode }
// Creates a Stripe Checkout Session. Payment methods (cards, Apple/Google Pay, Zip, Afterpay, Klarna)
// come from your Stripe Dashboard settings, so turn them on there.
import Stripe from 'stripe';
import { priceFor, orders, json, clean, newId } from '../lib/shared.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!process.env.STRIPE_SECRET_KEY) return json({ error: 'Payments are not set up yet' }, 503);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }

  const p = priceFor(clean(body.sku, 40), body.payment);
  if (!p) return json({ error: 'That boat cannot be booked online' }, 400);
  const email = clean(body.email, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Please enter a valid email' }, 400);

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const base = process.env.URL || new URL(req.url).origin;
  const orderId = newId('ord');
  const m = p.boat;
  const label = p.type === 'deposit' ? `Deposit: ${m.fullName}` : m.fullName;
  const customer = { name: clean(body.name, 120), email, phone: clean(body.phone, 40), postcode: clean(body.postcode, 10) };

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    currency: 'aud',
    customer_email: email,
    client_reference_id: orderId,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'aud',
        unit_amount: Math.round(p.amount * 100),
        product_data: {
          name: label,
          description: p.type === 'deposit'
            ? `Deposit to secure your boat. Balance of $${p.balance.toLocaleString('en-AU')} invoiced before delivery. Delivery quoted separately.`
            : 'Price includes GST. Delivery quoted separately to your postcode.',
          metadata: { sku: m.sku },
        },
      },
    }],
    phone_number_collection: { enabled: true },
    shipping_address_collection: { allowed_countries: ['AU'] },
    custom_text: { submit: { message: 'Delivery is not included. We will confirm the delivery cost to your address before anything is sent.' } },
    metadata: { orderId, sku: m.sku, type: p.type, postcode: customer.postcode, name: customer.name, phone: customer.phone },
    payment_intent_data: { metadata: { orderId, sku: m.sku, type: p.type } },
    success_url: `${base}/thank-you/?type=${p.type === 'deposit' ? 'deposit' : 'order'}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/book/?sku=${encodeURIComponent(m.sku)}`,
  });

  await orders().setJSON(orderId, {
    id: orderId, createdAt: new Date().toISOString(), status: 'checkout_started',
    sku: m.sku, boat: m.fullName, paymentType: p.type, amount: p.amount, boatPrice: m.price, balance: p.balance,
    customer, stripeSessionId: session.id,
  });

  return json({ url: session.url });
};

export const config = { path: '/api/checkout' };

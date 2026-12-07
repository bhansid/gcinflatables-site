// Shared helpers for GC Inflatables functions.
import { getStore } from '@netlify/blobs';
import boats from '../../data/boats.json' with { type: 'json' };
import site from '../../data/site.json' with { type: 'json' };

export const ALL = boats.families.flatMap((f) => f.models);
export const BY_SKU = Object.fromEntries(ALL.map((m) => [m.sku, m]));
export const SITE = site;

// Server-side price and deposit. Never trust amounts from the browser.
export function priceFor(sku, payment) {
  const m = BY_SKU[sku];
  if (!m || !m.price) return null;
  const { depositPercent, minDeposit, depositOnlyAbove } = site.booking;
  const deposit = Math.min(m.price, Math.max(minDeposit, Math.round((m.price * depositPercent) / 100)));
  const type = m.price > depositOnlyAbove ? 'deposit' : payment === 'deposit' ? 'deposit' : 'full';
  return { boat: m, type, amount: type === 'deposit' ? deposit : m.price, balance: type === 'deposit' ? m.price - deposit : 0 };
}

export const orders = () => getStore({ name: 'orders', consistency: 'strong' });
export const enquiries = () => getStore({ name: 'enquiries', consistency: 'strong' });

export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export const clean = (v, max = 2000) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);

// Optional: forward new orders/enquiries to Make, Zapier, Slack etc. Set NOTIFY_WEBHOOK_URL in Netlify.
export async function notify(kind, record) {
  const url = process.env.NOTIFY_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, ...record }) });
  } catch (e) {
    console.error('notify failed', e.message);
  }
}

export const newId = (prefix) => `${prefix}_${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}_${Math.random().toString(36).slice(2, 8)}`;

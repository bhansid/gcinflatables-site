// POST /api/enquiry  Saves every form on the site (contact, call-backs, breakdowns, service,
// delivery quotes, newsletter, Boat Finder results) to the "enquiries" store.
import { enquiries, json, clean, notify, newId } from '../lib/shared.mjs';

const TYPES = new Set(['contact', 'service', 'breakdown', 'delivery-quote', 'newsletter', 'saved-list', 'finder-result', 'saved-boat']);
const FIELDS = ['name', 'email', 'phone', 'postcode', 'boat', 'topic', 'service', 'issue', 'location', 'message', 'page', 'timeframe', 'consent'];

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (body.company) return json({ ok: true }); // honeypot: bots fill the hidden field
  const type = TYPES.has(body.type) ? body.type : 'contact';
  const record = { id: newId(type === 'breakdown' ? 'sos' : 'enq'), createdAt: new Date().toISOString(), type, status: 'new' };
  for (const f of FIELDS) if (body[f]) record[f] = clean(body[f], f === 'message' ? 4000 : 300);
  if (!record.email && !record.phone) return json({ error: 'Please add a phone number or email' }, 400);
  if (record.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(record.email)) return json({ error: 'Please check your email' }, 400);
  await enquiries().setJSON(record.id, record);
  await notify(type === 'breakdown' ? 'breakdown' : 'enquiry', record);
  return json({ ok: true, id: record.id });
};

export const config = { path: '/api/enquiry' };

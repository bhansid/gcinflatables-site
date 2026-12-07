// GET /api/admin-data?store=orders|enquiries&format=json|csv   (header: Authorization: Bearer <ADMIN_PASSWORD>)
// PATCH /api/admin-data  { store, id, status }   update a record's status from the admin page.
import { orders, enquiries, json } from '../lib/shared.mjs';
import { timingSafeEqual } from 'node:crypto';

function authorised(req) {
  const want = process.env.ADMIN_PASSWORD || '';
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (want.length < 12 || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
const STORES = { orders, enquiries };

function toCsv(rows) {
  const flat = rows.map((r) => {
    const o = {};
    const walk = (obj, pre) => { for (const [k, v] of Object.entries(obj || {})) { if (v && typeof v === 'object') walk(v, pre + k + '.'); else o[pre + k] = v; } };
    walk(r, '');
    return o;
  });
  const cols = [...new Set(flat.flatMap(Object.keys))];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map(cell).join(','), ...flat.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
}

export default async (req) => {
  if (!authorised(req)) return json({ error: 'Unauthorised' }, 401);
  const url = new URL(req.url);

  if (req.method === 'PATCH') {
    const { store, id, status } = await req.json().catch(() => ({}));
    if (!STORES[store] || !id || !status) return json({ error: 'Bad request' }, 400);
    const s = STORES[store]();
    const rec = await s.get(id, { type: 'json' });
    if (!rec) return json({ error: 'Not found' }, 404);
    rec.status = String(status).slice(0, 40);
    rec.updatedAt = new Date().toISOString();
    await s.setJSON(id, rec);
    return json(rec);
  }

  const name = url.searchParams.get('store') || 'orders';
  if (!STORES[name]) return json({ error: 'Unknown store' }, 400);
  const s = STORES[name]();
  const { blobs } = await s.list();
  const rows = (await Promise.all(blobs.map((b) => s.get(b.key, { type: 'json' })))).filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (url.searchParams.get('format') === 'csv') {
    return new Response(toCsv(rows), { headers: { 'content-type': 'text/csv', 'content-disposition': `attachment; filename="gc-${name}.csv"` } });
  }
  return json({ count: rows.length, rows });
};

export const config = { path: '/api/admin-data' };

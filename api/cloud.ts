/**
 * /api/cloud: your planner in a Neon Postgres database, so every device shares the same data and photos.
 *   GET  ?op=status            → is a database connected? has a sync password been created?
 *   POST ?op=setup  {password} → first device creates the sync password
 *   POST ?op=check             → is my password right?
 *   POST ?op=push   {records}  → save local changes
 *   GET  ?op=pull&since=N      → changes from other devices
 * Every op except status/setup needs the header `x-planner-key: <sync password>`.
 * Connection string: DATABASE_URL (added automatically when you connect Neon in Vercel).
 */
import { neon } from '@neondatabase/serverless';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { checkPassword, ensureSchema, hasPassword, pull, push, setPassword, type PushRecord, type Query } from './_lib/cloudStore.js';
import { fail, jsonBody } from './_lib/http.js';

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL;

let ready: Promise<Query> | null = null;
function db(): Promise<Query> {
  ready ??= (async () => {
    const sql = neon(url()!);
    const q: Query = async (text, params) => (await sql.query(text, params ?? [])) as Record<string, unknown>[];
    await ensureSchema(q);
    return q;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const op = String(req.query.op ?? '');
  res.setHeader('Cache-Control', 'no-store');
  if (!url()) {
    if (op === 'status') return res.status(200).json({ configured: false, hasPassword: false });
    return fail(res, 503, 'No database connected yet. Connect Neon to this project in Vercel (see SETUP.md).', 'no_database');
  }
  let q: Query;
  try { q = await db(); } catch { return fail(res, 503, 'Couldn’t reach the database. Try again in a moment.', 'db_unreachable'); }

  try {
    if (op === 'status') return res.status(200).json({ configured: true, hasPassword: await hasPassword(q) });

    if (op === 'setup') {
      if (req.method !== 'POST') return fail(res, 405, 'Use POST');
      const password = String(jsonBody<{ password?: string }>(req)?.password ?? '');
      if (password.length < 8) return fail(res, 400, 'Use at least 8 characters.', 'weak_password');
      if (!(await setPassword(q, password))) return fail(res, 409, 'A sync password already exists. Enter it instead.', 'exists');
      return res.status(200).json({ ok: true });
    }

    // everything below needs the password
    const key = String(req.headers['x-planner-key'] ?? '');
    if (!(await checkPassword(q, key))) {
      await new Promise((r) => setTimeout(r, 800)); // slow down guessing
      return fail(res, 401, 'Wrong sync password.', 'unauthorized');
    }

    if (op === 'check') return res.status(200).json({ ok: true });
    if (op === 'push') {
      if (req.method !== 'POST') return fail(res, 405, 'Use POST');
      const records = jsonBody<{ records?: PushRecord[] }>(req)?.records;
      if (!Array.isArray(records) || records.length > 500) return fail(res, 400, 'Bad request', 'bad_request');
      return res.status(200).json(await push(q, records));
    }
    if (op === 'pull') {
      const since = Math.max(0, Number(req.query.since ?? 0) || 0);
      return res.status(200).json(await pull(q, since));
    }
    return fail(res, 400, 'Unknown op', 'bad_request');
  } catch (e) {
    console.error('cloud error', e);
    return fail(res, 500, 'The database had a hiccup. Your changes are safe on this device and will sync later.', 'db_error');
  }
}

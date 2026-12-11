/**
 * The cloud copy of the planner, in Postgres (Neon).
 * One generic table holds every record as JSON (last write wins by the time the change was made);
 * photo/sticker bytes live in a second table. `rev` is a global counter, so a device asks
 * "what changed since rev N?" to catch up.
 * Written against a tiny query function so it can be tested on a local Postgres too.
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Tables that sync. The cycle tracker (periods, cycleLogs), settings and local bookkeeping never do. */
export const SYNCED_TABLES = [
  'calendarItems', 'todos', 'priorities', 'habits', 'habitLogs', 'brainDump', 'countdowns', 'journal',
  'gratitude', 'dayDecor', 'photos', 'customStickers', 'bucket', 'moodboardItems', 'moodboardMeta', 'people', 'pageDecor', 'todoLists',
] as const;
const ALLOWED = new Set<string>(SYNCED_TABLES);

export async function ensureSchema(q: Query) {
  await q(`CREATE SEQUENCE IF NOT EXISTS planner_rev`);
  await q(`CREATE TABLE IF NOT EXISTS planner_records (
    tbl text NOT NULL, id text NOT NULL, data jsonb, deleted boolean NOT NULL DEFAULT false,
    updated_at bigint NOT NULL, rev bigint NOT NULL, has_blob boolean NOT NULL DEFAULT false,
    PRIMARY KEY (tbl, id))`);
  await q(`CREATE INDEX IF NOT EXISTS planner_records_rev ON planner_records (rev)`);
  await q(`CREATE TABLE IF NOT EXISTS planner_blobs (tbl text NOT NULL, id text NOT NULL, mime text, bytes bytea, PRIMARY KEY (tbl, id))`);
  await q(`CREATE TABLE IF NOT EXISTS planner_meta (key text PRIMARY KEY, value text NOT NULL)`);
}

/* ------------------------------ password ------------------------------ */
export async function hasPassword(q: Query) {
  return (await q(`SELECT 1 FROM planner_meta WHERE key = 'password'`)).length > 0;
}
export async function setPassword(q: Query, password: string): Promise<boolean> {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 32).toString('hex');
  // only the first device may set it (ON CONFLICT DO NOTHING); later changes need the old one
  const rows = await q(`INSERT INTO planner_meta (key, value) VALUES ('password', $1) ON CONFLICT (key) DO NOTHING RETURNING key`, [`${salt}:${hash}`]);
  return rows.length > 0;
}
export async function checkPassword(q: Query, password: string): Promise<boolean> {
  const row = (await q(`SELECT value FROM planner_meta WHERE key = 'password'`))[0];
  if (!row || !password) return false;
  const [salt, hash] = String(row.value).split(':');
  const got = scryptSync(password, salt, 32);
  const want = Buffer.from(hash, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

/* ------------------------------ push / pull ------------------------------ */
export interface PushRecord {
  tbl: string; id: string; deleted?: boolean; updatedAt: number;
  data?: Record<string, unknown>;
  blob?: { mime: string; b64: string };
}

/** Save changes. An older change never overwrites a newer one (last write wins). */
export async function push(q: Query, records: PushRecord[]): Promise<{ saved: number; skipped: number }> {
  let saved = 0, skipped = 0;
  for (const r of records) {
    if (!ALLOWED.has(r.tbl) || typeof r.id !== 'string' || !r.id || !Number.isFinite(r.updatedAt)) { skipped++; continue; }
    const rows = await q(
      `INSERT INTO planner_records (tbl, id, data, deleted, updated_at, rev, has_blob)
       VALUES ($1, $2, $3::jsonb, $4, $5, nextval('planner_rev'), $6)
       ON CONFLICT (tbl, id) DO UPDATE SET data = EXCLUDED.data, deleted = EXCLUDED.deleted,
         updated_at = EXCLUDED.updated_at, rev = EXCLUDED.rev, has_blob = EXCLUDED.has_blob
       WHERE planner_records.updated_at <= EXCLUDED.updated_at
       RETURNING rev`,
      [r.tbl, r.id, r.deleted ? null : JSON.stringify(r.data ?? {}), !!r.deleted, Math.round(r.updatedAt), !!r.blob && !r.deleted],
    );
    if (!rows.length) { skipped++; continue; } // the cloud already has something newer
    if (r.deleted) await q(`DELETE FROM planner_blobs WHERE tbl = $1 AND id = $2`, [r.tbl, r.id]);
    else if (r.blob) {
      await q(
        `INSERT INTO planner_blobs (tbl, id, mime, bytes) VALUES ($1, $2, $3, decode($4, 'base64'))
         ON CONFLICT (tbl, id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes`,
        [r.tbl, r.id, r.blob.mime, r.blob.b64],
      );
    }
    saved++;
  }
  return { saved, skipped };
}

export interface PulledRecord { tbl: string; id: string; deleted: boolean; updatedAt: number; data: Record<string, unknown> | null; blob?: { mime: string; b64: string } }

/** Everything changed after `since`, in order, capped so one response stays well under Vercel's 4.5 MB limit */
export async function pull(q: Query, since: number, maxBytes = 3_000_000): Promise<{ records: PulledRecord[]; cursor: number; more: boolean }> {
  const rows = await q(
    `SELECT tbl, id, data, deleted, updated_at, rev, has_blob FROM planner_records WHERE rev > $1 ORDER BY rev LIMIT 300`, [since],
  );
  const out: PulledRecord[] = [];
  let bytes = 0, cursor = since;
  for (const row of rows) {
    const rec: PulledRecord = {
      tbl: String(row.tbl), id: String(row.id), deleted: !!row.deleted, updatedAt: Number(row.updated_at),
      data: (typeof row.data === 'string' ? JSON.parse(row.data) : row.data) as Record<string, unknown> | null,
    };
    let size = JSON.stringify(rec.data ?? {}).length;
    if (row.has_blob && !row.deleted) {
      const b = (await q(`SELECT mime, encode(bytes, 'base64') AS b64 FROM planner_blobs WHERE tbl = $1 AND id = $2`, [row.tbl, row.id]))[0];
      if (b) { rec.blob = { mime: String(b.mime), b64: String(b.b64).replace(/\s+/g, '') }; size += rec.blob.b64.length; }
    }
    // always send at least one record, so a single big photo can't stall the sync
    if (out.length && bytes + size > maxBytes) return { records: out, cursor, more: true };
    out.push(rec); bytes += size; cursor = Number(row.rev);
  }
  return { records: out, cursor, more: rows.length === 300 };
}

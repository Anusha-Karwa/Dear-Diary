/**
 * Cloud sync with Neon (through /api/cloud), so your phone and laptop share one planner,
 * photos included.
 *
 * - Every local change to a synced table goes into `db.outbox` (via Dexie hooks).
 * - push(): sends outbox changes (photos/stickers as base64), a few at a time.
 * - pull(): fetches what other devices changed since our cursor and applies it.
 *   Pulled writes run in transactions we remember, so the hooks don't queue them back up.
 * - Last write wins, by the time the change was made. A pending local change always beats a pulled one.
 * - Never synced: the cycle tracker (periods, cycleLogs), settings, and sample data.
 */
import Dexie, { type Transaction } from 'dexie';
import { useSyncExternalStore } from 'react';
import { db } from './db';

export const SYNCED = [
  'calendarItems', 'todos', 'priorities', 'habits', 'habitLogs', 'brainDump', 'countdowns', 'journal',
  'gratitude', 'dayDecor', 'photos', 'customStickers', 'bucket', 'moodboardItems', 'moodboardMeta', 'people', 'pageDecor', 'todoLists',
] as const;
const BLOB_TABLES = new Set(['photos', 'customStickers']);
const PASS_KEY = 'planner-cloud-key';
const CURSOR_KEY = 'planner-cloud-cursor';

/* ----------------------------- status ----------------------------- */
export type CloudState = 'off' | 'syncing' | 'synced' | 'offline' | 'error' | 'locked';
let status: { state: CloudState; message?: string; lastSync?: number; pending?: number } = { state: 'off' };
const subs = new Set<() => void>();
const setStatus = (p: Partial<typeof status>) => { status = { ...status, ...p }; subs.forEach((f) => f()); };
export const useCloudStatus = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => status);

export const cloudPassword = () => localStorage.getItem(PASS_KEY);
const cursor = () => Number(localStorage.getItem(CURSOR_KEY) ?? 0) || 0;

/* ----------------------------- API ----------------------------- */
class CloudError extends Error { constructor(m: string, public code?: string, public status?: number) { super(m); } }
async function api<T>(op: string, init: RequestInit & { query?: string } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/cloud?op=${op}${init.query ?? ''}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'x-planner-key': cloudPassword() ?? '', ...(init.headers ?? {}) },
    });
  } catch { throw new CloudError('You’re offline', 'offline'); }
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new CloudError(data?.error ?? `Cloud error ${r.status}`, data?.code, r.status);
  return data as T;
}

export const cloudStatus = () => api<{ configured: boolean; hasPassword: boolean }>('status');

/* ----------------------------- outbox (hooks) ----------------------------- */
/** transactions that are applying pulled changes: their writes must not be queued again */
const fromCloud = new WeakSet<Transaction>();
const isCloudTx = (tx?: Transaction) => { for (let t = tx; t; t = t.parent) if (fromCloud.has(t)) return true; return false; };

let pushTimer: ReturnType<typeof setTimeout> | undefined;
function queue(t: string, id: unknown) {
  const key = String(id);
  // after the current transaction, so the outbox write can't break it
  setTimeout(() => {
    void db.outbox.put({ key: `${t}|${key}`, t, id: key, at: Date.now() }).then(() => {
      if (cloudPassword()) { clearTimeout(pushTimer); pushTimer = setTimeout(() => void syncNow(), 2500); }
    });
  }, 0);
}

let hooked = false;
function installHooks() {
  if (hooked) return;
  hooked = true;
  for (const name of SYNCED) {
    const table = db.table(name);
    table.hook('creating', function (primKey, obj: { sample?: boolean }, tx) {
      if (isCloudTx(tx) || obj?.sample) return;
      this.onsuccess = (key) => queue(name, key ?? primKey);
    });
    table.hook('updating', function (_mods, primKey, obj: { sample?: boolean }, tx) {
      if (isCloudTx(tx) || obj?.sample) return;
      this.onsuccess = () => queue(name, primKey);
    });
    table.hook('deleting', function (primKey, obj: { sample?: boolean }, tx) {
      if (isCloudTx(tx) || obj?.sample) return;
      this.onsuccess = () => queue(name, primKey);
    });
  }
}

/** Queue everything you made yourself (not sample data), e.g. when first connecting a device */
async function queueAll() {
  const now = Date.now();
  for (const name of SYNCED) {
    const table = db.table(name);
    const keyPath = table.schema.primKey.keyPath as string;
    const rows = await table.filter((r: { sample?: boolean }) => !r.sample).toArray();
    await db.outbox.bulkPut(rows.map((r) => ({ key: `${name}|${r[keyPath]}`, t: name, id: String(r[keyPath]), at: now })));
  }
}

/* ----------------------------- push / pull ----------------------------- */
const toB64 = (b: Blob) => new Promise<string>((res, rej) => {
  const fr = new FileReader();
  fr.onload = () => res(String(fr.result).split(',')[1] ?? '');
  fr.onerror = () => rej(fr.error);
  fr.readAsDataURL(b);
});
const fromB64 = (b64: string, mime: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
};

async function push(): Promise<number> {
  let sent = 0;
  for (;;) {
    const entries = await db.outbox.orderBy('at').limit(40).toArray();
    if (!entries.length) return sent;
    const records = [];
    let size = 0;
    const included: typeof entries = [];
    for (const e of entries) {
      const row = await db.table(e.t).get(e.id);
      let rec: Record<string, unknown>;
      if (!row) rec = { tbl: e.t, id: e.id, deleted: true, updatedAt: e.at };
      else {
        const { blob, ...data } = row as { blob?: Blob } & Record<string, unknown>;
        rec = { tbl: e.t, id: e.id, updatedAt: e.at, data };
        if (BLOB_TABLES.has(e.t) && blob instanceof Blob) rec.blob = { mime: blob.type || 'image/jpeg', b64: await toB64(blob) };
      }
      const s = JSON.stringify(rec).length;
      if (included.length && size + s > 3_000_000) break; // keep each request under Vercel's 4.5 MB limit
      records.push(rec); included.push(e); size += s;
    }
    await api('push', { method: 'POST', body: JSON.stringify({ records }) });
    // only clear entries that didn't change again while we were sending
    await db.transaction('rw', db.outbox, async () => {
      for (const e of included) {
        const cur = await db.outbox.get(e.key);
        if (cur && cur.at === e.at) await db.outbox.delete(e.key);
      }
    });
    sent += included.length;
    setStatus({ pending: await db.outbox.count() });
  }
}

interface Pulled { tbl: string; id: string; deleted: boolean; updatedAt: number; data: Record<string, unknown> | null; blob?: { mime: string; b64: string } }

async function pull(): Promise<number> {
  let applied = 0;
  for (;;) {
    const r = await api<{ records: Pulled[]; cursor: number; more: boolean }>('pull', { query: `&since=${cursor()}` });
    if (r.records.length) {
      const pending = new Set((await db.outbox.toArray()).map((e) => e.key));
      const tables = [...new Set(r.records.map((x) => x.tbl))].filter((t) => (SYNCED as readonly string[]).includes(t));
      await db.transaction('rw', tables.map((t) => db.table(t)), async () => {
        fromCloud.add(Dexie.currentTransaction as Transaction);
        for (const rec of r.records) {
          if (!tables.includes(rec.tbl) || pending.has(`${rec.tbl}|${rec.id}`)) continue; // our unsent change wins
          const table = db.table(rec.tbl);
          if (rec.deleted) await table.delete(rec.id);
          else if (rec.data) await table.put(rec.blob ? { ...rec.data, blob: fromB64(rec.blob.b64, rec.blob.mime) } : rec.data);
          applied++;
        }
      });
    }
    localStorage.setItem(CURSOR_KEY, String(r.cursor));
    if (!r.more || !r.records.length) return applied;
  }
}

let running: Promise<void> | null = null;
/** Push local changes, then pull everyone else's. Safe to call often. */
export function syncNow(): Promise<void> {
  if (!cloudPassword()) return Promise.resolve();
  running ??= (async () => {
    setStatus({ state: 'syncing', message: undefined });
    try {
      await push();
      await pull();
      setStatus({ state: 'synced', lastSync: Date.now(), pending: await db.outbox.count() });
    } catch (e) {
      const err = e as CloudError;
      if (err.code === 'offline') setStatus({ state: 'offline', message: 'Changes will sync when you’re back online' });
      else if (err.code === 'unauthorized') setStatus({ state: 'locked', message: 'The sync password changed. Enter it again in Settings.' });
      else setStatus({ state: 'error', message: err.message });
    } finally {
      running = null;
    }
  })();
  return running;
}

/* ----------------------------- connect / disconnect ----------------------------- */
/** First device: create the sync password and upload everything */
export async function createCloud(password: string) {
  await api('setup', { method: 'POST', body: JSON.stringify({ password }) });
  localStorage.setItem(PASS_KEY, password);
  localStorage.setItem(CURSOR_KEY, '0');
  await queueAll();
  await syncNow();
}

/** Another device: enter the existing password, download everything, upload what's here */
export async function joinCloud(password: string) {
  localStorage.setItem(PASS_KEY, password);
  try { await api('check', { method: 'POST' }); } catch (e) { localStorage.removeItem(PASS_KEY); throw e; }
  localStorage.setItem(CURSOR_KEY, '0');
  await queueAll();
  await syncNow();
}

export function leaveCloud() {
  localStorage.removeItem(PASS_KEY);
  localStorage.removeItem(CURSOR_KEY);
  setStatus({ state: 'off', message: undefined });
}

/** Call once at start: records local changes, and syncs on open, every minute and when you come back */
export function startCloudSync() {
  installHooks();
  if (!cloudPassword()) { setStatus({ state: 'off' }); return () => {}; }
  void syncNow();
  const t = setInterval(() => void syncNow(), 60_000);
  const vis = () => document.visibilityState === 'visible' && void syncNow();
  const online = () => void syncNow();
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('online', online);
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', online); };
}

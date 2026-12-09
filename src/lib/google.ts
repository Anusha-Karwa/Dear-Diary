/**
 * Google Calendar two-way sync.
 * - Sign-in: Google Identity Services token client (scope calendar.events). Access tokens last ~1h;
 *   when one expires we ask you to tap "reconnect" (browsers block surprise pop-ups).
 * - App → Google: every create/update/delete of events, reminders, dated to-dos (and, if you turn it on,
 *   birthdays/anniversaries) is queued in IndexedDB and pushed, so offline changes go up later.
 * - Google → app: events that weren't made by the planner are pulled for the visible calendar range.
 * - The cycle tracker is never part of any of this: its tables have no hook into the store's change events.
 */
import { addDays, addMinutes, format } from 'date-fns';
import { useSyncExternalStore } from 'react';
import { occurrenceIn } from './calendar';
import { db } from './db';
import { fromKey, toKey } from './dates';
import { onChange, type Change } from './store';
import { getSettings, updateSettings } from '@/hooks/useSettings';
import type { CalendarItem, DateKey, Person, Todo } from './types';

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TOKEN_KEY = 'planner-gcal-token';
const QUEUE_KEY = 'gcal-queue';

/* ----------------------------- status ----------------------------- */
export type SyncState = 'disconnected' | 'synced' | 'syncing' | 'offline' | 'needs-auth' | 'error';
let status: { state: SyncState; message?: string; lastSync?: number } = { state: 'disconnected' };
const subs = new Set<() => void>();
function setStatus(next: Partial<typeof status>) {
  status = { ...status, ...next };
  subs.forEach((f) => f());
}
export function useSyncStatus() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => status);
}

/* ----------------------------- auth ----------------------------- */
interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface GoogleOAuth {
  initTokenClient(cfg: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }): { requestAccessToken(o?: { prompt?: string }): void };
  revoke(token: string, done?: () => void): void;
}
const gis = () => (window as unknown as { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google?.accounts?.oauth2;

let gisLoading: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (gis()) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisLoading = null; reject(new Error('Couldn’t load Google sign-in. Are you online?')); };
    document.head.appendChild(s);
  });
  return gisLoading;
}

function savedToken(): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as { v: string; exp: number } | null;
    return t && t.exp > Date.now() + 60_000 ? t.v : null;
  } catch { return null; }
}

/** Ask Google for an access token. Must be called from a tap/click (it may open a pop-up). */
async function requestToken(prompt: '' | 'consent'): Promise<string> {
  if (!GOOGLE_CLIENT_ID) throw new Error('VITE_GOOGLE_CLIENT_ID isn’t set (see SETUP.md).');
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = gis()!.initTokenClient({
      client_id: GOOGLE_CLIENT_ID, scope: SCOPE,
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error ?? 'Google sign-in was cancelled'));
        localStorage.setItem(TOKEN_KEY, JSON.stringify({ v: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }));
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'Google sign-in was closed' : 'Google sign-in failed')),
    });
    client.requestAccessToken({ prompt });
  });
}

/** Connect (first time) or reconnect after the token expired */
export async function connectGoogle(first = false) {
  await requestToken(first ? 'consent' : '');
  await updateSettings({ google: { connected: true } });
  if (first) await queueExisting();
  await syncNow();
}

export async function disconnectGoogle() {
  const t = savedToken();
  if (t) { try { await loadGis(); gis()?.revoke(t); } catch { /* already offline: fine */ } }
  localStorage.removeItem(TOKEN_KEY);
  await db.meta.delete(QUEUE_KEY);
  await updateSettings({ google: { connected: false } });
  setStatus({ state: 'disconnected', message: undefined });
}

/* ----------------------------- API ----------------------------- */
class NeedsAuth extends Error {}
class Offline extends Error {}

async function api<T>(method: string, url: string, body?: unknown): Promise<T | null> {
  const token = savedToken();
  if (!token) throw new NeedsAuth();
  if (!navigator.onLine) throw new Offline();
  let r: Response;
  try {
    r = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Offline(); }
  if (r.status === 401) { localStorage.removeItem(TOKEN_KEY); throw new NeedsAuth(); }
  if (method === 'DELETE' && (r.status === 404 || r.status === 410)) return null; // already gone
  if (!r.ok) {
    const msg = ((await r.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message;
    throw Object.assign(new Error(msg ?? `Google said ${r.status}`), { status: r.status });
  }
  return r.status === 204 ? null : ((await r.json()) as T);
}

/* ----------------------------- mapping ----------------------------- */
interface GEvent {
  id?: string; summary?: string; description?: string; status?: string;
  start?: { date?: string; dateTime?: string; timeZone?: string };
  end?: { date?: string; dateTime?: string; timeZone?: string };
  recurrence?: string[]; transparency?: string;
  reminders?: { useDefault: boolean; overrides?: { method: string; minutes: number }[] };
  extendedProperties?: { private?: Record<string, string> };
}
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const FOOTER = '\n\n✿ from my 2027 planner';
const allDay = (date: DateKey) => ({ start: { date }, end: { date: toKey(addDays(fromKey(date), 1)) } });
const timed = (date: DateKey, time: string, endTime?: string, minutes = 60) => {
  const start = new Date(`${date}T${time}:00`);
  let end = endTime ? new Date(`${date}T${endTime}:00`) : addMinutes(start, minutes);
  if (end <= start) end = addMinutes(start, minutes);
  const f = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm:ss");
  return { start: { dateTime: f(start), timeZone: tz() }, end: { dateTime: f(end), timeZone: tz() } };
};
const mark = (table: string, id: string) => ({ extendedProperties: { private: { plannerId: id, plannerTable: table } } });

export function calendarItemToGoogle(c: CalendarItem): GEvent {
  const desc = (c.notes ?? '') + (c.fromGoogle ? '' : FOOTER);
  if (c.kind === 'reminder') {
    return {
      summary: `⏰ ${c.title}`, description: desc, ...timed(c.date, c.time ?? '09:00', undefined, 15),
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] }, ...mark('calendarItems', c.id),
    };
  }
  return { summary: c.title, description: desc, ...(c.time ? timed(c.date, c.time, c.endTime) : allDay(c.date)), ...(c.fromGoogle ? {} : mark('calendarItems', c.id)) };
}
export function todoToGoogle(t: Todo): GEvent {
  return { summary: `${t.done ? '✅' : '☐'} ${t.title}`, description: `To-do${t.category ? ` · ${t.category}` : ''}${FOOTER}`, ...allDay(t.date!), transparency: 'transparent', ...mark('todos', t.id) };
}
export function personToGoogle(p: Person): GEvent {
  const y = new Date().getFullYear();
  const label = p.type === 'birthday' ? `🎂 ${p.name}’s birthday` : p.type === 'anniversary' ? `💞 ${p.name}’s anniversary` : `🎉 ${p.name}`;
  return {
    summary: label, description: (p.notes ?? '') + FOOTER, ...allDay(toKey(occurrenceIn(p, y))),
    recurrence: ['RRULE:FREQ=YEARLY'], transparency: 'transparent', ...mark('people', p.id),
  };
}

/* ----------------------------- push queue ----------------------------- */
async function readQueue(): Promise<Change[]> {
  return ((await db.meta.get(QUEUE_KEY))?.value as Change[] | undefined) ?? [];
}
/** Add a change, keeping only the newest one per record */
async function enqueue(c: Change) {
  const q = (await readQueue()).filter((x) => !(x.table === c.table && x.id === c.id));
  await db.meta.put({ key: QUEUE_KEY, value: [...q, c] });
}

let flushTimer: ReturnType<typeof setTimeout> | undefined;
const scheduleFlush = (ms = 700) => { clearTimeout(flushTimer); flushTimer = setTimeout(() => void flush(), ms); };

/** Upload one change. Returns normally when done (or when there's nothing to do). */
async function pushOne(c: Change) {
  const settings = await getSettings();
  const save = (gid: string | undefined) => {
    // write the Google id straight to the db (not through the store, which would queue another push)
    if (c.table === 'todos') return db.todos.update(c.id, { googleEventId: gid });
    if (c.table === 'calendarItems') return db.calendarItems.update(c.id, { googleEventId: gid });
    return db.people.update(c.id, { googleEventId: gid });
  };
  const record = c.op === 'delete' ? undefined : await (c.table === 'todos' ? db.todos.get(c.id) : c.table === 'calendarItems' ? db.calendarItems.get(c.id) : db.people.get(c.id));
  const gid = record?.googleEventId ?? c.googleEventId;

  let body: GEvent | null = null;
  if (record && c.table === 'todos' && (record as Todo).date) body = todoToGoogle(record as Todo);
  if (record && c.table === 'calendarItems' && (record as CalendarItem).kind !== 'note') body = calendarItemToGoogle(record as CalendarItem);
  if (record && c.table === 'people' && settings.google.syncBirthdays && (record as Person).syncToGoogle) body = personToGoogle(record as Person);

  if (!body) {
    // deleted locally, or no longer something that syncs (undated to-do, birthday sync off)
    if (gid) { await api('DELETE', `${EVENTS}/${encodeURIComponent(gid)}`); if (record) await save(undefined); }
    return;
  }
  if (gid) {
    try { await api('PATCH', `${EVENTS}/${encodeURIComponent(gid)}`, body); return; }
    catch (e) { if ((e as { status?: number }).status !== 404 && (e as { status?: number }).status !== 410) throw e; } // deleted in Google: create again
  }
  const created = await api<GEvent>('POST', EVENTS, body);
  if (created?.id) await save(created.id);
}

let flushing = false;
async function flush(): Promise<void> {
  if (flushing) { scheduleFlush(1000); return; }
  if (!(await getSettings()).google.connected) return;
  flushing = true;
  try {
    for (;;) {
      const [next] = await readQueue();
      if (!next) break;
      setStatus({ state: 'syncing' });
      try {
        await pushOne(next);
      } catch (e) {
        if (e instanceof NeedsAuth) return setStatus({ state: 'needs-auth', message: 'Tap to reconnect Google' });
        if (e instanceof Offline) return setStatus({ state: 'offline', message: 'Changes will sync when you’re back online' });
        setStatus({ state: 'error', message: (e as Error).message });
        // a change Google refuses would block the queue forever: drop it and carry on
      }
      const q = await readQueue();
      await db.meta.put({ key: QUEUE_KEY, value: q.filter((x) => !(x.table === next.table && x.id === next.id && x.op === next.op)) });
    }
    if (status.state === 'syncing') setStatus({ state: 'synced', message: undefined, lastSync: Date.now() });
  } finally {
    flushing = false;
  }
}

/** On first connect, send upcoming things you made yourself (sample data is left out) */
async function queueExisting() {
  const today = toKey(new Date());
  const [items, todos, people] = await Promise.all([
    db.calendarItems.where('date').aboveOrEqual(today).filter((c) => !c.sample && !c.fromGoogle && !c.googleEventId && c.kind !== 'note').toArray(),
    db.todos.where('date').aboveOrEqual(today).filter((t) => !t.sample && !t.googleEventId).toArray(),
    db.people.filter((p) => !p.sample && p.syncToGoogle && !p.googleEventId).toArray(),
  ]);
  for (const c of items) await enqueue({ table: 'calendarItems', op: 'put', id: c.id });
  for (const t of todos) await enqueue({ table: 'todos', op: 'put', id: t.id });
  for (const p of people) await enqueue({ table: 'people', op: 'put', id: p.id });
}

/** Birthday sync switched on/off: add or remove those events */
export async function setBirthdaySync(on: boolean) {
  await updateSettings({ google: { syncBirthdays: on } });
  for (const p of await db.people.filter((x) => x.syncToGoogle || !!x.googleEventId).toArray()) {
    await enqueue({ table: 'people', op: 'put', id: p.id });
  }
  scheduleFlush(100);
}

/* ----------------------------- pull ----------------------------- */
let lastRange: [DateKey, DateKey] | null = null;

/** Fetch Google events for [start, end] and mirror the ones not made by the planner. */
export async function pull(start: DateKey, end: DateKey) {
  lastRange = [start, end];
  if (!(await getSettings()).google.connected) return;
  setStatus({ state: 'syncing' });
  try {
    const params = new URLSearchParams({
      timeMin: new Date(`${start}T00:00:00`).toISOString(),
      timeMax: addDays(new Date(`${end}T00:00:00`), 1).toISOString(),
      singleEvents: 'true', maxResults: '2500', orderBy: 'startTime',
    });
    const res = await api<{ items: GEvent[] }>('GET', `${EVENTS}?${params}`);
    const theirs = (res?.items ?? []).filter((e) => e.status !== 'cancelled' && !e.extendedProperties?.private?.plannerId);
    const seen = new Set<string>();
    for (const e of theirs) {
      if (!e.id || !e.start) continue;
      seen.add(e.id);
      const startAt = e.start.dateTime ? new Date(e.start.dateTime) : null;
      const endAt = e.end?.dateTime ? new Date(e.end.dateTime) : null;
      const date = startAt ? toKey(startAt) : e.start.date!;
      const data: Partial<CalendarItem> = {
        title: e.summary || '(no title)', date, kind: 'event', fromGoogle: true, googleEventId: e.id,
        time: startAt ? format(startAt, 'HH:mm') : undefined,
        endTime: endAt && toKey(endAt) === date ? format(endAt, 'HH:mm') : undefined,
        notes: e.description?.slice(0, 2000), updatedAt: Date.now(),
      };
      const existing = await db.calendarItems.where('googleEventId').equals(e.id).first();
      if (existing) await db.calendarItems.update(existing.id, data);
      else await db.calendarItems.add({ id: `g-${e.id}`, createdAt: Date.now(), color: 'baby', ...data } as CalendarItem);
    }
    // deleted in Google → remove the mirror (only within the range we just fetched)
    const stale = await db.calendarItems.where('date').between(start, end, true, true).filter((c) => !!c.fromGoogle && !seen.has(c.googleEventId!)).toArray();
    await db.calendarItems.bulkDelete(stale.map((c) => c.id));
    setStatus({ state: 'synced', message: undefined, lastSync: Date.now() });
    await updateSettings({ google: { lastSync: Date.now() } });
  } catch (e) {
    if (e instanceof NeedsAuth) setStatus({ state: 'needs-auth', message: 'Tap to reconnect Google' });
    else if (e instanceof Offline) setStatus({ state: 'offline', message: 'You’re offline' });
    else setStatus({ state: 'error', message: (e as Error).message });
  }
}

/** Push pending changes, then refresh the visible range */
export async function syncNow() {
  await flush();
  if (lastRange) await pull(...lastRange);
  else if (status.state === 'syncing') setStatus({ state: 'synced', lastSync: Date.now() });
}

/** Start listening for changes. Call once at app start. */
export function startGoogleSync() {
  const off = onChange((c) => {
    void getSettings().then((s) => {
      if (!s.google.connected) return;
      void enqueue(c).then(() => scheduleFlush());
    });
  });
  const online = () => { if (status.state === 'offline') void syncNow(); };
  const offline = () => { if (status.state !== 'disconnected') setStatus({ state: 'offline', message: 'You’re offline' }); };
  window.addEventListener('online', online);
  window.addEventListener('offline', offline);
  void getSettings().then((s) => {
    if (!s.google.connected) return setStatus({ state: 'disconnected' });
    setStatus({ state: savedToken() ? 'synced' : 'needs-auth', message: savedToken() ? undefined : 'Tap to reconnect Google', lastSync: s.google.lastSync });
    scheduleFlush(1500);
  });
  return () => { off(); window.removeEventListener('online', online); window.removeEventListener('offline', offline); };
}

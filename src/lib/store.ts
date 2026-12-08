/**
 * All writes go through here, never straight to `db` from components.
 * Keeping them in one place means Google Calendar sync (stage 7) can hook into
 * every create/update/delete through `onChange` without touching the UI.
 */
import { addDays } from 'date-fns';
import { db, newId, stamp } from './db';
import { fromKey, todayKey, toKey } from './dates';
import { pastelFor } from './random';
import { resizeImage } from './photos';
import type {
  BrainDumpNote, BucketItem, CalendarItem, Countdown, DateKey, GratitudeDay, Habit, JournalEntry, PlacedSticker, Priority, Todo,
} from './types';

type Change = { table: 'todos' | 'calendarItems'; op: 'put' | 'delete'; id: string };
type Listener = (c: Change) => void;
const listeners = new Set<Listener>();
/** Subscribe to changes of syncable records. Returns an unsubscribe function. */
export const onChange = (fn: Listener) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (c: Change) => listeners.forEach((fn) => fn(c));

/* ------------------------------ To-dos ------------------------------ */
export const todos = {
  async add(input: { title: string; date?: DateKey; priority?: Priority; category?: string }) {
    const last = await db.todos.orderBy('order').last();
    const t: Todo = {
      id: newId(), ...stamp(), title: input.title.trim(), date: input.date, done: false,
      priority: input.priority ?? 'medium', category: input.category?.trim() || undefined, order: (last?.order ?? 0) + 1,
    };
    await db.todos.add(t);
    emit({ table: 'todos', op: 'put', id: t.id });
    return t;
  },
  async update(id: string, patch: Partial<Todo>) {
    await db.todos.update(id, { ...patch, updatedAt: Date.now() });
    emit({ table: 'todos', op: 'put', id });
  },
  async toggle(id: string) {
    const t = await db.todos.get(id);
    if (!t) return false;
    await todos.update(id, { done: !t.done, doneAt: t.done ? undefined : Date.now() });
    return !t.done;
  },
  move: (id: string, date: DateKey) => todos.update(id, { date }),
  async remove(id: string) {
    await db.todos.delete(id);
    emit({ table: 'todos', op: 'delete', id });
  },
  /** Persist a new order for the given ids */
  async reorder(ids: string[]) {
    await db.transaction('rw', db.todos, async () => {
      for (const [i, id] of ids.entries()) await db.todos.update(id, { order: i });
    });
  },
  /** Move every undone to-do from today and earlier to tomorrow. Returns how many moved. */
  async carryOver(): Promise<number> {
    const today = todayKey();
    const tomorrow = toKey(addDays(fromKey(today), 1));
    const due = await db.todos.where('date').belowOrEqual(today).filter((t) => !t.done).toArray();
    for (const t of due) await todos.update(t.id, { date: tomorrow });
    return due.length;
  },
};

/* --------------------- Events, reminders & notes --------------------- */
export const calendar = {
  async add(input: Omit<CalendarItem, 'id' | 'createdAt' | 'updatedAt'>) {
    const item: CalendarItem = { id: newId(), ...stamp(), ...input };
    item.color ??= pastelFor(item.id);
    await db.calendarItems.add(item);
    emit({ table: 'calendarItems', op: 'put', id: item.id });
    return item;
  },
  async update(id: string, patch: Partial<CalendarItem>) {
    // changing the date/time of a reminder re-arms its notification
    const rearm = 'date' in patch || 'time' in patch ? { notified: false } : {};
    await db.calendarItems.update(id, { ...patch, ...rearm, updatedAt: Date.now() });
    emit({ table: 'calendarItems', op: 'put', id });
  },
  async remove(id: string) {
    await db.calendarItems.delete(id);
    emit({ table: 'calendarItems', op: 'delete', id });
  },
};

/* ---------------------------- Priorities ---------------------------- */
export async function setPriority(date: DateKey, index: number, patch: { text?: string; done?: boolean }) {
  const cur = (await db.priorities.get(date)) ?? { date, items: [0, 1, 2].map(() => ({ text: '', done: false })) };
  const items = cur.items.map((it, i) => (i === index ? { ...it, ...patch } : it));
  await db.priorities.put({ ...cur, items });
}

/* ------------------------------ Habits ------------------------------ */
export const habits = {
  async add(input: Pick<Habit, 'name' | 'emoji' | 'color'>) {
    const last = await db.habits.orderBy('order').last();
    await db.habits.add({ id: newId(), ...stamp(), ...input, order: (last?.order ?? 0) + 1 });
  },
  update: (id: string, patch: Partial<Habit>) => db.habits.update(id, { ...patch, updatedAt: Date.now() }),
  async remove(id: string) {
    await db.transaction('rw', db.habits, db.habitLogs, async () => {
      await db.habits.delete(id);
      await db.habitLogs.where('habitId').equals(id).delete();
    });
  },
  /** Tick/untick a day. Returns the new state. */
  async toggle(habitId: string, date: DateKey) {
    const id = `${habitId}:${date}`;
    if (await db.habitLogs.get(id)) { await db.habitLogs.delete(id); return false; }
    await db.habitLogs.add({ id, habitId, date });
    return true;
  },
};

/* ---------------------------- Brain dump ---------------------------- */
export const brainDump = {
  async add(text: string) {
    const id = newId();
    const n: BrainDumpNote = { id, ...stamp(), text: text.trim(), color: pastelFor(id) };
    await db.brainDump.add(n);
  },
  remove: (id: string) => db.brainDump.delete(id),
  async toTodo(id: string, date: DateKey) {
    const n = await db.brainDump.get(id);
    if (!n) return;
    await todos.add({ title: n.text, date });
    await db.brainDump.delete(id);
  },
  /** Append to today's journal entry (creating it if needed) */
  async toJournal(id: string) {
    const n = await db.brainDump.get(id);
    if (!n) return;
    const today = todayKey();
    const para = `<p>${escapeHtml(n.text)}</p>`;
    const existing = await db.journal.where('date').equals(today).first();
    if (existing) await db.journal.update(existing.id, { html: existing.html + para, updatedAt: Date.now() });
    else await db.journal.add({ id: newId(), ...stamp(), date: today, html: para, photoIds: [], stickers: [] });
    await db.brainDump.delete(id);
  },
  async toBucket(id: string) {
    const n = await db.brainDump.get(id);
    if (!n) return;
    const item: BucketItem = { id: newId(), ...stamp(), title: n.text, category: 'Personal', links: [], status: 'dreaming', proofPhotoIds: [] };
    await db.bucket.add(item);
    await db.brainDump.delete(id);
  },
};

/* ---------------------------- Countdowns ---------------------------- */
export const countdowns = {
  add: (input: Pick<Countdown, 'title' | 'emoji' | 'targetDate' | 'bucketItemId'>) =>
    db.countdowns.add({ id: newId(), ...stamp(), ...input }),
  remove: (id: string) => db.countdowns.delete(id),
};

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/* ------------------------------ Journal ------------------------------ */

export const journal = {
  async create(date: DateKey = todayKey()) {
    const e: JournalEntry = { id: newId(), ...stamp(), date, html: '', photoIds: [], stickers: [] };
    await db.journal.add(e);
    return e;
  },
  update: (id: string, patch: Partial<JournalEntry>) => db.journal.update(id, { ...patch, updatedAt: Date.now() }),
  /** Delete an entry and its photos */
  async remove(id: string) {
    await db.transaction('rw', db.journal, db.photos, async () => {
      await db.photos.where('ownerId').equals(id).delete();
      await db.journal.delete(id);
    });
  },
};

/* ----------------------------- Gratitude ----------------------------- */
export const gratitude = {
  async setLine(date: DateKey, index: number, text: string) {
    const cur = await db.gratitude.get(date);
    const lines = [...(cur?.lines ?? ['', '', ''])] as GratitudeDay['lines'];
    lines[index] = text;
    await db.gratitude.put({ date, lines, stickers: cur?.stickers ?? [], updatedAt: Date.now(), sample: cur?.sample });
  },
  async setStickers(date: DateKey, stickers: PlacedSticker[]) {
    const cur = await db.gratitude.get(date);
    await db.gratitude.put({ date, lines: cur?.lines ?? ['', '', ''], stickers, updatedAt: Date.now(), sample: cur?.sample });
  },
};

/** Stickers placed on a calendar day (day panel) */
export const setDayStickers = (date: DateKey, stickers: PlacedSticker[]) => db.dayDecor.put({ date, stickers });

/* --------------------------- Custom stickers --------------------------- */
export const customStickers = {
  async add(file: File) {
    const id = newId();
    await db.customStickers.add({ id, ...stamp(), name: file.name, blob: await resizeImage(file, 512, true) });
    return `c:${id}`;
  },
  remove: (id: string) => db.customStickers.delete(id),
};

/**
 * All writes go through here, never straight to `db` from components.
 * Keeping them in one place means Google Calendar sync (stage 7) can hook into
 * every create/update/delete through `onChange` without touching the UI.
 */
import { addDays } from 'date-fns';
import { db, newId, stamp } from './db';
import { fromKey, todayKey, toKey } from './dates';
import { pastelFor } from './random';
import { addPhotos, resizeImage } from './photos';
import type { BoardResult, BoardSection, LinkPreview } from './ai';
import type {
  BrainDumpNote, BucketCategory, BucketItem, CalendarItem, CycleDayLog, MoodboardItem, MoodboardMeta, Pastel, Period, Person, Countdown, DateKey, GratitudeDay, Habit, JournalEntry, PlacedSticker, Priority, Todo, TodoList,
} from './types';

/** A change to something that may sync to Google. Deletes carry the Google id, since the record is gone. */
export type Change = { table: 'todos' | 'calendarItems' | 'people'; op: 'put' | 'delete'; id: string; googleEventId?: string };
type Listener = (c: Change) => void;
const listeners = new Set<Listener>();
/** Subscribe to changes of syncable records. Returns an unsubscribe function. */
export const onChange = (fn: Listener) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (c: Change) => listeners.forEach((fn) => fn(c));
const emitPerson = (c: Omit<Change, 'table'>) => emit({ table: 'people', ...c });

/* ------------------------- Small to-do lists ------------------------- */
const LIST_COLORS: Pastel[] = ['blush', 'butter', 'mint', 'lavender', 'baby', 'peach'];
const LIST_EMOJI = ['📋', '🛒', '✈️', '📚', '🎁', '🏠', '💪', '🎀'];
export const todoLists = {
  async add(title = 'New list', emoji?: string) {
    const last = await db.todoLists.orderBy('order').last();
    const n = await db.todoLists.count();
    const l: TodoList = {
      id: newId(), ...stamp(), title: title.trim() || 'New list', emoji: emoji ?? LIST_EMOJI[n % LIST_EMOJI.length],
      color: LIST_COLORS[n % LIST_COLORS.length], items: [], order: (last?.order ?? 0) + 1,
    };
    await db.todoLists.add(l);
    return l;
  },
  update: (id: string, patch: Partial<TodoList>) => db.todoLists.update(id, { ...patch, updatedAt: Date.now() }),
  remove: (id: string) => db.todoLists.delete(id),
  /** change the items of one list in a single read-modify-write */
  async editItems(id: string, fn: (items: TodoList['items']) => TodoList['items']) {
    await db.transaction('rw', db.todoLists, async () => {
      const l = await db.todoLists.get(id);
      if (l) await db.todoLists.update(id, { items: fn(l.items), updatedAt: Date.now() });
    });
  },
  addItem: (id: string, text: string) =>
    todoLists.editItems(id, (items) => (text.trim() ? [...items, { id: newId(), text: text.trim(), done: false }] : items)),
  toggleItem: (id: string, itemId: string) =>
    todoLists.editItems(id, (items) => items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i))),
  renameItem: (id: string, itemId: string, text: string) =>
    todoLists.editItems(id, (items) => items.map((i) => (i.id === itemId ? { ...i, text } : i))),
  removeItem: (id: string, itemId: string) => todoLists.editItems(id, (items) => items.filter((i) => i.id !== itemId)),
  clearDone: (id: string) => todoLists.editItems(id, (items) => items.filter((i) => !i.done)),
};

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
    const t = await db.todos.get(id);
    await db.todos.delete(id);
    emit({ table: 'todos', op: 'delete', id, googleEventId: t?.googleEventId });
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
    const c = await db.calendarItems.get(id);
    await db.calendarItems.delete(id);
    emit({ table: 'calendarItems', op: 'delete', id, googleEventId: c?.googleEventId });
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
    await journal.appendToDay(todayKey(), n.text);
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
  /** Add a paragraph to that day's journal page (creating the page if needed). Returns the entry id. */
  async appendToDay(date: DateKey, text: string): Promise<string> {
    const para = `<p>${escapeHtml(text)}</p>`;
    const existing = await db.journal.where('date').equals(date).first();
    if (existing) {
      await db.journal.update(existing.id, { html: existing.html + para, updatedAt: Date.now() });
      return existing.id;
    }
    const e: JournalEntry = { id: newId(), ...stamp(), date, html: para, photoIds: [], stickers: [] };
    await db.journal.add(e);
    return e.id;
  },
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

/* --------------------------- Bucket list --------------------------- */

export const bucket = {
  async add(input: Pick<BucketItem, 'title' | 'category'> & Partial<Pick<BucketItem, 'emoji' | 'targetDate' | 'notes' | 'links'>>) {
    const item: BucketItem = { id: newId(), ...stamp(), links: [], status: 'dreaming', proofPhotoIds: [], ...input };
    await db.bucket.add(item);
    return item;
  },
  update: (id: string, patch: Partial<BucketItem>) => db.bucket.update(id, { ...patch, updatedAt: Date.now() }),
  markDone: (id: string) => bucket.update(id, { status: 'done', doneAt: Date.now() }),
  markDreaming: (id: string) => bucket.update(id, { status: 'dreaming', doneAt: undefined }),
  async addProof(id: string, files: File[]) {
    const ids = await addPhotos(files, 'bucket-proof', id);
    const cur = await db.bucket.get(id);
    await bucket.update(id, { proofPhotoIds: [...(cur?.proofPhotoIds ?? []), ...ids] });
    return ids.length;
  },
  async removeProof(id: string, photoId: string) {
    const cur = await db.bucket.get(id);
    await db.photos.delete(photoId);
    await bucket.update(id, { proofPhotoIds: (cur?.proofPhotoIds ?? []).filter((p) => p !== photoId) });
  },
  /** Delete the dream, its moodboard, photos and linked countdowns */
  async remove(id: string) {
    await db.transaction('rw', [db.bucket, db.moodboardItems, db.moodboardMeta, db.photos, db.countdowns], async () => {
      await db.photos.where('ownerId').equals(id).delete();
      await db.moodboardItems.where('bucketId').equals(id).delete();
      await db.moodboardMeta.delete(id);
      await db.countdowns.where('bucketItemId').equals(id).delete();
      await db.bucket.delete(id);
    });
  },
};

export const BUCKET_CATEGORIES: { id: BucketCategory; emoji: string; color: Pastel }[] = [
  { id: 'Travel', emoji: '✈️', color: 'baby' },
  { id: 'Food', emoji: '🍜', color: 'peach' },
  { id: 'Adventure', emoji: '🏔️', color: 'mint' },
  { id: 'Personal', emoji: '🌷', color: 'blush' },
  { id: 'Career', emoji: '💼', color: 'lavender' },
];

/* ---------------------------- Moodboards ---------------------------- */
const emptyMeta = (bucketId: string): MoodboardMeta => ({
  bucketId, palette: [], shotIdeas: [], outfitIdeas: [], places: [], transcripts: [], updatedAt: Date.now(),
});

async function nextOrder(bucketId: string) {
  const items = await db.moodboardItems.where('bucketId').equals(bucketId).toArray();
  return items.reduce((m, i) => Math.max(m, i.order), 0) + 1;
}

export const moodboard = {
  async addItem(bucketId: string, item: Omit<MoodboardItem, 'id' | 'createdAt' | 'updatedAt' | 'bucketId' | 'order'>) {
    await db.moodboardItems.add({ id: newId(), ...stamp(), bucketId, order: await nextOrder(bucketId), ...item });
  },
  async addUploads(bucketId: string, files: File[]) {
    const ids = await addPhotos(files, 'moodboard', bucketId);
    for (const photoId of ids) await moodboard.addItem(bucketId, { type: 'image', photoId });
    return ids.length;
  },
  addImageUrl: (bucketId: string, url: string) => moodboard.addItem(bucketId, { type: 'image', url }),
  addLink: (bucketId: string, p: LinkPreview) =>
    moodboard.addItem(bucketId, { type: 'link', url: p.url, title: p.title, description: p.description, favicon: p.favicon, previewImage: p.image }),
  addNote: (bucketId: string, text: string) => moodboard.addItem(bucketId, { type: 'note', text }),
  async removeItem(item: MoodboardItem) {
    if (item.photoId) await db.photos.delete(item.photoId);
    await db.moodboardItems.delete(item.id);
  },
  async patchMeta(bucketId: string, patch: Partial<MoodboardMeta>) {
    const cur = (await db.moodboardMeta.get(bucketId)) ?? emptyMeta(bucketId);
    await db.moodboardMeta.put({ ...cur, ...patch, updatedAt: Date.now() });
  },
  async removeIdea(bucketId: string, field: 'shotIdeas' | 'outfitIdeas' | 'places', index: number) {
    const cur = await db.moodboardMeta.get(bucketId);
    if (cur) await moodboard.patchMeta(bucketId, { [field]: cur[field].filter((_, i) => i !== index) });
  },
  /** Save what the AI came back with, for create / add-by-talking / regenerate-a-section */
  async applyAI(bucketId: string, r: BoardResult, mode: 'create' | 'add' | 'regenerate', section?: BoardSection, transcript?: string) {
    const cur = (await db.moodboardMeta.get(bucketId)) ?? emptyMeta(bucketId);
    const merge = (a: string[], b: string[]) => [...a, ...b.filter((x) => !a.some((y) => y.toLowerCase() === x.toLowerCase()))];
    let next: MoodboardMeta;
    if (mode === 'create') {
      next = { ...cur, title: r.title, palette: r.palette, shotIdeas: r.shotIdeas, outfitIdeas: r.outfitIdeas, places: r.places };
    } else if (mode === 'add') {
      next = { ...cur, title: cur.title || r.title, palette: r.palette.length ? r.palette : cur.palette,
        shotIdeas: merge(cur.shotIdeas, r.shotIdeas), outfitIdeas: merge(cur.outfitIdeas, r.outfitIdeas), places: merge(cur.places, r.places) };
    } else {
      next = { ...cur };
      if (section === 'palette') next.palette = r.palette;
      if (section === 'shotIdeas' || section === 'outfitIdeas' || section === 'places') next[section] = r[section];
    }
    if (transcript) next.transcripts = [...cur.transcripts, transcript];
    next.updatedAt = Date.now();
    await db.moodboardMeta.put(next);

    // photos: replaced on create / regenerate-images, appended on add
    if (mode === 'create' || (mode === 'regenerate' && section === 'images')) {
      await db.moodboardItems.where('bucketId').equals(bucketId).filter((i) => i.aiSection === 'images').delete();
    }
    for (const img of r.images) {
      await moodboard.addItem(bucketId, {
        type: 'image', url: img.url, title: img.alt, credit: img.credit, aiSection: 'images', width: img.width, height: img.height, externalId: img.id,
      });
    }
  },
};

/* ------------------------------ People ------------------------------ */

export const people = {
  async add(input: Omit<Person, 'id' | 'createdAt' | 'updatedAt'>) {
    const p: Person = { id: newId(), ...stamp(), ...input };
    await db.people.add(p);
    emitPerson({ op: 'put', id: p.id });
    return p;
  },
  async update(id: string, patch: Partial<Person>) {
    await db.people.update(id, { ...patch, updatedAt: Date.now() });
    emitPerson({ op: 'put', id });
  },
  async remove(id: string) {
    const p = await db.people.get(id);
    await db.people.delete(id);
    emitPerson({ op: 'delete', id, googleEventId: p?.googleEventId });
  },
};

/* ------------------------------- Cycle -------------------------------
 * PRIVATE: no change events are emitted for these tables, so the Google
 * sync can never see them. */
export const cycle = {
  async startPeriod(date: DateKey) {
    await db.periods.add({ id: newId(), ...stamp(), start: date });
  },
  updatePeriod: (id: string, patch: Partial<Pick<Period, 'start' | 'end'>>) => db.periods.update(id, { ...patch, updatedAt: Date.now() }),
  removePeriod: (id: string) => db.periods.delete(id),
  async setLog(date: DateKey, patch: Partial<Omit<CycleDayLog, 'date' | 'updatedAt'>>) {
    const cur = (await db.cycleLogs.get(date)) ?? { date, symptoms: [], updatedAt: 0 };
    await db.cycleLogs.put({ ...cur, ...patch, updatedAt: Date.now() });
  },
};

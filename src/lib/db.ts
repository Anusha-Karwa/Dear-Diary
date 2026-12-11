import Dexie, { type Table } from 'dexie';
import type {
  BrainDumpNote, BucketItem, CalendarItem, Countdown, CustomSticker, CycleDayLog,
  DailyPriorities, DayDecor, GratitudeDay, Habit, HabitLog, JournalEntry, MoodboardItem,
  MoodboardMeta, PageDecor, Period, Person, Photo, Settings, Todo, TodoList,
} from './types';

/**
 * All app data lives in IndexedDB on this device (photos as Blobs).
 * To add a table later: add it here, bump the version with a new
 * `this.version(n).stores({...})` block (Dexie keeps old versions for migrations).
 */
export class PlannerDB extends Dexie {
  calendarItems!: Table<CalendarItem, string>;
  todos!: Table<Todo, string>;
  priorities!: Table<DailyPriorities, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  brainDump!: Table<BrainDumpNote, string>;
  countdowns!: Table<Countdown, string>;
  journal!: Table<JournalEntry, string>;
  gratitude!: Table<GratitudeDay, string>;
  dayDecor!: Table<DayDecor, string>;
  photos!: Table<Photo, string>;
  customStickers!: Table<CustomSticker, string>;
  bucket!: Table<BucketItem, string>;
  moodboardItems!: Table<MoodboardItem, string>;
  moodboardMeta!: Table<MoodboardMeta, string>;
  people!: Table<Person, string>;
  periods!: Table<Period, string>;
  cycleLogs!: Table<CycleDayLog, string>;
  settings!: Table<Settings, string>;
  meta!: Table<{ key: string; value: unknown }, string>;
  /** local changes waiting to go up to the cloud (Neon) */
  outbox!: Table<{ key: string; t: string; id: string; at: number }, string>;
  /** stickers + sticky notes placed on any page */
  pageDecor!: Table<PageDecor, string>;
  /** the small to-do lists on /lists */
  todoLists!: Table<TodoList, string>;

  constructor() {
    super('planner-2027');
    this.version(1).stores({
      calendarItems: 'id, date, kind, googleEventId',
      todos: 'id, date, done, order, googleEventId',
      priorities: 'date',
      habits: 'id, order',
      habitLogs: 'id, habitId, date',
      brainDump: 'id, createdAt',
      countdowns: 'id, targetDate, bucketItemId',
      journal: 'id, date, mood, updatedAt',
      gratitude: 'date',
      dayDecor: 'date',
      photos: 'id, ownerType, ownerId',
      customStickers: 'id',
      bucket: 'id, status, category, createdAt',
      moodboardItems: 'id, bucketId, order',
      moodboardMeta: 'bucketId',
      people: 'id, type, month',
      periods: 'id, start',
      cycleLogs: 'date',
      settings: 'id',
      meta: 'key',
    });
    // v2: cloud sync outbox
    this.version(2).stores({ outbox: 'key, at' });
    // v3: stickers and sticky notes on any page
    this.version(3).stores({ pageDecor: 'page' });
    // v4: many small to-do lists
    this.version(4).stores({ todoLists: 'id, order' });
  }
}

export const db = new PlannerDB();

/** Short unique id */
export const newId = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

/** Timestamps for a new record */
export const stamp = () => {
  const now = Date.now();
  return { createdAt: now, updatedAt: now };
};

/** Every table name, used by export/import and "clear sample data" */
export const ALL_TABLES = db.tables.map((t) => t.name);

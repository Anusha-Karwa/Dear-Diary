/**
 * Shared data types for the whole planner.
 * Dates are stored as local "yyyy-MM-dd" strings (DateKey) so a day never
 * drifts across timezones; times as "HH:mm".
 * Records created by the seed script carry `sample: true` so they can be
 * cleared from Settings without touching your own data.
 */

export type DateKey = string; // "2027-03-14"
export type TimeKey = string; // "17:30"

export type Pastel = 'blush' | 'lavender' | 'mint' | 'butter' | 'baby' | 'peach';
export const PASTELS: Pastel[] = ['blush', 'lavender', 'mint', 'butter', 'baby', 'peach'];

interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  sample?: boolean;
}

/** Calendar items: events, reminders and dated notes share one table. */
export type CalendarKind = 'event' | 'reminder' | 'note';
export interface CalendarItem extends Base {
  kind: CalendarKind;
  title: string;
  date: DateKey;
  time?: TimeKey;
  endTime?: TimeKey;
  notes?: string;
  color?: Pastel;
  /** Reminder already fired as a browser notification */
  notified?: boolean;
  googleEventId?: string;
  /** Events pulled from Google that don't exist locally */
  fromGoogle?: boolean;
}

export type Priority = 'low' | 'medium' | 'high';
export interface Todo extends Base {
  title: string;
  date?: DateKey;
  done: boolean;
  doneAt?: number;
  priority: Priority;
  category?: string;
  order: number;
  googleEventId?: string;
}

/** Top-3 priorities: one row per day, keyed by the date */
export interface DailyPriorities {
  date: DateKey;
  items: { text: string; done: boolean }[];
  sample?: boolean;
}

export interface Habit extends Base {
  name: string;
  emoji: string;
  color: Pastel;
  order: number;
  archived?: boolean;
}
export interface HabitLog {
  id: string; // `${habitId}:${date}`
  habitId: string;
  date: DateKey;
  sample?: boolean;
}

export interface BrainDumpNote extends Base {
  text: string;
  color: Pastel;
}

export interface Countdown extends Base {
  title: string;
  emoji: string;
  targetDate: DateKey;
  bucketItemId?: string;
}

/** A sticker placed on a page (journal, gratitude, day panel). Position is in % of the page. */
export interface PlacedSticker {
  id: string;
  stickerId: string; // built-in id or custom sticker id
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export type Mood = 1 | 2 | 3 | 4 | 5;
export interface JournalEntry extends Base {
  date: DateKey;
  html: string;
  mood?: Mood;
  photoIds: string[];
  stickers: PlacedSticker[];
}

export interface GratitudeDay {
  date: DateKey;
  lines: [string, string, string];
  stickers: PlacedSticker[];
  updatedAt: number;
  sample?: boolean;
}

/** Something placed on top of any page: a sticker or a sticky note. Position in % of the page. */
export interface PageItem {
  id: string;
  kind: 'sticker' | 'note';
  stickerId?: string;
  text?: string;
  color?: Pastel;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}
export interface PageDecor {
  /** which page: its path, e.g. "/", "/today", "/bucket/abc" */
  page: string;
  items: PageItem[];
  updatedAt: number;
}

/** One small to-do list on the Lists page */
export interface TodoList {
  id: string;
  title: string;
  emoji: string;
  color: Pastel;
  items: { id: string; text: string; done: boolean }[];
  order: number;
  createdAt: number;
  updatedAt: number;
  sample?: boolean;
}

/** Day-panel stickers on the calendar */
export interface DayDecor {
  date: DateKey;
  stickers: PlacedSticker[];
  sample?: boolean;
}

export interface Photo extends Base {
  blob: Blob;
  caption?: string;
  /** what the photo belongs to, e.g. "journal", "bucket-proof", "moodboard" */
  ownerType: string;
  ownerId: string;
}

export interface CustomSticker extends Base {
  name: string;
  blob: Blob;
}

export type BucketCategory = 'Travel' | 'Food' | 'Adventure' | 'Personal' | 'Career';
export interface BucketItem extends Base {
  title: string;
  category: BucketCategory;
  emoji?: string;
  targetDate?: DateKey;
  notes?: string;
  links: string[];
  status: 'dreaming' | 'done';
  doneAt?: number;
  proofPhotoIds: string[];
}

export type MoodboardItemType = 'image' | 'link' | 'note';
export interface MoodboardItem extends Base {
  bucketId: string;
  type: MoodboardItemType;
  /** image: uploaded photo id or remote URL */
  photoId?: string;
  url?: string;
  /** link cards */
  title?: string;
  description?: string;
  favicon?: string;
  previewImage?: string;
  /** note text */
  text?: string;
  /** Unsplash credit */
  credit?: { name: string; link: string };
  /** id at the source (e.g. Unsplash photo id), so regenerating skips photos you've seen */
  externalId?: string;
  /** natural size of remote photos, for the masonry layout */
  width?: number;
  height?: number;
  /** which AI section produced it, so it can be regenerated */
  aiSection?: 'images';
  order: number;
}

/** AI-generated board extras (one per bucket item) */
export interface MoodboardMeta {
  bucketId: string;
  title?: string;
  palette: string[];
  shotIdeas: string[];
  outfitIdeas: string[];
  places: string[];
  transcripts: string[];
  updatedAt: number;
  sample?: boolean;
}

export type OccasionType = 'birthday' | 'anniversary' | 'other';
export interface Person extends Base {
  name: string;
  type: OccasionType;
  month: number; // 1–12
  day: number; // 1–31
  year?: number;
  notes?: string;
  giftIdeas: string[];
  /** 0 = only on the day */
  headsUpDays: 0 | 1 | 7;
  syncToGoogle: boolean;
  googleEventId?: string;
}

/** Cycle tracker. PRIVATE: never synced anywhere. */
export type Flow = 'spotting' | 'light' | 'medium' | 'heavy';
export interface Period extends Base {
  start: DateKey;
  end?: DateKey;
}
export interface CycleDayLog {
  date: DateKey;
  flow?: Flow;
  symptoms: string[];
  mood?: Mood;
  notes?: string;
  updatedAt: number;
}

export interface Settings {
  id: 'app';
  animations: boolean;
  notifications: {
    enabled: boolean;
    reminders: boolean;
    birthdays: boolean;
    cycle: boolean;
  };
  google: {
    connected: boolean;
    email?: string;
    syncBirthdays: boolean;
    lastSync?: number;
  };
  cycle: {
    pin?: string; // stored as a SHA-256 hash
    showOnCalendar: boolean;
  };
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  animations: true,
  notifications: { enabled: false, reminders: true, birthdays: true, cycle: false },
  google: { connected: false, syncBirthdays: false },
  cycle: { showOnCalendar: false },
};

/**
 * Calendar maths + turning every kind of dated thing (events, to-dos, birthdays,
 * countdowns, cycle markers) into one list of DayItems per date.
 */
import {
  addDays, eachDayOfInterval, endOfMonth, endOfWeek, isLeapYear, startOfMonth, startOfWeek,
} from 'date-fns';
import { fromKey, PLANNER_YEAR, toKey } from './dates';
import type { CalendarItem, Countdown, DateKey, Pastel, Person, Todo } from './types';
import type { CycleMarker } from './cycle';

export const WEEK_OPTS = { weekStartsOn: 1 as const }; // Monday first, like a paper planner

/** Where the calendar opens: January 2027 until 2027 starts, then the current month. */
export function defaultMonth(now = new Date()): Date {
  if (now < new Date(PLANNER_YEAR, 0, 1)) return new Date(PLANNER_YEAR, 0, 1);
  return startOfMonth(now);
}

/** All days shown on a month page (whole weeks, Mon–Sun) */
export function monthGridDays(month: Date): Date[] {
  return eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), WEEK_OPTS),
    end: endOfWeek(endOfMonth(month), WEEK_OPTS),
  });
}

export function weekDays(anyDay: Date): Date[] {
  const start = startOfWeek(anyDay, WEEK_OPTS);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export type DayItemKind =
  | 'event' | 'reminder' | 'note' | 'todo' | 'birthday' | 'anniversary' | 'occasion'
  | 'countdown' | 'period' | 'fertile';

/** One thing shown on a calendar day */
export interface DayItem {
  key: string; // unique per day
  kind: DayItemKind;
  sourceId: string;
  title: string;
  emoji?: string;
  color?: Pastel;
  time?: string;
  done?: boolean;
  /** extra line, e.g. "turning 25" */
  sub?: string;
  fromGoogle?: boolean;
  /** cycle markers: a prediction rather than a logged day */
  predicted?: boolean;
}

export const KIND_EMOJI: Record<DayItemKind, string> = {
  event: '🗓️', reminder: '⏰', note: '📝', todo: '☐', birthday: '🎂', anniversary: '💞',
  occasion: '🎉', countdown: '⏳', period: '🌸', fertile: '🌱',
};
export const KIND_LABEL: Record<DayItemKind, string> = {
  event: 'Event', reminder: 'Reminder', note: 'Note', todo: 'To-do', birthday: 'Birthday',
  anniversary: 'Anniversary', occasion: 'Occasion', countdown: 'Countdown', period: 'Period', fertile: 'Fertile window',
};

/** The date a yearly occasion falls on in a given year (29 Feb → 28 Feb in non-leap years) */
export function occurrenceIn(p: Pick<Person, 'month' | 'day'>, year: number): Date {
  const day = p.month === 2 && p.day === 29 && !isLeapYear(new Date(year, 0, 1)) ? 28 : p.day;
  return new Date(year, p.month - 1, day);
}

/** "turning 25" / "5 years" for occasions with a known year */
export function occasionSub(p: Person, year: number): string | undefined {
  if (!p.year) return undefined;
  const n = year - p.year;
  if (n <= 0) return undefined;
  return p.type === 'birthday' ? `turning ${n}` : `${n} year${n === 1 ? '' : 's'}`;
}

interface Sources {
  calendarItems: CalendarItem[];
  todos: Todo[];
  people: Person[];
  countdowns: Countdown[];
  /** only passed when the user opted in to cycle dots */
  cycleMarkers: CycleMarker[];
}

const ORDER: DayItemKind[] = ['period', 'fertile', 'birthday', 'anniversary', 'occasion', 'countdown', 'event', 'reminder', 'note', 'todo'];

/** Build a map date → items for [start, end] (inclusive DateKeys). */
export function buildDayMap(src: Sources, start: DateKey, end: DateKey): Map<DateKey, DayItem[]> {
  const map = new Map<DateKey, DayItem[]>();
  const add = (d: DateKey, item: DayItem) => {
    if (d < start || d > end) return;
    const arr = map.get(d) ?? [];
    arr.push(item);
    map.set(d, arr);
  };

  for (const c of src.calendarItems) {
    add(c.date, {
      key: c.id, kind: c.kind, sourceId: c.id, title: c.title, time: c.time, color: c.color, fromGoogle: c.fromGoogle,
      emoji: c.kind === 'event' ? undefined : KIND_EMOJI[c.kind],
    });
  }
  for (const t of src.todos) {
    if (!t.date) continue;
    add(t.date, { key: t.id, kind: 'todo', sourceId: t.id, title: t.title, done: t.done, emoji: t.done ? '✅' : '☐' });
  }
  const y0 = fromKey(start).getFullYear();
  const y1 = fromKey(end).getFullYear();
  for (const p of src.people) {
    for (let y = y0; y <= y1; y++) {
      const kind: DayItemKind = p.type === 'birthday' ? 'birthday' : p.type === 'anniversary' ? 'anniversary' : 'occasion';
      add(toKey(occurrenceIn(p, y)), {
        key: `${p.id}:${y}`, kind, sourceId: p.id, title: p.name, emoji: KIND_EMOJI[kind],
        color: kind === 'birthday' ? 'butter' : 'blush', sub: occasionSub(p, y),
      });
    }
  }
  for (const c of src.countdowns) {
    add(c.targetDate, { key: c.id, kind: 'countdown', sourceId: c.id, title: c.title, emoji: '⏳', color: 'baby' });
  }
  for (const m of src.cycleMarkers) {
    add(m.date, {
      key: `cycle:${m.date}`, kind: m.kind, sourceId: 'cycle', predicted: m.predicted,
      title: m.kind === 'period' ? (m.predicted ? 'Period (predicted)' : 'Period') : 'Fertile window (est.)',
    });
  }
  for (const arr of map.values()) {
    arr.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.time ?? '99').localeCompare(b.time ?? '99'));
  }
  return map;
}

/**
 * Natural-language dates with chrono-node ("7th December", "next Friday at 5pm", "tomorrow morning").
 * Rule from the brief: if no year is said, assume 2027; once we're in 2027, use the next
 * upcoming occurrence instead.
 */
import * as chrono from 'chrono-node';
import { addMinutes, format, startOfDay } from 'date-fns';
import { PLANNER_YEAR, toKey } from './dates';
import type { DateKey } from './types';

export interface ParsedWhen {
  date?: DateKey;
  time?: string; // "HH:mm"
  /** the words that described the date/time, so they can be removed from the title */
  matched?: string;
}

const PART_OF_DAY: [RegExp, string][] = [
  [/\bmorning\b/i, '09:00'], [/\bnoon\b|\blunch ?time\b/i, '12:00'], [/\bafternoon\b/i, '14:00'],
  [/\bevening\b/i, '18:00'], [/\btonight\b|\bnight\b/i, '20:00'],
];
const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: 0.5 };

/** "set a timer for 10 minutes" → now + 10 min (chrono doesn't read "for N minutes") */
export function parseDuration(text: string, now = new Date()): ParsedWhen | null {
  const m = text.match(/\b(?:for|in)\s+(\d+(?:\.\d+)?|an?|one|two|three|four|five|ten|fifteen|twenty|thirty|half an?)\s*(minutes?|mins?|hours?|hrs?)\b/i);
  if (!m) return null;
  const n = /^\d/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase().split(' ')[0]] ?? 1;
  const mins = /^h/i.test(m[2]) ? n * 60 : n;
  const at = addMinutes(now, Math.max(1, Math.round(mins)));
  return { date: toKey(at), time: format(at, 'HH:mm'), matched: m[0] };
}

export function parseWhen(text: string, now = new Date()): ParsedWhen {
  const results = chrono.parse(text, now, { forwardDate: true });
  const r = results[0];
  if (!r) return {};
  const c = r.start;
  let d = c.date();
  // a day/month without a year
  if (c.isCertain('month') && !c.isCertain('year')) {
    if (now < new Date(PLANNER_YEAR, 0, 1)) d.setFullYear(PLANNER_YEAR);
    else if (startOfDay(d) < startOfDay(now)) d.setFullYear(d.getFullYear() + 1);
  }
  let time: string | undefined;
  let matched = r.text;
  if (c.isCertain('hour')) {
    // "at 5" with no am/pm: plans at 1–7 are almost always afternoon/evening
    if (!c.isCertain('meridiem') && d.getHours() >= 1 && d.getHours() <= 7) d.setHours(d.getHours() + 12);
    time = format(d, 'HH:mm');
  }
  else {
    // "tomorrow at 11": chrono sometimes returns the time as a separate result
    const t = results.slice(1).find((x) => x.start.isCertain('hour') && !x.start.isCertain('day') && !x.start.isCertain('weekday'));
    if (t) {
      time = format(t.start.date(), 'HH:mm');
      matched = text.slice(r.index, t.index + t.text.length);
    } else {
      const pod = PART_OF_DAY.find(([re]) => re.test(text.slice(r.index)));
      if (pod) time = pod[1];
    }
  }
  // a bare weekday like "Friday" with no date words still counts as a date
  d = startOfDay(d);
  return { date: toKey(d), time, matched };
}

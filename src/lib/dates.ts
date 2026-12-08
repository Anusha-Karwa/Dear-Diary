import { format, parseISO } from 'date-fns';
import type { DateKey } from './types';

/** Date → "yyyy-MM-dd" in local time */
export const toKey = (d: Date): DateKey => format(d, 'yyyy-MM-dd');
/** "yyyy-MM-dd" → Date at local midnight */
export const fromKey = (k: DateKey): Date => parseISO(k);
export const todayKey = () => toKey(new Date());

/** The year this planner is for */
export const PLANNER_YEAR = 2027;

/** "Tuesday, 7 December 2027 ✿" */
export const prettyLong = (d: Date) => `${format(d, 'EEEE, d MMMM yyyy')} ✿`;

/** Friendly greeting for the time of day */
export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'Hello night owl 🌙';
  if (h < 12) return 'Good morning ☀️';
  if (h < 17) return 'Good afternoon 🌷';
  if (h < 21) return 'Good evening 🌆';
  return 'Cozy night ✨';
}

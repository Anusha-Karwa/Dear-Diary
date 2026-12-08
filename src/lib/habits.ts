import { addDays } from 'date-fns';
import { fromKey, toKey } from './dates';
import type { DateKey } from './types';

/**
 * Current streak: consecutive ticked days ending today. If today isn't ticked
 * yet the streak still counts up to yesterday, so it doesn't "break" at breakfast.
 */
export function streak(ticked: Set<DateKey>, today: DateKey): number {
  let d = fromKey(today);
  if (!ticked.has(today)) d = addDays(d, -1);
  let n = 0;
  while (ticked.has(toKey(d))) { n++; d = addDays(d, -1); }
  return n;
}

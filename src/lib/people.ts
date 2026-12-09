/**
 * Birthdays & anniversaries repeat every year. These helpers find the next
 * occurrence, how far away it is, and the age / years it marks.
 */
import { differenceInCalendarDays, startOfDay } from 'date-fns';
import { occurrenceIn } from './calendar';
import type { OccasionType, Person } from './types';

export const OCCASION: Record<OccasionType, { emoji: string; label: string; color: 'butter' | 'blush' | 'lavender' }> = {
  birthday: { emoji: '🎂', label: 'Birthday', color: 'butter' },
  anniversary: { emoji: '💞', label: 'Anniversary', color: 'blush' },
  other: { emoji: '🎉', label: 'Other', color: 'lavender' },
};

/** The next time this occasion happens (today counts) */
export function nextOccurrence(p: Pick<Person, 'month' | 'day'>, from = new Date()): Date {
  const today = startOfDay(from);
  const thisYear = occurrenceIn(p, today.getFullYear());
  return thisYear >= today ? thisYear : occurrenceIn(p, today.getFullYear() + 1);
}

export interface Upcoming { person: Person; date: Date; daysAway: number; turning?: number }

export function upcoming(people: Person[], from = new Date()): Upcoming[] {
  return people
    .map((person) => {
      const date = nextOccurrence(person, from);
      const turning = person.year ? date.getFullYear() - person.year : undefined;
      return { person, date, daysAway: differenceInCalendarDays(date, startOfDay(from)), turning: turning && turning > 0 ? turning : undefined };
    })
    .sort((a, b) => a.daysAway - b.daysAway || a.person.name.localeCompare(b.person.name));
}

/** "turning 25" / "25 years together" */
export function milestone(u: Upcoming): string | undefined {
  if (!u.turning) return undefined;
  if (u.person.type === 'birthday') return `turning ${u.turning}`;
  if (u.person.type === 'anniversary') return `${u.turning} year${u.turning === 1 ? '' : 's'}`;
  return `${u.turning} years`;
}

export const daysAwayLabel = (n: number) => (n === 0 ? 'today! 🎉' : n === 1 ? 'tomorrow' : `in ${n} days`);

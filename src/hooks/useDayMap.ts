import { useLiveQuery } from 'dexie-react-hooks';
import { buildDayMap, type DayItem } from '@/lib/calendar';
import { cycleMarkers } from '@/lib/cycle';
import { db } from '@/lib/db';
import type { DateKey } from '@/lib/types';
import { useSettings } from './useSettings';

const EMPTY = new Map<DateKey, DayItem[]>();

/** Live map of date → everything on that date, for the inclusive range [start, end]. */
export function useDayMap(start: DateKey, end: DateKey): Map<DateKey, DayItem[]> {
  const { cycle } = useSettings();
  const map = useLiveQuery(async () => {
    const [calendarItems, todos, people, countdowns, periods] = await Promise.all([
      db.calendarItems.where('date').between(start, end, true, true).toArray(),
      db.todos.where('date').between(start, end, true, true).toArray(),
      db.people.toArray(),
      db.countdowns.where('targetDate').between(start, end, true, true).toArray(),
      // cycle data is only read at all when the user has opted in
      cycle.showOnCalendar ? db.periods.toArray() : Promise.resolve([]),
    ]);
    const markers = cycle.showOnCalendar ? cycleMarkers(periods, start, end) : [];
    return buildDayMap({ calendarItems, todos, people, countdowns, cycleMarkers: markers }, start, end);
  }, [start, end, cycle.showOnCalendar]);
  return map ?? EMPTY;
}

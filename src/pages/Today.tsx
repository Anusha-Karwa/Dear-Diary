import { format } from 'date-fns';
import { BrainDump } from '@/components/home/BrainDump';
import { Countdowns } from '@/components/home/Countdowns';
import { HabitTracker } from '@/components/home/HabitTracker';
import { TodayTodos } from '@/components/home/TodayTodos';
import { TopPriorities } from '@/components/home/TopPriorities';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';

/**
 * /today: the day on one screen, in two tidy rows (no page scrolling on laptops and up).
 *   Top 3 · To-dos · Brain dump
 *   Countdowns · Habits
 * Cards sit in a plain grid with room between them, so nothing overlaps;
 * a long list scrolls inside its own card. ("On this day" now lives in the Journal.)
 */
export function Today() {
  const now = new Date();
  return (
    <PageTransition fit>
      <PageHeader title="Today" subtitle={`${format(now, 'EEEE, d MMMM')} ☀️`} />
      <PageBody className="-mx-3 px-3 pb-2 pt-4 md:overflow-hidden">
        <div className="grid gap-x-5 gap-y-7 md:h-full md:grid-cols-2 md:grid-rows-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-cols-3 lg:grid-rows-[minmax(0,1.15fr)_minmax(0,1fr)] [&>*]:min-w-0">
          <TopPriorities index={0} className="md:h-full" />
          <TodayTodos index={1} className="md:h-full" />
          <BrainDump index={2} className="md:col-span-2 md:h-full lg:col-span-1" />
          <Countdowns index={3} className="md:h-full" />
          <HabitTracker index={4} className="md:h-full lg:col-span-2" />
        </div>
      </PageBody>
    </PageTransition>
  );
}

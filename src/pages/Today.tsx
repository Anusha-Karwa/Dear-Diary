import { format } from 'date-fns';
import { BrainDump } from '@/components/home/BrainDump';
import { Countdowns } from '@/components/home/Countdowns';
import { HabitTracker } from '@/components/home/HabitTracker';
import { OnThisDay } from '@/components/home/OnThisDay';
import { TodayTodos } from '@/components/home/TodayTodos';
import { TopPriorities } from '@/components/home/TopPriorities';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';

/**
 * /today: everything for the day on one screen (no page scrolling on laptops and up).
 *   Top 3 + Countdowns · To-dos · Brain dump + On this day
 *   Habits across the bottom
 * Each card fills its space; a long list scrolls inside its own card.
 */
export function Today() {
  const now = new Date();
  return (
    <PageTransition>
      <PageHeader title="Today" subtitle={`${format(now, 'EEEE, d MMMM')} ☀️`} />
      <div className="grid gap-5 lg:h-[calc(100dvh-8.5rem)] lg:grid-rows-[minmax(0,1fr)_auto]">
        <div className="grid min-h-0 gap-5 md:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="flex min-h-0 flex-col gap-5">
            <TopPriorities index={0} className="shrink-0" />
            <Countdowns index={1} className="lg:flex-1" />
          </div>
          <TodayTodos index={2} className="lg:h-full" />
          <div className="flex min-h-0 flex-col gap-5 md:col-span-2 lg:col-span-1">
            <BrainDump index={3} className="lg:flex-1" />
            <OnThisDay index={4} className="lg:flex-1" />
          </div>
        </div>
        <HabitTracker index={5} />
      </div>
    </PageTransition>
  );
}

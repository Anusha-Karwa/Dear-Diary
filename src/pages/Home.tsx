import { format } from 'date-fns';
import { CalendarCard } from '@/components/calendar/CalendarCard';
import { DoodleScatter } from '@/components/Doodles';
import { BrainDump } from '@/components/home/BrainDump';
import { Countdowns } from '@/components/home/Countdowns';
import { HabitTracker } from '@/components/home/HabitTracker';
import { OnThisDay } from '@/components/home/OnThisDay';
import { TodayTodos } from '@/components/home/TodayTodos';
import { TopPriorities } from '@/components/home/TopPriorities';
import { PageTransition } from '@/components/PageTransition';
import { greeting } from '@/lib/dates';

/**
 * HOME = the calendar, with the home widgets below it
 * (and Top 3 + countdowns beside it on wide screens).
 */
export function Home() {
  const now = new Date();
  return (
    <PageTransition>
      <div className="relative">
        <DoodleScatter seed="home" count={7} />
        {/* kept to one short line so the whole calendar fits on the first screen */}
        <header className="mb-3 flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-3xl leading-tight md:text-4xl"><span className="scribble-underline">{greeting(now)}</span></h1>
          <p className="font-gaegu text-ink-soft">{format(now, 'EEEE, d MMMM')}</p>
        </header>

        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
          <CalendarCard />
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-1 [&>*]:min-w-0">
            <TopPriorities index={1} />
            <Countdowns index={2} />
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 items-start gap-8 md:grid-cols-2 [&>*]:min-w-0">
          <TodayTodos index={3} />
          <BrainDump index={4} />
          <div className="md:col-span-2"><HabitTracker index={5} /></div>
          <div className="md:col-span-2"><OnThisDay index={6} /></div>
        </div>
      </div>
    </PageTransition>
  );
}

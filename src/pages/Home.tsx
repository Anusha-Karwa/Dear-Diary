import { format } from 'date-fns';
import { CalendarCard } from '@/components/calendar/CalendarCard';
import { PageTransition } from '@/components/PageTransition';

/**
 * HOME = the calendar, filling the whole screen.
 * Top 3, to-dos, habits and the other daily widgets live on /today.
 */
export function Home() {
  const now = new Date();
  return (
    <PageTransition>
      {/* phones have no sidebar, so the title + today's date sit on one small line here */}
      <header className="mb-2 flex items-baseline gap-2 whitespace-nowrap px-1 md:hidden">
        <h1 className="text-[1.75rem] leading-none">my 2027 ✿</h1>
        <p className="truncate font-gaegu text-ink-soft">{format(now, 'EEE, d MMMM')}</p>
      </header>
      <CalendarCard />
    </PageTransition>
  );
}

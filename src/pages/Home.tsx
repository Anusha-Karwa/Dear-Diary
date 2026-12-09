import { format } from 'date-fns';
import { Fragment } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { CalendarCard } from '@/components/calendar/CalendarCard';
import { BrainDump } from '@/components/home/BrainDump';
import { Countdowns } from '@/components/home/Countdowns';
import { HabitTracker } from '@/components/home/HabitTracker';
import { OnThisDay } from '@/components/home/OnThisDay';
import { TodayTodos } from '@/components/home/TodayTodos';
import { TopPriorities } from '@/components/home/TopPriorities';
import { PageTransition } from '@/components/PageTransition';

/**
 * HOME = the calendar, filling the first screen.
 * The widgets sit below in a tight grid so one scroll shows nearly all of them:
 * Top 3 · To-dos · Countdowns, then Brain dump · On this day, then Habits full width.
 */
type WidgetKey = 'top3' | 'todos' | 'countdowns' | 'brain' | 'otd';
const WIDGETS: Record<WidgetKey, React.ReactNode> = {
  top3: <TopPriorities index={1} />,
  todos: <TodayTodos index={2} />,
  countdowns: <Countdowns index={3} />,
  brain: <BrainDump index={4} />,
  otd: <OnThisDay index={5} />,
};

export function Home() {
  const now = new Date();
  const wide = useMediaQuery('(min-width: 1280px)');
  const medium = useMediaQuery('(min-width: 768px)');
  // which cards go in which column, balanced by their usual heights
  const columns: WidgetKey[][] = wide
    ? [['top3', 'brain'], ['todos'], ['countdowns', 'otd']]
    : medium
      ? [['top3', 'todos'], ['countdowns', 'brain', 'otd']]
      : [['top3', 'todos', 'countdowns', 'brain', 'otd']];
  return (
    <PageTransition>
      {/* phones have no sidebar, so the title + today's date sit on one small line here */}
      <header className="mb-2 flex items-baseline gap-2 whitespace-nowrap px-1 md:hidden">
        <h1 className="text-[1.75rem] leading-none">my 2027 ✿</h1>
        <p className="truncate font-gaegu text-ink-soft">{format(now, 'EEE, d MMMM')}</p>
      </header>

      <CalendarCard />

      {/* cards stack in columns so each sits right under the one above (no gaps between rows) */}
      <div className="mt-8 flex items-start gap-5">
        {columns.map((col, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-7">{col.map((k) => <Fragment key={k}>{WIDGETS[k]}</Fragment>)}</div>
        ))}
      </div>
      <div className="mt-7" />
      <HabitTracker index={6} />
    </PageTransition>
  );
}

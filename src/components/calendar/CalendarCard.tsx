import { AnimatePresence, motion } from 'framer-motion';
import { addMonths, addWeeks, endOfWeek, format, startOfWeek } from 'date-fns';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { pull } from '@/lib/google';
import { SyncBadge } from '../SyncBadge';
import { useDayMap } from '@/hooks/useDayMap';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { monthGridDays, defaultMonth, WEEK_OPTS } from '@/lib/calendar';
import { fromKey, toKey } from '@/lib/dates';
import { todos } from '@/lib/store';
import type { DateKey } from '@/lib/types';
import { Heart, Star } from '../Doodles';
import { useToast } from '../Toast';
import { WashiTape } from '../WashiTape';
import { DayPanel } from './DayPanel';
import { MonthView } from './MonthView';
import { WeekView } from './WeekView';

type View = 'month' | 'week';

/** Page-flip: the new page swings in from the side we're heading to. */
const flip = {
  enter: (dir: number) => ({ rotateY: dir * 40, x: dir * 60, opacity: 0 }),
  center: { rotateY: 0, x: 0, opacity: 1 },
  exit: (dir: number) => ({ rotateY: dir * -40, x: dir * -60, opacity: 0 }),
};

/** The big calendar at the top of Home: month/week views + the day panel. */
export function CalendarCard() {
  const [view, setView] = useState<View>('month');
  // month view: any day in the month; week view: any day in the week
  const [cursor, setCursor] = useState<Date>(() => defaultMonth());
  const [dir, setDir] = useState(1);
  const [openDay, setOpenDay] = useState<DateKey | null>(null);
  const toast = useToast();

  const [start, end] = useMemo(() => {
    if (view === 'month') {
      const days = monthGridDays(cursor);
      return [toKey(days[0]), toKey(days[days.length - 1])];
    }
    return [toKey(startOfWeek(cursor, WEEK_OPTS)), toKey(endOfWeek(cursor, WEEK_OPTS))];
  }, [cursor, view]);
  const dayMap = useDayMap(start, end);
  // first sticker of each decorated day, shown in the corner of its cell
  const decor = useLiveQuery(async () => {
    const rows = await db.dayDecor.where('date').between(start, end, true, true).toArray();
    return new Map(rows.filter((r) => r.stickers.length).map((r) => [r.date, r.stickers[0].stickerId]));
  }, [start, end]);

  // fetch Google events for whatever range is on screen (no-op when Google isn't connected)
  useEffect(() => {
    const t = setTimeout(() => void pull(start, end), 400);
    return () => clearTimeout(t);
  }, [start, end]);

  const go = (step: number) => {
    setDir(step);
    setCursor((c) => (view === 'month' ? addMonths(c, step) : addWeeks(c, step)));
  };
  const goToday = () => {
    const t = new Date();
    setDir(t > cursor ? 1 : -1);
    setCursor(view === 'month' ? defaultMonth() : t);
  };
  const switchView = (v: View) => {
    if (v === view) return;
    // week view starts at today if it's in the visible month, else the 1st
    if (v === 'week') {
      const t = new Date();
      setCursor(format(t, 'yyyy-MM') === format(cursor, 'yyyy-MM') ? t : cursor);
    }
    setView(v);
  };

  const moveTodo = useCallback(async (id: string, date: DateKey) => {
    await todos.move(id, date);
    toast(`Moved to ${format(fromKey(date), 'EEE d MMM')} ✨`);
  }, [toast]);

  const title = view === 'month'
    ? format(cursor, 'MMMM')
    : `${format(startOfWeek(cursor, WEEK_OPTS), 'd MMM')} – ${format(endOfWeek(cursor, WEEK_OPTS), 'd MMM')}`;
  const pageKey = `${view}:${start}`;

  return (
    <section
      aria-label="Calendar"
      // height = the whole screen minus page padding (and, on phones, the title line + tab bar + home-indicator area)
      className="paper-card relative flex h-[calc(100dvh-8.6rem-env(safe-area-inset-bottom))] min-h-[340px] flex-col px-2 pb-2 pt-6 sm:px-4 sm:pb-3 md:h-[calc(100dvh-2.5rem)] md:min-h-[520px]"
    >
      <WashiTape seed="cal-tape-l" pattern="gingham" color="blush" rotate={-32} width={84} className="-left-5 -top-1" />
      <WashiTape seed="cal-tape-r" pattern="striped" color="lavender" rotate={30} width={84} className="-right-5 -top-1" />

      {/* ---- header ---- */}
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1 sm:mb-2 sm:px-2">
        <div className="relative flex items-baseline gap-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={title}
              initial={{ y: -10, opacity: 0, rotate: -3 }}
              animate={{ y: 0, opacity: 1, rotate: -1.5 }}
              exit={{ y: 10, opacity: 0 }}
              className="text-4xl leading-none sm:text-5xl"
            >
              {title}
            </motion.h2>
          </AnimatePresence>
          <span className="font-gaegu text-xl text-ink-soft">{format(cursor, 'yyyy')}</span>
          <Star size={18} className="ml-1 self-start" />
          <span className="ml-2 self-center"><SyncBadge /></span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="mr-1 flex rounded-full bg-paper-shade p-0.5 font-round text-sm" role="tablist" aria-label="Calendar view">
            {(['month', 'week'] as View[]).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => switchView(v)}
                className={`relative rounded-full px-3 py-1 capitalize ${view === v ? 'text-ink' : 'text-ink-soft'}`}>
                {view === v && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-full bg-blush shadow-note" />}
                <span className="relative">{v}</span>
              </button>
            ))}
          </div>
          <button className="btn-ghost h-9 w-9 !p-0 text-xl" onClick={() => go(-1)} aria-label={`Previous ${view}`}>‹</button>
          <button className="btn-soft !px-3 !py-1 text-sm" onClick={goToday}>Today</button>
          <button className="btn-ghost h-9 w-9 !p-0 text-xl" onClick={() => go(1)} aria-label={`Next ${view}`}>›</button>
        </div>
      </div>

      {/* ---- the page, flipping between months/weeks ---- */}
      <div className="min-h-0 flex-1" style={{ perspective: 1400 }}>
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={pageKey}
            custom={dir}
            variants={flip}
            initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.28, ease: 'easeOut' }}
            style={{ transformOrigin: dir > 0 ? 'left center' : 'right center' }}
            className="h-full"
          >
            {view === 'month'
              ? <MonthView month={cursor} dayMap={dayMap} decor={decor} onOpenDay={setOpenDay} onMoveTodo={moveTodo} />
              : <WeekView anchor={cursor} dayMap={dayMap} decor={decor} onOpenDay={setOpenDay} onMoveTodo={moveTodo} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="mt-1 hidden items-center gap-1.5 px-2 font-gaegu text-sm text-ink-soft lg:flex">
        <Heart size={14} /> tap a day to open it · drag a ☐ to-do onto another day to move it
      </p>

      <DayPanel date={openDay} onClose={() => setOpenDay(null)} onChangeDate={setOpenDay} />
    </section>
  );
}


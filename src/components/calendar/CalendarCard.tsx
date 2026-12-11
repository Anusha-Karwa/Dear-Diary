import { AnimatePresence, motion } from 'framer-motion';
import { addMonths, addWeeks, endOfWeek, format, startOfWeek } from 'date-fns';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dragState } from './CalendarChip';
import { pull } from '@/lib/google';
import { SyncBadge } from '../SyncBadge';
import { useDayMap } from '@/hooks/useDayMap';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { monthGridDays, defaultMonth, WEEK_OPTS } from '@/lib/calendar';
import { fromKey, toKey } from '@/lib/dates';
import { todos } from '@/lib/store';
import type { DateKey } from '@/lib/types';
import { Heart } from '../Doodles';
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
  const swipe = useRef<{ x: number; y: number } | null>(null);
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
      className="relative flex h-[calc(100dvh-8.6rem-env(safe-area-inset-bottom))] min-h-[340px] flex-col rounded-[22px] border border-[#F6D9E1] bg-white px-2 pb-2 pt-5 shadow-[0_8px_30px_-12px_rgba(240,86,122,0.35)] sm:px-4 sm:pb-3 md:h-[calc(100dvh-2.5rem)] md:min-h-[520px]"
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
              className="text-4xl leading-none text-[#E0507A] sm:text-5xl"
            >
              {title}
            </motion.h2>
          </AnimatePresence>
          <span className="font-round text-lg font-semibold text-[#9C8BE0]">{format(cursor, 'yyyy')}</span>
          <span className="ml-2 self-center"><SyncBadge /></span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="mr-1 flex rounded-full bg-[#F4F0FF] p-0.5 font-round text-sm" role="tablist" aria-label="Calendar view">
            {(['month', 'week'] as View[]).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => switchView(v)}
                className={`relative rounded-full px-3 py-1 capitalize ${view === v ? 'text-ink' : 'text-ink-soft'}`}>
                {view === v && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-full bg-[#FFC6D1] shadow-note" />}
                <span className="relative">{v}</span>
              </button>
            ))}
          </div>
          <button className="grid h-9 w-9 place-items-center rounded-full bg-[#F4F0FF] text-xl text-[#7A6BC9]" onClick={() => go(-1)} aria-label={`Previous ${view}`}>‹</button>
          <button className="rounded-full bg-[#F4F0FF] px-3 py-1.5 font-round text-sm font-semibold text-[#7A6BC9]" onClick={goToday}>Today</button>
          <button className="grid h-9 w-9 place-items-center rounded-full bg-[#F4F0FF] text-xl text-[#7A6BC9]" onClick={() => go(1)} aria-label={`Next ${view}`}>›</button>
          <button className="ml-0.5 whitespace-nowrap rounded-full bg-[#F0567A] px-2.5 py-1.5 font-round text-sm font-semibold text-white sm:ml-1 sm:px-3 shadow-[0_3px_10px_-2px_rgba(240,86,122,0.6)]"
            onClick={() => setOpenDay(toKey(new Date()))} aria-label="Add something for today">+ Add</button>
        </div>
      </div>

      {/* ---- the page, flipping between months/weeks ---- */}
      <div
        className="min-h-0 flex-1"
        style={{ perspective: 1400, touchAction: 'pan-y' }}
        // swipe left/right on phones to change month/week (not while dragging a to-do)
        onPointerDown={(e) => { if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const s0 = swipe.current; swipe.current = null;
          if (!s0 || dragState.justDragged) return;
          const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
          if (Math.abs(dx) > 60 && Math.abs(dy) < 50) go(dx < 0 ? 1 : -1);
        }}
      >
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


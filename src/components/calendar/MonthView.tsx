import { format, isSameMonth } from 'date-fns';
import type { DayItem } from '@/lib/calendar';
import { monthGridDays } from '@/lib/calendar';
import { todayKey, toKey } from '@/lib/dates';
import type { DateKey } from '@/lib/types';
import { ScribbleCircle } from '../Doodles';
import { StickerImage } from '../stickers/StickerImage';
import { CalendarChip, CycleDot, dragState } from './CalendarChip';
import { HandGrid } from './HandGrid';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface Props {
  month: Date;
  dayMap: Map<DateKey, DayItem[]>;
  /** date → sticker id to show in the corner */
  decor?: Map<DateKey, string>;
  onOpenDay: (d: DateKey) => void;
  onMoveTodo: (id: string, date: DateKey) => void;
}

/** A journal-spread month: hand-drawn grid, handwritten numbers, taped notes. */
export function MonthView({ month, dayMap, decor, onOpenDay, onMoveTodo }: Props) {
  const days = monthGridDays(month);
  const rows = days.length / 7;
  const today = todayKey();

  return (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-7 pb-1 text-center font-gaegu text-sm text-ink-soft sm:text-base">
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={i >= 5 ? 'text-blush-deep' : ''}>
            <span className="sm:hidden">{w[0]}</span><span className="hidden sm:inline">{w}</span>
          </div>
        ))}
      </div>
      <div className="relative grid min-h-0 flex-1 grid-cols-7" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
        role="grid" aria-label={format(month, 'MMMM yyyy')}>
        <HandGrid rows={rows} seed={format(month, 'yyyy-MM')} />
        {days.map((d) => {
          const key = toKey(d);
          const items = dayMap.get(key) ?? [];
          const dots = items.filter((i) => i.kind === 'period' || i.kind === 'fertile');
          const notes = items.filter((i) => i.kind !== 'period' && i.kind !== 'fertile');
          const inMonth = isSameMonth(d, month);
          const isToday = key === today;
          return (
            <div
              key={key}
              data-date={key}
              role="gridcell"
              tabIndex={0}
              aria-label={`${format(d, 'EEEE d MMMM')}${notes.length ? `, ${notes.length} items` : ''}`}
              onClick={() => !dragState.justDragged && onOpenDay(key)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpenDay(key))}
              className={`relative min-h-0 cursor-pointer overflow-hidden px-0.5 pb-0.5 pt-0.5 transition-colors hover:bg-butter/30 sm:px-1.5 sm:pt-1 ${
                inMonth ? '' : 'opacity-35'
              }`}
            >
              <div className="flex items-center gap-1">
                <span className={`relative grid h-7 w-7 place-items-center font-hand text-xl leading-none sm:text-2xl ${isToday ? 'font-bold' : ''}`}>
                  {d.getDate()}
                  {isToday && <ScribbleCircle className="-inset-1.5 h-10 w-10" />}
                </span>
                {dots.length > 0 && <CycleDot kind={dots[0].kind as 'period' | 'fertile'} predicted={dots[0].predicted} />}
                {decor?.get(key) && <StickerImage id={decor.get(key)!} size={26} className="pointer-events-none ml-auto -mr-0.5 -mt-1 rotate-12" />}
              </div>
              {/* phones show 2 notes, bigger screens 3 */}
              {notes.slice(0, 3).map((it, i) => (
                <div key={it.key} className={i === 2 ? 'hidden sm:block' : ''}>
                  <CalendarChip item={it} onMove={onMoveTodo} />
                </div>
              ))}
              {notes.length > 2 && (
                <p className={`mt-0.5 pl-0.5 font-gaegu text-[11px] leading-none text-ink-soft ${notes.length === 3 ? 'sm:hidden' : ''}`}>
                  +{notes.length - 2}<span className="hidden sm:inline">{notes.length > 3 ? ` (${notes.length - 3} more)` : ''}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

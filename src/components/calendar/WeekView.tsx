import { format } from 'date-fns';
import type { DayItem } from '@/lib/calendar';
import { weekDays } from '@/lib/calendar';
import { todayKey, toKey } from '@/lib/dates';
import type { DateKey } from '@/lib/types';
import { ScribbleCircle } from '../Doodles';
import { StickerImage } from '../stickers/StickerImage';
import { CalendarChip, CycleDot, dragState } from './CalendarChip';

interface Props {
  anchor: Date;
  dayMap: Map<DateKey, DayItem[]>;
  /** date → sticker id to show in the corner */
  decor?: Map<DateKey, string>;
  onOpenDay: (d: DateKey) => void;
  onMoveTodo: (id: string, date: DateKey) => void;
}

/** A week spread: rows on phones, 7 tall columns on bigger screens. Shows every item. */
export function WeekView({ anchor, dayMap, decor, onOpenDay, onMoveTodo }: Props) {
  const today = todayKey();
  return (
    <div className="grid h-full grid-cols-1 grid-rows-7 gap-1 sm:grid-cols-7 sm:grid-rows-1 sm:gap-0">
      {weekDays(anchor).map((d, i) => {
        const key = toKey(d);
        const items = dayMap.get(key) ?? [];
        const notes = items.filter((x) => x.kind !== 'period' && x.kind !== 'fertile');
        const dot = items.find((x) => x.kind === 'period' || x.kind === 'fertile');
        const isToday = key === today;
        return (
          <div
            key={key}
            data-date={key}
            role="button"
            tabIndex={0}
            onClick={() => !dragState.justDragged && onOpenDay(key)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpenDay(key))}
            className={`flex min-h-0 cursor-pointer gap-3 overflow-y-auto rounded-xl border-2 border-dashed border-paper-line px-2 py-1 hover:bg-butter/30 sm:flex-col sm:gap-0 sm:rounded-none sm:border-0 sm:border-r-2 sm:p-2 ${
              i === 6 ? 'sm:border-r-0' : ''
            } ${isToday ? 'bg-blush/30' : ''}`}
          >
            <div className="w-14 shrink-0 text-center sm:w-auto">
              <p className={`font-gaegu text-sm ${i >= 5 ? 'text-blush-deep' : 'text-ink-soft'}`}>{format(d, 'EEE')}</p>
              <p className="relative mx-auto grid h-10 w-10 place-items-center font-hand text-3xl leading-none">
                {d.getDate()}
                {isToday && <ScribbleCircle className="-inset-1 h-12 w-12" />}
              </p>
              {dot && <CycleDot kind={dot.kind as 'period' | 'fertile'} predicted={dot.predicted} />}
              {decor?.get(key) && <StickerImage id={decor.get(key)!} size={30} className="pointer-events-none mx-auto rotate-6" />}
            </div>
            <div className="min-w-0 flex-1">
              {notes.map((it) => <CalendarChip key={it.key} item={it} size="sm" onMove={onMoveTodo} />)}
              {notes.length === 0 && <p className="pt-2 font-gaegu text-sm text-ink-faint sm:text-center">·</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

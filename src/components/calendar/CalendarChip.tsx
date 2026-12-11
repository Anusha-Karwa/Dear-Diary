import { motion } from 'framer-motion';
import type { DayItem } from '@/lib/calendar';
import { pastelFor, tiltFor, PASTEL_BRIGHT } from '@/lib/random';
import { WashiTape } from '../WashiTape';

/** Set while a chip is being dragged, so the drop doesn't also count as a click on the day. */
export const dragState = { justDragged: false };

/** Find the calendar day under a screen point (cells carry data-date) */
function dateAtPoint(x: number, y: number): string | undefined {
  for (const el of document.elementsFromPoint(x, y)) {
    const d = (el as HTMLElement).closest?.('[data-date]')?.getAttribute('data-date');
    if (d) return d;
  }
}

interface Props {
  item: DayItem;
  size?: 'tiny' | 'sm';
  /** Called when a to-do chip is dropped on another day */
  onMove?: (todoId: string, date: string) => void;
}

/**
 * A tiny washi-taped sticky note on a calendar day.
 * To-do chips can be dragged onto another day to reschedule them.
 */
export function CalendarChip({ item, size = 'tiny', onMove }: Props) {
  const color = item.color ?? pastelFor(item.sourceId);
  const tilt = tiltFor(item.key, 2);
  const draggable = item.kind === 'todo' && !!onMove;

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1, rotate: tilt }}
      drag={draggable}
      dragSnapToOrigin
      dragMomentum={false}
      whileDrag={{ scale: 1.15, rotate: 0, zIndex: 50, boxShadow: '0 10px 20px -6px rgba(91,75,90,.4)', cursor: 'grabbing' }}
      onDragStart={() => { dragState.justDragged = true; }}
      onDragEnd={(_, info) => {
        const target = dateAtPoint(info.point.x - window.scrollX, info.point.y - window.scrollY);
        if (target && onMove) onMove(item.sourceId, target);
        setTimeout(() => { dragState.justDragged = false; }, 50);
      }}
      title={draggable ? `${item.title} (drag to another day to move it)` : item.title}
      className={`relative border-l-[3px] ${PASTEL_BRIGHT[color]} shadow-[0_1px_2px_rgba(91,75,90,0.15)] font-round font-medium text-[#3D2C3C] ${
        draggable ? 'cursor-grab touch-none' : ''
      } ${item.done ? 'opacity-60 line-through' : ''} ${
        size === 'tiny' ? 'mt-1 rounded-md px-1 py-[2px] text-[10px] leading-tight sm:px-1.5 sm:text-[12px]' : 'mt-2 rounded-lg px-2 py-1 text-sm'
      }`}
    >
      <WashiTape seed={item.key} width={size === 'tiny' ? 16 : 26} height={size === 'tiny' ? 6 : 9} className="-top-[3px] left-1/2 -translate-x-1/2" />
      {/* text gets its own wrapper so truncation doesn't clip the tape */}
      <span className={size === 'tiny' ? 'block truncate' : 'block'}>
        {item.emoji && <span className="mr-0.5">{item.emoji}</span>}
        {size === 'sm' && item.time && <span className="mr-1 font-ui text-[11px] text-ink-soft">{item.time}</span>}
        {item.title}
        {size === 'sm' && item.sub && <span className="ml-1 text-ink-soft">· {item.sub}</span>}
      </span>
    </motion.div>
  );
}

/** Soft dots for cycle markers (only shown if the user opts in) */
export function CycleDot({ kind, predicted }: { kind: 'period' | 'fertile'; predicted?: boolean }) {
  const color = kind === 'period' ? 'border-blush-deep bg-blush-deep/70' : 'border-mint-deep bg-mint-deep/70';
  const label = kind === 'period' ? (predicted ? 'Period (predicted)' : 'Period') : 'Fertile window (estimate)';
  // logged days are filled dots; predictions are hollow rings
  return <span title={label} aria-label={label} className={`inline-block h-2 w-2 shrink-0 rounded-full border ${color} ${predicted ? '!bg-transparent' : ''}`} />;
}

import { motion, useDragControls, useMotionValue } from 'framer-motion';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { newId } from '@/lib/db';
import type { PlacedSticker } from '@/lib/types';
import { StickerImage } from './StickerImage';

/** Base sticker size in px at scale 1 */
export const STICKER_SIZE = 76;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Work out where a new sticker goes on a canvas element.
 * With a drop point: there (or null if the point isn't over the canvas).
 * Without: the middle of the part of the canvas you can currently see.
 */
export function placeSticker(canvas: HTMLElement, stickerId: string, point?: { x: number; y: number }, drawerHeight = 300): PlacedSticker | null {
  const r = canvas.getBoundingClientRect();
  let cx: number, cy: number;
  if (point) {
    if (point.x < r.left || point.x > r.right || point.y < r.top || point.y > r.bottom) return null;
    cx = point.x; cy = point.y;
  } else {
    const top = Math.max(r.top, 0);
    const bottom = Math.min(r.bottom, window.innerHeight - drawerHeight);
    cy = bottom > top ? (top + bottom) / 2 : r.top + r.height / 2;
    cx = r.left + r.width / 2 + (Math.random() - 0.5) * r.width * 0.3;
  }
  return {
    id: newId(), stickerId,
    x: clamp(((cx - r.left) / r.width) * 100, 2, 98),
    y: clamp(((cy - r.top) / r.height) * 100, 2, 98),
    scale: 1,
    rotation: Math.round((Math.random() - 0.5) * 24),
  };
}

interface CanvasProps {
  stickers: PlacedSticker[];
  onChange: (next: PlacedSticker[]) => void;
  className?: string;
}

/**
 * A transparent layer over a page that holds placed stickers.
 * Tap a sticker to select it; drag to move; drag the ↻ handle to resize & rotate; × to remove.
 * Positions are stored in % of the page, so they survive different screen sizes.
 */
export const StickerCanvas = forwardRef<HTMLDivElement, CanvasProps>(function StickerCanvas({ stickers, onChange, className = '' }, ref) {
  const [selected, setSelected] = useState<string | null>(null);

  // tapping anywhere that isn't a sticker deselects
  useEffect(() => {
    const h = (e: PointerEvent) => { if (!(e.target as Element).closest?.('[data-sticker]')) setSelected(null); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, []);

  const patch = (id: string, p: Partial<PlacedSticker>) => onChange(stickers.map((s) => (s.id === id ? { ...s, ...p } : s)));

  return (
    <div ref={ref} data-sticker-canvas className={`pointer-events-none absolute inset-0 z-20 ${className}`}>
      {stickers.map((s) => (
        <PlacedStickerView
          key={s.id}
          sticker={s}
          selected={selected === s.id}
          onSelect={() => setSelected(s.id)}
          onCommit={(p) => patch(s.id, p)}
          onDelete={() => { onChange(stickers.filter((x) => x.id !== s.id)); setSelected(null); }}
        />
      ))}
    </div>
  );
});

export function PlacedStickerView({ sticker, selected, onSelect, onCommit, onDelete }: {
  sticker: PlacedSticker; selected: boolean; onSelect: () => void;
  onCommit: (p: Partial<PlacedSticker>) => void; onDelete: () => void;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  // dragging starts only from the sticker itself, so the × and ↻ controls never move it
  const drag = useDragControls();
  const wrap = useRef<HTMLDivElement>(null);
  // live transform while the handle is being dragged
  const [live, setLive] = useState({ scale: sticker.scale, rotation: sticker.rotation });
  useEffect(() => setLive({ scale: sticker.scale, rotation: sticker.rotation }), [sticker.scale, sticker.rotation]);

  /** The wrapper is a 0×0 point at the sticker's centre */
  const center = () => { const r = wrap.current!.getBoundingClientRect(); return { x: r.left, y: r.top }; };

  const onDragEnd = () => {
    const canvas = wrap.current!.parentElement!.getBoundingClientRect();
    const c = center();
    x.set(0); y.set(0);
    onCommit({
      x: clamp(((c.x - canvas.left) / canvas.width) * 100, 0, 100),
      y: clamp(((c.y - canvas.top) / canvas.height) * 100, 0, 100),
    });
  };

  /** Resize + rotate by dragging the corner handle around the centre */
  const onHandleDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const c = center();
    const a0 = Math.atan2(e.clientY - c.y, e.clientX - c.x);
    const d0 = Math.hypot(e.clientX - c.x, e.clientY - c.y);
    const start = { ...live };
    let latest = start;
    const move = (ev: PointerEvent) => {
      const a = Math.atan2(ev.clientY - c.y, ev.clientX - c.x);
      const d = Math.hypot(ev.clientX - c.x, ev.clientY - c.y);
      latest = { rotation: Math.round(start.rotation + ((a - a0) * 180) / Math.PI), scale: clamp(start.scale * (d / d0), 0.35, 4) };
      setLive(latest);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      onCommit(latest);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const half = STICKER_SIZE / 2;
  const inv = 1 / live.scale; // keep the controls a constant size

  return (
    <motion.div
      ref={wrap}
      data-sticker
      drag
      dragListener={false}
      dragControls={drag}
      dragMomentum={false}
      onDragStart={onSelect}
      onDragEnd={onDragEnd}
      onTap={onSelect}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 18 }}
      className="pointer-events-auto absolute h-0 w-0 cursor-grab touch-none active:cursor-grabbing"
      style={{ x, y, left: `${sticker.x}%`, top: `${sticker.y}%`, zIndex: selected ? 30 : 1 }}
    >
      <div
        className="absolute"
        style={{ left: -half, top: -half, width: STICKER_SIZE, height: STICKER_SIZE, transform: `rotate(${live.rotation}deg) scale(${live.scale})` }}
      >
        <div className="h-full w-full" onPointerDown={(e) => drag.start(e)}>
          <StickerImage id={sticker.stickerId} size={STICKER_SIZE} className="pointer-events-none select-none" />
        </div>
        {selected && (
          <>
            <div className="pointer-events-none absolute -inset-1.5 rounded-xl border-2 border-dashed border-lavender-deep" style={{ borderWidth: 2 * inv }} />
            <button
              aria-label="Remove sticker"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onDelete}
              className="absolute -left-3 -top-3 grid h-7 w-7 place-items-center rounded-full border-2 border-ink/60 bg-white text-sm shadow-note"
              style={{ transform: `scale(${inv})` }}
            >×</button>
            <span
              role="slider"
              aria-label="Resize and rotate sticker"
              aria-valuenow={Math.round(live.scale * 100)}
              onPointerDown={onHandleDown}
              className="absolute -bottom-3 -right-3 grid h-7 w-7 cursor-nwse-resize touch-none place-items-center rounded-full border-2 border-ink/60 bg-butter text-sm shadow-note"
              style={{ transform: `scale(${inv})` }}
            >↻</span>
          </>
        )}
      </div>
    </motion.div>
  );
}

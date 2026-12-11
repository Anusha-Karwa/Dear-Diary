import { motion, useDragControls, useMotionValue } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { db, newId } from '@/lib/db';
import { PASTEL_BRIGHT, pastelFor } from '@/lib/random';
import { PASTELS, type PageItem, type Pastel } from '@/lib/types';
import { PlacedStickerView, placeSticker } from '../stickers/StickerCanvas';
import { DRAWER_HEIGHT } from '../stickers/StickerDrawer';
import { WashiTape } from '../WashiTape';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Which page a decoration belongs to (journal tabs count as separate pages) */
export function pageKeyOf(pathname: string, search: string) {
  const tab = new URLSearchParams(search).get('tab');
  return tab ? `${pathname}?tab=${tab}` : pathname;
}

/** Stickers + sticky notes for one page, saved in IndexedDB (and synced to the cloud) */
export function usePageDecor(page: string) {
  const row = useLiveQuery(() => db.pageDecor.get(page), [page]);
  const items = row?.items ?? [];
  const layerRef = useRef<HTMLDivElement>(null);

  const save = useCallback((next: PageItem[]) => db.pageDecor.put({ page, items: next, updatedAt: Date.now() }), [page]);

  /** Sticker tapped (no point) or dropped at a screen point */
  const addSticker = useCallback((stickerId: string, point?: { x: number; y: number }) => {
    if (!layerRef.current) return;
    const p = placeSticker(layerRef.current, stickerId, point, DRAWER_HEIGHT);
    if (p) void save([...items, { ...p, kind: 'sticker' }]);
  }, [items, save]);

  /** New empty sticky note in the middle of what you can see; returns its id */
  const addNote = useCallback(() => {
    if (!layerRef.current) return undefined;
    const p = placeSticker(layerRef.current, '', undefined, 0)!;
    const id = newId();
    void save([...items, { id, kind: 'note', text: '', color: pastelFor(id), x: p.x, y: p.y, scale: 1, rotation: (Math.random() - 0.5) * 6 }]);
    return id;
  }, [items, save]);

  return { items, save, layerRef, addSticker, addNote };
}

/** The transparent layer over a page that holds its stickers and sticky notes */
export const PageDecorLayer = forwardRef<HTMLDivElement, { items: PageItem[]; onChange: (next: PageItem[]) => void; focusId?: string }>(
  function PageDecorLayer({ items, onChange, focusId }, ref) {
    const [selected, setSelected] = useState<string | null>(null);
    useEffect(() => {
      const h = (e: PointerEvent) => { if (!(e.target as Element).closest?.('[data-sticker],[data-note]')) setSelected(null); };
      document.addEventListener('pointerdown', h);
      return () => document.removeEventListener('pointerdown', h);
    }, []);
    const patch = (id: string, p: Partial<PageItem>) => onChange(items.map((it) => (it.id === id ? { ...it, ...p } : it)));
    const remove = (id: string) => onChange(items.filter((it) => it.id !== id));

    return (
      <div ref={ref} aria-label="Stickers and sticky notes" className="pointer-events-none absolute inset-0 z-30">
        {items.map((it) => it.kind === 'sticker' && it.stickerId ? (
          <PlacedStickerView
            key={it.id}
            sticker={{ id: it.id, stickerId: it.stickerId, x: it.x, y: it.y, scale: it.scale, rotation: it.rotation }}
            selected={selected === it.id}
            onSelect={() => setSelected(it.id)}
            onCommit={(p) => patch(it.id, p)}
            onDelete={() => remove(it.id)}
          />
        ) : it.kind === 'note' ? (
          <FreeNote key={it.id} note={it} autoFocus={focusId === it.id} onChange={(p) => patch(it.id, p)} onDelete={() => remove(it.id)} />
        ) : null)}
      </div>
    );
  },
);

/** A sticky note you can type on; drag it by its tape strip */
function FreeNote({ note, autoFocus, onChange, onDelete }: {
  note: PageItem; autoFocus?: boolean; onChange: (p: Partial<PageItem>) => void; onDelete: () => void;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const drag = useDragControls();
  const wrap = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(note.text ?? '');
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setText(note.text ?? ''); }, [note.text, focused]);
  const color: Pastel = note.color ?? 'butter';

  const onDragEnd = () => {
    const layer = wrap.current!.parentElement!.getBoundingClientRect();
    const r = wrap.current!.getBoundingClientRect();
    x.set(0); y.set(0);
    onChange({
      x: clamp(((r.left + r.width / 2 - layer.left) / layer.width) * 100, 0, 100),
      y: clamp(((r.top + r.height / 2 - layer.top) / layer.height) * 100, 0, 100),
    });
  };

  return (
    <motion.div
      ref={wrap}
      data-note
      drag dragListener={false} dragControls={drag} dragMomentum={false} onDragEnd={onDragEnd}
      initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
      className={`group pointer-events-auto absolute w-44 rounded-[4px_14px_6px_12px] border-l-4 p-3 pt-4 shadow-[2px_4px_10px_-2px_rgba(91,75,90,0.35)] ${PASTEL_BRIGHT[color]}`}
      style={{ x, y, left: `${note.x}%`, top: `${note.y}%`, translateX: '-50%', translateY: '-50%', rotate: note.rotation }}
    >
      {/* the tape is the handle: grab it to move the note */}
      <div onPointerDown={(e) => drag.start(e)} className="absolute -top-3 left-1/2 h-7 w-20 -translate-x-1/2 cursor-grab touch-none active:cursor-grabbing" aria-label="Drag note" role="button">
        <WashiTape seed={note.id} width={80} height={22} className="left-0 top-1" />
      </div>
      <textarea
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); if (text !== (note.text ?? '')) onChange({ text }); }}
        placeholder="write something…"
        rows={Math.max(3, text.split('\n').length)}
        aria-label="Sticky note"
        className="w-full resize-none bg-transparent font-sticky text-lg leading-snug text-[#3D2C3C] outline-none placeholder:text-ink/40"
      />
      <div className="flex items-center justify-between opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <div className="flex gap-1" role="radiogroup" aria-label="Note colour">
          {PASTELS.map((p) => (
            <button key={p} role="radio" aria-checked={p === color} aria-label={p} onClick={() => onChange({ color: p })}
              className={`h-3.5 w-3.5 rounded-full border ${PASTEL_BRIGHT[p]} ${p === color ? 'ring-2 ring-ink/50' : ''}`} />
          ))}
        </div>
        <button onClick={onDelete} aria-label="Remove sticky note" className="grid h-6 w-6 place-items-center rounded-full bg-white/70 text-sm">×</button>
      </div>
    </motion.div>
  );
}

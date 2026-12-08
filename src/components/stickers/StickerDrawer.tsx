import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { db } from '@/lib/db';
import { BUILTIN_STICKERS, STICKER_CATEGORIES, type StickerCategory } from '@/lib/stickers';
import { customStickers } from '@/lib/store';
import { WashiTape } from '../WashiTape';
import { useToast } from '../Toast';
import { StickerImage } from './StickerImage';

/** Height the drawer takes up, so new stickers land in the visible part of the page */
export const DRAWER_HEIGHT = 300;

interface Props {
  open: boolean;
  onClose: () => void;
  /** A sticker was tapped (no point) or dragged and dropped at a screen point */
  onAdd: (stickerId: string, point?: { x: number; y: number }) => void;
}

/**
 * Pull-out sticker drawer that slides up from the bottom. No backdrop, so the
 * page stays usable. Tap a sticker to add it, or drag it onto the page.
 */
export function StickerDrawer({ open, onClose, onAdd }: Props) {
  const [cat, setCat] = useState<StickerCategory | 'mine'>('cute');
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null);
  const mine = useLiveQuery(() => db.customStickers.toArray(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const ids = cat === 'mine' ? (mine ?? []).map((m) => `c:${m.id}`) : BUILTIN_STICKERS.filter((b) => b.category === cat).map((b) => b.id);

  const upload = async (files: FileList | null) => {
    for (const f of files ?? []) {
      if (!f.type.startsWith('image/')) continue;
      await customStickers.add(f);
    }
    toast('Sticker added to “mine” 📎');
    if (fileRef.current) fileRef.current.value = '';
  };

  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.aside
            aria-label="Sticker drawer"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="paper-card fixed inset-x-0 bottom-0 z-[55] mx-auto max-w-2xl rounded-b-none border-b-0 px-4 pb-4 pt-5 pb-safe"
            style={{ height: DRAWER_HEIGHT }}
          >
            <WashiTape seed="drawer" pattern="dotted" color="lavender" width={110} className="-top-3 left-1/2 -translate-x-1/2" />
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-3xl leading-none">Sticker drawer ✿</h2>
              <button onClick={onClose} aria-label="Close sticker drawer" className="grid h-9 w-9 place-items-center rounded-full text-xl text-ink-soft hover:bg-ink/5">×</button>
            </div>
            <div className="-mx-1 mb-2 flex gap-1 overflow-x-auto pb-1" role="tablist">
              {STICKER_CATEGORIES.map((c) => (
                <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
                  className={`shrink-0 rounded-full px-3 py-1 font-round text-sm ${cat === c.id ? 'bg-blush shadow-note' : 'text-ink-soft hover:bg-ink/5'}`}>
                  {c.label}
                </button>
              ))}
            </div>
            <div className="grid max-h-[170px] grid-cols-5 gap-1 overflow-y-auto sm:grid-cols-8">
              {ids.map((id) => (
                <DrawerItem key={id} id={id} onAdd={onAdd} setGhost={setGhost}
                  onRemove={cat === 'mine' ? () => customStickers.remove(id.slice(2)) : undefined} />
              ))}
              {cat === 'mine' && (
                <button onClick={() => fileRef.current?.click()}
                  className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-ink/25 font-round text-xs text-ink-soft hover:bg-ink/5">
                  + upload<br />PNG
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/webp,image/gif,image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
            <p className="mt-1 text-center font-gaegu text-xs text-ink-soft">tap to add · or drag onto the page</p>
          </motion.aside>
        )}
      </AnimatePresence>
      {/* the sticker following your finger while dragging */}
      {ghost && (
        <div className="pointer-events-none fixed z-[70]" style={{ left: ghost.x - 38, top: ghost.y - 38 }}>
          <StickerImage id={ghost.id} size={76} className="scale-110 opacity-90" />
        </div>
      )}
    </>,
    document.body,
  );
}

function DrawerItem({ id, onAdd, setGhost, onRemove }: {
  id: string; onAdd: Props['onAdd'];
  setGhost: (g: { id: string; x: number; y: number } | null) => void; onRemove?: () => void;
}) {
  const start = useRef<{ x: number; y: number; dragging: boolean } | null>(null);

  // Our own pointer drag: the drawer clips its contents, so we draw a floating "ghost" instead
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, dragging: false };
  };
  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    if (!s.dragging && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.dragging = true;
    if (s.dragging) setGhost({ id, x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    setGhost(null);
    if (!s) return;
    if (s.dragging) onAdd(id, { x: e.clientX, y: e.clientY });
    else onAdd(id);
  };

  return (
    <motion.div whileHover={{ rotate: [-4, 4, 0], scale: 1.08 }} className="relative grid aspect-square touch-none place-items-center rounded-2xl hover:bg-butter/40">
      <button
        className="grid h-full w-full place-items-center"
        aria-label={`Add sticker ${id.replace(/^[bc]:/, '')}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { start.current = null; setGhost(null); }}
      >
        <StickerImage id={id} size={54} className="pointer-events-none" />
      </button>
      {onRemove && (
        <button onClick={onRemove} aria-label="Delete this sticker" className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-white text-xs shadow-note">×</button>
      )}
    </motion.div>
  );
}

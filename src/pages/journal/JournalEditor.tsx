import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { Flower, Heart } from '@/components/Doodles';
import { MoodPicker } from '@/components/MoodFace';
import { PageTransition } from '@/components/PageTransition';
import { PhotoStrip } from '@/components/PhotoStrip';
import { RichTextEditor } from '@/components/RichTextEditor';
import { StickerCanvas } from '@/components/stickers/StickerCanvas';
import { StickerDrawer } from '@/components/stickers/StickerDrawer';
import { useToast } from '@/components/Toast';
import { WashiTape } from '@/components/WashiTape';
import { useDebouncedCallback } from '@/hooks/useDebounced';
import { useStickerPage } from '@/hooks/useStickerPage';
import { db } from '@/lib/db';
import { fromKey, prettyLong } from '@/lib/dates';
import { addPhotos, deletePhoto } from '@/lib/photos';
import { journal } from '@/lib/store';
import type { JournalEntry, Photo, PlacedSticker } from '@/lib/types';

/** /journal/:id: one journal page. Everything autosaves. */
export function JournalEditor() {
  const { id = '' } = useParams();
  const entry = useLiveQuery(() => db.journal.get(id), [id], null);

  if (entry === null) return null; // still loading
  if (!entry) {
    return (
      <PageTransition>
        <EmptyState emoji="🍃" title="This page blew away">It may have been deleted.</EmptyState>
        <p className="text-center"><Link to="/journal" className="btn-soft">‹ back to the journal</Link></p>
      </PageTransition>
    );
  }
  return <PageTransition><Editor entry={entry} /></PageTransition>;
}

function Editor({ entry }: { entry: JournalEntry }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [status, setStatus] = useState<'saved' | 'saving'>('saved');
  const [editingDate, setEditingDate] = useState(false);
  const photos = useLiveQuery(async () => {
    const list = await db.photos.bulkGet(entry.photoIds);
    return list.filter(Boolean) as Photo[];
  }, [entry.photoIds.join()], []);

  const saveHtml = useDebouncedCallback(async (html: string) => {
    await journal.update(entry.id, { html });
    setStatus('saved');
  }, 600);

  const saveStickers = useCallback((stickers: PlacedSticker[]) => journal.update(entry.id, { stickers }), [entry.id]);
  const st = useStickerPage(entry.stickers, saveStickers);

  const onAddPhotos = async (files: File[]) => {
    const ids = await addPhotos(files, 'journal', entry.id);
    // re-read so a quick second upload doesn't overwrite the first
    const fresh = await db.journal.get(entry.id);
    await journal.update(entry.id, { photoIds: [...(fresh?.photoIds ?? []), ...ids] });
    toast(`${ids.length} photo${ids.length === 1 ? '' : 's'} taped in 📸`);
  };
  const onDeletePhoto = async (p: Photo) => {
    await deletePhoto(p.id);
    await journal.update(entry.id, { photoIds: entry.photoIds.filter((x) => x !== p.id) });
  };

  const remove = async () => {
    if (!confirm('Delete this whole page, photos included?')) return;
    await journal.remove(entry.id);
    toast('Page deleted 🍃');
    navigate('/journal');
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <Link to="/journal" className="btn-ghost !px-2">‹ all entries</Link>
        <span className="font-gaegu text-ink-soft" aria-live="polite">{status === 'saving' ? 'saving…' : 'saved ✓'}</span>
      </div>

      {/* ---- the page ---- */}
      <div className="paper-card relative px-5 pb-8 pt-10 sm:px-10">
        <WashiTape seed={entry.id + 'l'} rotate={-35} width={90} className="-left-5 -top-1" />
        <WashiTape seed={entry.id + 'r'} rotate={33} width={90} className="-right-5 -top-1" />
        <Flower size={26} className="absolute bottom-3 right-4 opacity-70" />

        <header className="mb-4">
          <button onClick={() => setEditingDate((v) => !v)} className="group text-left" aria-label="Change the date">
            <h1 className="text-4xl leading-tight sm:text-5xl">
              {prettyLong(fromKey(entry.date))}
              <span className="ml-2 align-middle font-ui text-sm text-ink-faint opacity-0 transition-opacity group-hover:opacity-100">✎ change</span>
            </h1>
          </button>
          <AnimatePresence>
            {editingDate && (
              <motion.input
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                type="date" className="input mt-2 !w-auto" value={entry.date} autoFocus aria-label="Entry date"
                onChange={(e) => e.target.value && journal.update(entry.id, { date: e.target.value })}
                onBlur={() => setEditingDate(false)}
              />
            )}
          </AnimatePresence>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="font-gaegu text-ink-soft">today I feel</span>
            <MoodPicker value={entry.mood} onChange={(mood) => journal.update(entry.id, { mood })} />
          </div>
        </header>

        <RichTextEditor
          docKey={entry.id}
          html={entry.html}
          onChange={(html) => { setStatus('saving'); saveHtml(html); }}
        />

        <div className="mt-8">
          <PhotoStrip photos={photos ?? []} onAdd={onAddPhotos} onDelete={onDeletePhoto} prompt="tape in some photos" />
        </div>

        <StickerCanvas ref={st.canvasRef} stickers={entry.stickers} onChange={saveStickers} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost text-sm text-ink-soft" onClick={remove}>🗑 delete page</button>
        <span className="flex items-center gap-1 font-gaegu text-ink-soft"><Heart size={14} /> tap a sticker to move, resize or remove it</span>
      </div>

      <StickerFab onClick={() => st.setDrawerOpen(true)} hidden={st.drawerOpen} />
      <StickerDrawer open={st.drawerOpen} onClose={() => st.setDrawerOpen(false)} onAdd={st.onAdd} />
    </div>
  );
}

/** Floating "stickers" button, sitting just above the mic */
export function StickerFab({ onClick, hidden }: { onClick: () => void; hidden?: boolean }) {
  return (
    <AnimatePresence>
      {!hidden && (
        <motion.button
          initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
          whileHover={{ rotate: [-8, 8, 0] }} whileTap={{ scale: 0.9 }}
          onClick={onClick}
          className="fixed bottom-[10.5rem] right-5 z-40 flex h-14 w-14 flex-col items-center justify-center rounded-full border-[2.5px] border-ink/80 bg-butter text-2xl shadow-lift md:bottom-28 md:right-9"
          aria-label="Open the sticker drawer"
        >
          ✿<span className="-mt-1 font-round text-[9px]">stickers</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

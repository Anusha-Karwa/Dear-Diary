import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BottomSheet } from '@/components/BottomSheet';
import { DoodleScatter } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';
import { StickyNote } from '@/components/StickyNote';
import { useToast } from '@/components/Toast';
import { WashiTape } from '@/components/WashiTape';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { ApiError, linkPreview, moodboardAI, normaliseUrl, type BoardSection } from '@/lib/ai';
import { db } from '@/lib/db';
import { tiltFor } from '@/lib/random';
import { moodboard } from '@/lib/store';
import type { BucketItem, MoodboardItem, MoodboardMeta } from '@/lib/types';
import { Dreaming, TalkSheet } from './TalkSheet';

/** /bucket/:id: the Pinterest-style board for one dream */
export function MoodboardPage() {
  const { id = '' } = useParams();
  const item = useLiveQuery(() => db.bucket.get(id), [id], null);
  if (item === null) return null;
  if (!item) {
    return (
      <PageTransition>
        <EmptyState emoji="🍃" title="This dream floated away">It may have been deleted.</EmptyState>
        <p className="text-center"><Link to="/bucket" className="btn-soft">‹ back to the bucket list</Link></p>
      </PageTransition>
    );
  }
  return <PageTransition><Board item={item} /></PageTransition>;
}

function Board({ item }: { item: BucketItem }) {
  // null = no board yet, undefined = still loading
  const metaOrNull = useLiveQuery(async () => (await db.moodboardMeta.get(item.id)) ?? null, [item.id]);
  const meta = metaOrNull ?? undefined;
  const items = useLiveQuery(() => db.moodboardItems.where('bucketId').equals(item.id).sortBy('order'), [item.id]) ?? [];
  const [params, setParams] = useSearchParams();
  const fromVoice = params.get('talk');
  const [talk, setTalk] = useState(!!fromVoice);
  const [adding, setAdding] = useState(false);
  const [regen, setRegen] = useState<BoardSection | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const toast = useToast();
  const images = items.filter((i) => i.type === 'image');
  const hasAI = !!meta && (meta.palette.length + meta.shotIdeas.length + meta.outfitIdeas.length + meta.places.length > 0);

  /** Ask the AI for fresh options for one section */
  const regenerate = async (section: BoardSection) => {
    setRegen(section);
    try {
      const transcripts = meta?.transcripts.length ? meta.transcripts : [`${item.title}. ${item.notes ?? ''}`];
      const r = await moodboardAI({
        mode: 'regenerate', section, dream: item.title, transcripts,
        current: meta ? { title: meta.title, palette: meta.palette, shotIdeas: meta.shotIdeas, outfitIdeas: meta.outfitIdeas, places: meta.places } : undefined,
        excludeImageIds: images.map((i) => i.externalId).filter(Boolean) as string[],
      });
      await moodboard.applyAI(item.id, r, 'regenerate', section);
      r.warnings.forEach((w) => toast(w));
      toast('Fresh ideas ✨');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Couldn’t regenerate. Try again?');
    } finally {
      setRegen(null);
    }
  };

  return (
    <div
      className="relative"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={async (e) => {
        e.preventDefault(); setDragOver(false);
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
        if (files.length) toast(`${await moodboard.addUploads(item.id, files)} photo(s) pinned 📌`);
      }}
    >
      <DoodleScatter seed={'mb' + item.id} count={6} />
      <Link to="/bucket" className="btn-ghost mb-2 !px-2">‹ bucket list</Link>
      <PageHeader title={<>{item.emoji ?? '✨'} {meta?.title || item.title}</>} subtitle={meta?.title ? item.title : 'your moodboard ✿'} />

      <div className="mb-6 flex flex-wrap gap-2">
        <motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={() => setTalk(true)}>
          🎙️ {hasAI ? 'Add more by talking' : 'Talk to create moodboard'}
        </motion.button>
        <button className="btn-soft" onClick={() => setAdding(true)}>+ add to board</button>
      </div>

      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-blush/40 font-hand text-4xl">drop to pin 📌</div>
      )}

      {/* ---- palette ---- */}
      {(meta?.palette.length ?? 0) > 0 && (
        <Section title="palette 🎨" onRegen={() => regenerate('palette')} busy={regen === 'palette'} disabled={!!regen}>
          <div className="flex flex-wrap gap-4">
            {meta!.palette.map((c, i) => <Swatch key={c + i} color={c} seed={item.id + i} />)}
          </div>
        </Section>
      )}

      {/* ---- the board ---- */}
      <Section title="the board 📌" onRegen={hasAI || images.some((i) => i.aiSection) ? () => regenerate('images') : undefined} regenLabel="new photos" busy={regen === 'images'} disabled={!!regen}>
        {regen === 'images' ? <Dreaming small /> : items.length === 0 ? (
          <EmptyState emoji="📌" title="An empty corkboard">Talk to create a board, or pin photos, links and notes.</EmptyState>
        ) : (
          <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 [&>*]:mb-5">
            {items.map((m) => <BoardTile key={m.id} item={m} />)}
          </div>
        )}
      </Section>

      {/* ---- AI ideas as sticky notes ---- */}
      {meta && (
        <div className="grid gap-6 md:grid-cols-3">
          <IdeaColumn meta={meta} field="shotIdeas" title="shot ideas 📸" regen={regen} onRegen={regenerate} />
          <IdeaColumn meta={meta} field="outfitIdeas" title="outfits 👗" regen={regen} onRegen={regenerate} />
          <IdeaColumn meta={meta} field="places" title="places & things to do 📍" regen={regen} onRegen={regenerate} />
        </div>
      )}

      <TalkSheet open={talk} onClose={() => { setTalk(false); if (fromVoice) setParams({}, { replace: true }); }}
        item={item} meta={meta} images={images} initialText={fromVoice ?? undefined} autoGo={!!fromVoice && metaOrNull !== undefined} />
      <AddSheet open={adding} onClose={() => setAdding(false)} bucketId={item.id} />
    </div>
  );
}

function Section({ title, children, onRegen, regenLabel = 'regenerate', busy, disabled }: {
  title: string; children: React.ReactNode; onRegen?: () => void; regenLabel?: string; busy?: boolean; disabled?: boolean;
}) {
  return (
    <section className="mb-10">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-3xl">{title}</h2>
        {onRegen && (
          <button className="btn-ghost !py-1 text-sm" onClick={onRegen} disabled={disabled}>
            <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} className="inline-block">↻</motion.span>
            {regenLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** A paint-chip swatch; tap to copy the hex code */
function Swatch({ color, seed }: { color: string; seed: string }) {
  const toast = useToast();
  return (
    <motion.button
      whileHover={{ y: -4, rotate: 0 }} style={{ rotate: tiltFor(seed, 4) }}
      onClick={() => { navigator.clipboard?.writeText(color); toast(`Copied ${color} 🎨`); }}
      className="relative w-20 bg-white p-1.5 pb-2 shadow-note sm:w-24" aria-label={`Colour ${color}, tap to copy`}
    >
      <WashiTape seed={seed} width={40} height={12} className="-top-1.5 left-1/2 -translate-x-1/2" />
      <span className="block h-16 w-full rounded-sm sm:h-20" style={{ background: color }} />
      <span className="mt-1 block font-mono text-[11px] text-ink-soft">{color}</span>
    </motion.button>
  );
}

function RemoveBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }} aria-label={label}
      className="absolute right-1.5 top-1.5 z-20 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-sm shadow-note transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">×</button>
  );
}

/** One pinned thing: photo, link card or note */
function BoardTile({ item }: { item: MoodboardItem }) {
  const tilt = tiltFor(item.id, 2);
  const remove = () => moodboard.removeItem(item);
  const wrap = (child: React.ReactNode) => (
    // no `layout` here: layout animations break balanced CSS columns
    <motion.div initial={{ opacity: 0, y: 14, rotate: tilt * 2 }} animate={{ opacity: 1, y: 0, rotate: tilt }} exit={{ opacity: 0, scale: 0.8 }}
      className="group relative inline-block w-full break-inside-avoid">{child}</motion.div>
  );
  if (item.type === 'note') {
    return wrap(<><StickyNote seed={item.id} size="sm">{item.text}</StickyNote><RemoveBtn onClick={remove} label="Remove note" /></>);
  }
  if (item.type === 'link') {
    return wrap(
      <a href={item.url} target="_blank" rel="noreferrer" className="relative block overflow-hidden rounded-xl bg-white shadow-note">
        <WashiTape seed={item.id} width={50} height={14} className="-top-1 left-1/2 -translate-x-1/2" />
        {item.previewImage && <img src={item.previewImage} alt="" loading="lazy" className="block max-h-56 w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />}
        <div className="p-3">
          <p className="flex items-center gap-1.5 text-xs text-ink-soft">
            {item.favicon && <img src={item.favicon} alt="" className="h-4 w-4 rounded" />}
            {item.url && new URL(item.url).hostname.replace(/^www\./, '')}
          </p>
          <p className="mt-1 font-round font-medium leading-snug">{item.title}</p>
          {item.description && <p className="mt-1 line-clamp-3 text-sm text-ink-soft">{item.description}</p>}
        </div>
        <RemoveBtn onClick={remove} label="Remove link" />
      </a>,
    );
  }
  return wrap(<BoardPhoto item={item} onRemove={remove} />);
}

function BoardPhoto({ item, onRemove }: { item: MoodboardItem; onRemove: () => void }) {
  const photo = useLiveQuery(() => (item.photoId ? db.photos.get(item.photoId) : undefined), [item.photoId]);
  const local = useObjectUrl(photo?.blob);
  const src = item.url ?? local;
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <figure className="relative bg-white p-1.5 pb-2 shadow-note">
      <WashiTape seed={item.id} width={54} height={15} className="-top-2 left-1/2 -translate-x-1/2" />
      {src ? (
        <img src={src} alt={item.title ?? ''} loading="lazy" onError={() => setBroken(true)} className="block w-full bg-paper-shade"
          style={item.width && item.height ? { aspectRatio: `${item.width} / ${item.height}` } : undefined} />
      ) : <div className="aspect-square bg-paper-shade" />}
      {item.credit && (
        <figcaption className="mt-1 px-0.5 text-[10px] leading-tight text-ink-soft">
          📷 <a href={item.credit.link} target="_blank" rel="noreferrer" className="underline decoration-dotted">{item.credit.name}</a> on{' '}
          <a href="https://unsplash.com/?utm_source=my_2027_planner&utm_medium=referral" target="_blank" rel="noreferrer" className="underline decoration-dotted">Unsplash</a>
        </figcaption>
      )}
      <RemoveBtn onClick={onRemove} label="Remove photo" />
    </figure>
  );
}

function IdeaColumn({ meta, field, title, regen, onRegen }: {
  meta: MoodboardMeta; field: 'shotIdeas' | 'outfitIdeas' | 'places'; title: string;
  regen: BoardSection | null; onRegen: (s: BoardSection) => void;
}) {
  const ideas = meta[field];
  if (!ideas.length && regen !== field) return null;
  return (
    <Section title={title} onRegen={() => onRegen(field)} busy={regen === field} disabled={!!regen}>
      {regen === field ? <Dreaming small /> : (
        <div className="space-y-4">
          <AnimatePresence>
            {ideas.map((t, i) => (
              <motion.div key={t} layout exit={{ opacity: 0, x: 30 }} className="group relative">
                <StickyNote seed={meta.bucketId + field + t} size="sm">{t}</StickyNote>
                <RemoveBtn onClick={() => moodboard.removeIdea(meta.bucketId, field, i)} label={`Remove “${t}”`} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </Section>
  );
}

/** Pin a photo (upload or image URL), a link, or a note */
function AddSheet({ open, onClose, bucketId }: { open: boolean; onClose: () => void; bucketId: string }) {
  const [tab, setTab] = useState<'photo' | 'url' | 'link' | 'note'>('photo');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  const done = (msg: string) => { toast(msg); setValue(''); setErr(null); onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (tab === 'note') { if (value.trim()) { await moodboard.addNote(bucketId, value.trim()); done('Note pinned 📝'); } return; }
    const url = normaliseUrl(value);
    if (!url) { setErr('That doesn’t look like a link.'); return; }
    setBusy(true);
    try {
      if (tab === 'url') { await moodboard.addImageUrl(bucketId, url); done('Image pinned 📌'); }
      else { await moodboard.addLink(bucketId, await linkPreview(url)); done('Link pinned 🔗'); }
    } finally { setBusy(false); }
  };

  const TABS = [['photo', '📷 upload'], ['url', '🖼️ image link'], ['link', '🔗 any link'], ['note', '📝 note']] as const;
  return (
    <BottomSheet open={open} onClose={onClose} title="Pin something 📌">
      <div className="mb-4 flex flex-wrap gap-1" role="tablist">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setValue(''); setErr(null); }}
            className={`rounded-full px-3 py-1 font-round text-sm ${tab === id ? 'bg-blush shadow-note' : 'text-ink-soft hover:bg-ink/5'}`}>{label}</button>
        ))}
      </div>
      {tab === 'photo' ? (
        <div className="space-y-3">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 px-4 py-8 text-center hover:bg-butter/30">
            <span className="text-3xl">📷</span>
            <span className="font-gaegu text-lg text-ink-soft">choose photos (or drop them anywhere on the board)</span>
            <input type="file" accept="image/*" multiple hidden onChange={async (e) => {
              const files = [...(e.target.files ?? [])];
              if (files.length) done(`${await moodboard.addUploads(bucketId, files)} photo(s) pinned 📌`);
            }} />
          </label>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {tab === 'note' ? (
            <textarea autoFocus className="input min-h-[90px] font-sticky text-lg" placeholder="pack the film camera 📷" value={value} onChange={(e) => setValue(e.target.value)} />
          ) : (
            <input autoFocus className="input" inputMode="url" placeholder={tab === 'url' ? 'https://… (a .jpg / .png link)' : 'paste a Pinterest, Instagram or any link'} value={value} onChange={(e) => setValue(e.target.value)} />
          )}
          {err && <p className="text-sm text-blush-deep" role="alert">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" disabled={!value.trim() || busy}>{busy ? 'fetching preview…' : 'Pin it ✿'}</button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}

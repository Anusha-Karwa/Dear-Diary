import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { differenceInCalendarDays, format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BottomSheet } from '@/components/BottomSheet';
import { DoodleScatter } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';
import { PhotoStrip } from '@/components/PhotoStrip';
import { Polaroid } from '@/components/Polaroid';
import { TapedCard } from '@/components/TapedCard';
import { useToast } from '@/components/Toast';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, todayKey } from '@/lib/dates';
import { PASTEL_BG } from '@/lib/random';
import { bucket, BUCKET_CATEGORIES, countdowns } from '@/lib/store';
import type { BucketCategory, BucketItem, Photo } from '@/lib/types';
import { BucketForm } from './BucketForm';
import { DoneStamp } from './DoneStamp';

type Filter = 'all' | 'dreaming' | 'done';

/** /bucket: dream cards with filters */
export function BucketPage() {
  const items = useLiveQuery(() => db.bucket.orderBy('createdAt').toArray(), []);
  const [filter, setFilter] = useState<Filter>('all');
  const [cat, setCat] = useState<BucketCategory | null>(null);
  const [editing, setEditing] = useState<BucketItem | 'new' | null>(null);
  const [proofFor, setProofFor] = useState<string | null>(null);

  const list = (items ?? [])
    .filter((i) => (filter === 'all' || i.status === filter) && (!cat || i.category === cat))
    // dreams first, done ones after; each by target date
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999'));
  const count = (f: Filter) => (items ?? []).filter((i) => f === 'all' || i.status === f).length;

  return (
    <PageTransition fit>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <DoodleScatter seed="bucket" count={7} />
        <PageHeader title="Bucket List" subtitle="dreams for 2027 🌈"
          right={<motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={() => setEditing('new')}>+ new dream</motion.button>} />

        <div className="mb-1 flex shrink-0 items-center gap-3 overflow-x-auto pb-2 md:flex-wrap">
          <div className="flex shrink-0 rounded-full bg-paper-shade p-1 font-round text-sm sm:text-base" role="tablist" aria-label="Filter dreams">
            {(['all', 'dreaming', 'done'] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`relative rounded-full px-4 py-1.5 capitalize ${filter === f ? 'text-ink' : 'text-ink-soft'}`}>
                {filter === f && <motion.span layoutId="bucket-filter" className="absolute inset-0 rounded-full bg-mint shadow-note" />}
                <span className="relative">{f === 'done' ? 'Done ✨' : f === 'dreaming' ? 'Dreaming ☁️' : 'All'} <span className="text-xs text-ink-soft">{count(f)}</span></span>
              </button>
            ))}
          </div>
          <div className="flex shrink-0 gap-1.5 md:flex-wrap">
            {BUCKET_CATEGORIES.map((c) => (
              <button key={c.id} onClick={() => setCat(cat === c.id ? null : c.id)} aria-pressed={cat === c.id}
                className={`chip shrink-0 whitespace-nowrap text-sm ${PASTEL_BG[c.color]} ${cat && cat !== c.id ? 'opacity-40' : ''} ${cat === c.id ? 'ring-2 ring-ink/40' : ''}`}>
                {c.emoji} {c.id}
              </button>
            ))}
          </div>
        </div>

        <PageBody className="-mx-3 px-3 pb-4 pt-5">
        {!list.length ? (
          <EmptyState emoji="🌈" title={items?.length ? 'Nothing here with these filters' : 'No dreams yet'}>
            {items?.length ? 'Try another filter.' : 'What do you want 2027 to hold? Add your first dream ✿'}
          </EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence>
              {list.map((item, i) => (
                <DreamCard key={item.id} item={item} index={i} onEdit={() => setEditing(item)} onDone={() => setProofFor(item.id)} />
              ))}
            </AnimatePresence>
          </div>
        )}
        </PageBody>
      </div>

      <BucketForm open={editing !== null} item={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
      <ProofSheet bucketId={proofFor} onClose={() => setProofFor(null)} />
    </PageTransition>
  );
}

function DreamCard({ item, index, onEdit, onDone }: { item: BucketItem; index: number; onEdit: () => void; onDone: () => void }) {
  const cat = BUCKET_CATEGORIES.find((c) => c.id === item.category)!;
  const done = item.status === 'done';
  const [fresh, setFresh] = useState(false);
  const thunk = useAnimationControls();
  const ref = useRef<HTMLDivElement>(null);
  const toast = useToast();

  const countdown = useLiveQuery(() => db.countdowns.where('bucketItemId').equals(item.id).first(), [item.id]);
  const board = useLiveQuery(async () => {
    const [meta, imgs] = await Promise.all([
      db.moodboardMeta.get(item.id),
      db.moodboardItems.where('bucketId').equals(item.id).filter((m) => m.type === 'image').limit(3).toArray(),
    ]);
    return { palette: meta?.palette ?? [], imgs };
  }, [item.id]);
  const proofs = useLiveQuery(async () => (await db.photos.bulkGet(item.proofPhotoIds.slice(0, 3))).filter(Boolean) as Photo[], [item.proofPhotoIds.join()]);

  const markDone = async () => {
    await bucket.markDone(item.id);
    setFresh(true);
    // the card dips as the stamp lands
    thunk.start({ y: [0, 7, -2, 0], scale: [1, 0.97, 1.01, 1], transition: { duration: 0.35, delay: 0.12 } });
    setTimeout(() => burst(ref.current ?? undefined, 'big'), 180);
    setTimeout(onDone, 1100);
  };

  const startCountdown = async (date = item.targetDate) => {
    if (!date) return;
    await countdowns.add({ title: item.title, emoji: item.emoji ?? '✨', targetDate: date, bucketItemId: item.id });
    toast(`Counting down to ${item.title} ⏳ (it's on Home)`);
  };
  const daysLeft = countdown ? differenceInCalendarDays(fromKey(countdown.targetDate), fromKey(todayKey())) : null;

  return (
    <motion.div ref={ref} layout exit={{ opacity: 0, scale: 0.9 }} animate={thunk}>
      <TapedCard seed={item.id} index={Math.min(index, 6)} className={`h-full ${done ? 'bg-mint/30' : ''}`}>
        {done && <DoneStamp fresh={fresh} />}
        <div className={done ? 'opacity-75' : ''}>
          <div className="flex items-start gap-3">
            <span className="text-4xl leading-none">{item.emoji ?? cat.emoji}</span>
            <div className="min-w-0 flex-1">
              <h2 className="font-hand text-3xl leading-[1.05]">{item.title}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span className={`chip !py-0.5 ${PASTEL_BG[cat.color]}`}>{cat.emoji} {cat.id}</span>
                {item.targetDate && <span className="font-gaegu text-sm text-ink-soft">🎯 by {format(fromKey(item.targetDate), 'd MMM yyyy')}</span>}
              </div>
            </div>
            <button onClick={onEdit} className="grid h-8 w-8 place-items-center rounded-full text-ink-soft hover:bg-ink/5" aria-label={`Edit ${item.title}`}>✎</button>
          </div>
          {item.notes && <p className="mt-3 font-sticky text-lg leading-snug">{item.notes}</p>}
          {item.links.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.links.map((l) => (
                <a key={l} href={l} target="_blank" rel="noreferrer" className="chip bg-white/80 text-xs underline decoration-dotted">🔗 {new URL(l).hostname.replace(/^www\./, '')}</a>
              ))}
            </div>
          )}

          {/* a peek at the moodboard */}
          {board && (board.imgs.length > 0 || board.palette.length > 0) && (
            <Link to={`/bucket/${item.id}`} className="mt-3 flex items-center gap-2">
              {board.palette.slice(0, 5).map((c) => <span key={c} className="h-5 w-5 rounded-full border border-ink/20" style={{ background: c }} />)}
              {board.imgs.map((m) => <BoardThumb key={m.id} url={m.url} photoId={m.photoId} />)}
            </Link>
          )}
        </div>

        {proofs && proofs.length > 0 && (
          <div className="relative z-30 mt-4 grid grid-cols-3 gap-3">
            {proofs.map((p) => <ProofPolaroid key={p.id} photo={p} />)}
          </div>
        )}

        <div className="relative z-30 mt-4 flex flex-wrap gap-2">
          <Link to={`/bucket/${item.id}`} className="btn-soft !px-3 !py-1.5 text-sm">🎨 moodboard</Link>
          {countdown ? (
            <span className="chip bg-baby text-sm">⏳ {daysLeft! > 0 ? `${daysLeft} days` : daysLeft === 0 ? 'today!' : 'passed'}</span>
          ) : item.targetDate ? (
            <button className="btn-soft !px-3 !py-1.5 text-sm" onClick={() => startCountdown()}>⏳ countdown</button>
          ) : (
            <label className="btn-soft relative cursor-pointer !px-3 !py-1.5 text-sm" title="Pick a date to count down to">
              ⏳ countdown
              <input type="date" className="absolute inset-0 cursor-pointer opacity-0" min={todayKey()} aria-label="Countdown date"
                onChange={(e) => { if (e.target.value) { bucket.update(item.id, { targetDate: e.target.value }); startCountdown(e.target.value); } }} />
            </label>
          )}
          {done ? (
            <>
              <button className="btn-soft !px-3 !py-1.5 text-sm" onClick={onDone}>📸 proof</button>
              <button className="btn-ghost !px-3 !py-1.5 text-sm text-ink-soft" onClick={() => { setFresh(false); bucket.markDreaming(item.id); }}>undo</button>
            </>
          ) : (
            <motion.button whileTap={{ scale: 0.9 }} className="btn-primary !px-3 !py-1.5 text-sm" onClick={markDone}>✓ Done!</motion.button>
          )}
        </div>
      </TapedCard>
    </motion.div>
  );
}

function BoardThumb({ url, photoId }: { url?: string; photoId?: string }) {
  const photo = useLiveQuery(() => (photoId ? db.photos.get(photoId) : undefined), [photoId]);
  const local = useObjectUrl(photo?.blob);
  const src = url ?? local;
  return src ? <img src={src} alt="" className="h-10 w-10 rounded-md border-2 border-white object-cover shadow-note" loading="lazy" /> : null;
}

function ProofPolaroid({ photo }: { photo: Photo }) {
  const url = useObjectUrl(photo.blob);
  return url ? <Polaroid seed={photo.id} src={url} caption={photo.caption} /> : null;
}

/** "You did it! Upload photo proof" sheet */
function ProofSheet({ bucketId, onClose }: { bucketId: string | null; onClose: () => void }) {
  const item = useLiveQuery(() => (bucketId ? db.bucket.get(bucketId) : undefined), [bucketId]);
  const photos = useLiveQuery(async () => (item ? ((await db.photos.bulkGet(item.proofPhotoIds)).filter(Boolean) as Photo[]) : []), [item?.proofPhotoIds.join()]);
  const toast = useToast();
  return (
    <BottomSheet open={!!bucketId} onClose={onClose} title={<>You did it!! 🎉</>}>
      {item && (
        <>
          <p className="mb-4 font-sticky text-xl">“{item.title}” is officially done. Tape in some photo proof 📸</p>
          <PhotoStrip
            photos={photos ?? []}
            prompt="drop your proof here"
            onAdd={async (files) => { const n = await bucket.addProof(item.id, files); toast(`${n} proof photo${n === 1 ? '' : 's'} taped on ✨`); }}
            onDelete={(p) => bucket.removeProof(item.id, p.id)}
          />
          <div className="mt-4 text-right"><button className="btn-primary" onClick={onClose}>All done ✿</button></div>
        </>
      )}
    </BottomSheet>
  );
}

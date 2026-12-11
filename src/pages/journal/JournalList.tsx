import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { MoodFace } from '@/components/MoodFace';
import { StickerImage } from '@/components/stickers/StickerImage';
import { TapedCard } from '@/components/TapedCard';
import { PageBody } from '@/components/PageTransition';
import { WashiTape } from '@/components/WashiTape';
import { useObjectUrl } from '@/hooks/useObjectUrl';
import { db } from '@/lib/db';
import { fromKey, todayKey } from '@/lib/dates';
import { MOODS } from '@/lib/moods';
import { tiltFor } from '@/lib/random';
import { htmlToText } from '@/lib/sanitize';
import { journal } from '@/lib/store';
import type { JournalEntry, Mood } from '@/lib/types';

/** Past entries (list or grid) with search + mood filter, and a button to today's page. */
export function JournalList() {
  const navigate = useNavigate();
  const entries = useLiveQuery(() => db.journal.orderBy('date').reverse().toArray(), []);
  const [q, setQ] = useState('');
  const [mood, setMood] = useState<Mood | null>(null);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const today = todayKey();
  const todays = entries?.find((e) => e.date === today);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (entries ?? []).filter((e) =>
      (mood === null || e.mood === mood) &&
      (!needle || htmlToText(e.html).toLowerCase().includes(needle) || format(fromKey(e.date), 'EEEE d MMMM yyyy').toLowerCase().includes(needle)));
  }, [entries, q, mood]);

  const openToday = async () => navigate(`/journal/${(todays ?? (await journal.create(today))).id}`);
  const newEntry = async () => navigate(`/journal/${(await journal.create(today)).id}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <TapedCard dense seed="j-today" tape="corners" maxTilt={0.6} className="dot-grid shrink-0" wiggle={false}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[12rem] flex-1">
            <p className="font-hand text-2xl leading-none sm:text-3xl">{format(new Date(), 'EEEE, d MMMM')} ✿</p>
            <p className="mt-0.5 text-sm text-ink-soft">{todays ? 'You’ve started today’s page. Keep going!' : 'A fresh page is waiting for you.'}</p>
          </div>
          <div className="flex gap-2">
            <motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={openToday}>{todays ? 'Keep writing ✎' : 'Write today ✎'}</motion.button>
            <button className="btn-soft" onClick={newEntry}>+ new entry</button>
          </div>
        </div>
      </TapedCard>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <input className="input max-w-[220px] !py-1.5" placeholder="🔍 search entries…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search entries" />
        <div className="flex items-center gap-1" role="group" aria-label="Filter by mood">
          {MOODS.map((m) => (
            <button key={m.value} onClick={() => setMood(mood === m.value ? null : m.value)} aria-pressed={mood === m.value} title={`Only ${m.label} days`}
              className={`rounded-full p-0.5 transition-opacity ${mood !== null && mood !== m.value ? 'opacity-40' : ''} ${mood === m.value ? 'ring-2 ring-ink/40' : ''}`}>
              <MoodFace mood={m.value} size={28} />
            </button>
          ))}
        </div>
        <div className="ml-auto flex rounded-full bg-paper-shade p-0.5 font-round text-sm">
          {(['grid', 'list'] as const).map((l) => (
            <button key={l} onClick={() => setLayout(l)} aria-pressed={layout === l} className={`rounded-full px-3 py-1 ${layout === l ? 'bg-white shadow-note' : 'text-ink-soft'}`}>
              {l === 'grid' ? '▦ grid' : '☰ list'}
            </button>
          ))}
        </div>
      </div>

      <PageBody className="-mx-2 px-2 pb-2 pt-4">
      {!shown.length ? (
        <EmptyState emoji="📔" title={entries?.length ? 'No entries match' : 'No entries yet'}>
          {entries?.length ? 'Try another word or mood.' : 'Your first page is one tap away ✿'}
        </EmptyState>
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence>{shown.map((e, i) => <EntryCard key={e.id} entry={e} index={i} />)}</AnimatePresence>
        </div>
      ) : (
        <ul className="space-y-3">{shown.map((e) => <EntryRow key={e.id} entry={e} />)}</ul>
      )}
      </PageBody>
    </div>
  );
}

function FirstPhoto({ id }: { id?: string }) {
  const photo = useLiveQuery(() => (id ? db.photos.get(id) : undefined), [id]);
  const url = useObjectUrl(photo?.blob);
  if (!url) return null;
  return (
    <div className="relative float-right mb-1 ml-3 w-24 rotate-3 bg-white p-1 pb-3 shadow-note">
      <WashiTape seed={id} width={36} height={11} className="-top-1.5 left-1/2 -translate-x-1/2" />
      <img src={url} alt="" className="aspect-square w-full object-cover" />
    </div>
  );
}

function EntryCard({ entry, index }: { entry: JournalEntry; index: number }) {
  const text = htmlToText(entry.html);
  return (
    <Link to={`/journal/${entry.id}`} className="block">
      <TapedCard dense seed={entry.id} index={Math.min(index, 6)} maxTilt={1.5} className="ruled h-full min-h-[150px]">
        <div className="mb-1 flex items-start justify-between gap-2">
          <p className="font-hand text-2xl leading-tight">{format(fromKey(entry.date), 'EEE, d MMM yyyy')}</p>
          {entry.mood && <MoodFace mood={entry.mood} size={30} />}
        </div>
        <FirstPhoto id={entry.photoIds[0]} />
        <p className="font-sticky text-lg leading-8 text-ink/90">{text ? (text.length > 160 ? text.slice(0, 160) + '…' : text) : <span className="text-ink-faint">(empty page)</span>}</p>
        {entry.stickers.length > 0 && (
          <div className="mt-2 flex -space-x-3">
            {entry.stickers.slice(0, 4).map((s) => <StickerImage key={s.id} id={s.stickerId} size={30} />)}
          </div>
        )}
      </TapedCard>
    </Link>
  );
}

function EntryRow({ entry }: { entry: JournalEntry }) {
  const text = htmlToText(entry.html);
  return (
    <li>
      <Link to={`/journal/${entry.id}`} className="flex items-center gap-3 rounded-2xl border border-paper-line bg-white/70 px-4 py-3 shadow-paper hover:bg-white" style={{ rotate: `${tiltFor(entry.id, 0.6)}deg` }}>
        <span className="w-24 shrink-0 font-hand text-xl leading-none">{format(fromKey(entry.date), 'd MMM yy')}</span>
        {entry.mood ? <MoodFace mood={entry.mood} size={26} /> : <span className="w-[26px]" />}
        <span className="min-w-0 flex-1 truncate font-sticky text-lg">{text || '(empty page)'}</span>
        {entry.photoIds.length > 0 && <span className="text-sm text-ink-soft">📷 {entry.photoIds.length}</span>}
      </Link>
    </li>
  );
}

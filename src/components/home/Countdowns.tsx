import { AnimatePresence, motion } from 'framer-motion';
import { differenceInCalendarDays, format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, todayKey } from '@/lib/dates';
import { PASTEL_DEEP, pastelFor } from '@/lib/random';
import { countdowns as store } from '@/lib/store';
import type { Countdown } from '@/lib/types';
import { EmptyState } from '../EmptyState';
import { TapedCard } from '../TapedCard';

/** "23 days until Goa trip ✈️" with a progress ring. */
export function Countdowns({ index = 0, className = '' }: { index?: number; className?: string }) {
  const today = todayKey();
  const list = useLiveQuery(() => db.countdowns.orderBy('targetDate').toArray(), []);
  const bucket = useLiveQuery(() => db.bucket.toArray(), []);
  const [adding, setAdding] = useState(false);
  // upcoming first, then past ones
  const sorted = [...(list ?? [])].sort((a, b) => Number(a.targetDate < today) - Number(b.targetDate < today) || a.targetDate.localeCompare(b.targetDate));

  return (
    <TapedCard dense seed="w-countdowns" index={index} maxTilt={0.7} className={`flex min-h-0 flex-col ${className}`} title={<>Countdowns <span className="text-xl">⏳</span></>}>
      {!sorted.length && !adding && <EmptyState emoji="⏳" title="Nothing to count down to… yet" />}
      <ul className="min-h-[52px] flex-1 space-y-1 overflow-y-auto">
        <AnimatePresence>
          {sorted.map((c) => (
            <CountdownRow key={c.id} c={c} today={today} bucketTitle={bucket?.find((b) => b.id === c.bucketItemId)?.title} />
          ))}
        </AnimatePresence>
      </ul>
      <AnimatePresence mode="wait">
        {adding ? (
          <AddCountdown key="form" bucket={bucket ?? []} onDone={() => setAdding(false)} />
        ) : (
          <motion.button key="btn" className="btn-soft mt-2 shrink-0 self-start !py-1.5 text-sm" onClick={() => setAdding(true)}>+ countdown</motion.button>
        )}
      </AnimatePresence>
    </TapedCard>
  );
}

/** A small hand-drawn-ish progress ring */
export function ProgressRing({ pct, color, size = 52, children }: { pct: number; color: string; size?: number; children?: React.ReactNode }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="white" stroke="#EFE6D6" strokeWidth="5" />
        <motion.circle
          cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, pct))) }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <span className="relative text-xl">{children}</span>
    </div>
  );
}

function CountdownRow({ c, today, bucketTitle }: { c: Countdown; today: string; bucketTitle?: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const left = differenceInCalendarDays(fromKey(c.targetDate), fromKey(today));
  const total = Math.max(1, differenceInCalendarDays(fromKey(c.targetDate), new Date(c.createdAt)));
  const pct = left <= 0 ? 1 : 1 - left / total;
  const isToday = left === 0;

  // confetti on the big day (once per visit)
  useEffect(() => {
    if (isToday && ref.current) {
      const t = setTimeout(() => burst(ref.current!, 'big'), 500);
      return () => clearTimeout(t);
    }
  }, [isToday]);

  return (
    <motion.li ref={ref} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
      className={`group flex items-center gap-3 rounded-2xl px-2 py-1 ${isToday ? 'bg-butter' : ''} ${left < 0 ? 'opacity-60' : ''}`}>
      <ProgressRing pct={pct} color={PASTEL_DEEP[pastelFor(c.id)]} size={42}>{c.emoji}</ProgressRing>
      <div className="min-w-0 flex-1">
        {isToday ? (
          <motion.p animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="font-hand text-2xl leading-none">It's today!! {c.title} 🎉</motion.p>
        ) : (
          <p className="font-sticky text-lg leading-tight">
            <span className="font-hand text-3xl">{Math.abs(left)}</span> day{Math.abs(left) === 1 ? '' : 's'} {left > 0 ? 'until' : 'since'} <b className="font-normal">{c.title}</b> {c.emoji}
          </p>
        )}
        <p className="font-gaegu text-sm text-ink-soft">
          {format(fromKey(c.targetDate), 'EEE d MMM yyyy')}
          {bucketTitle && <> · <Link to="/bucket" className="underline decoration-dotted">🌈 {bucketTitle}</Link></>}
        </p>
      </div>
      <button onClick={() => store.remove(c.id)} aria-label={`Delete countdown ${c.title}`} className="px-1 text-ink-soft opacity-60 hover:opacity-100">×</button>
    </motion.li>
  );
}

function AddCountdown({ bucket, onDone }: { bucket: { id: string; title: string }[]; onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('✨');
  const [date, setDate] = useState('');
  const [link, setLink] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    await store.add({ title: title.trim(), emoji: emoji || '✨', targetDate: date, bucketItemId: link || undefined });
    onDone();
  };

  return (
    <motion.form initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={save}
      className="dot-grid mt-3 space-y-2 rounded-2xl border-2 border-dashed border-baby-deep p-3">
      <div className="flex gap-2">
        <input className="input !w-14 text-center text-xl" value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Emoji" maxLength={4} />
        <input autoFocus className="input font-sticky text-lg" placeholder="Goa trip" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
      </div>
      <div className="flex flex-wrap gap-2">
        <input type="date" className="input !w-auto" value={date} min={todayKey()} onChange={(e) => setDate(e.target.value)} aria-label="Target date" />
        {bucket.length > 0 && (
          <select className="input !w-auto" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link to bucket-list item">
            <option value="">link a dream (optional)</option>
            {bucket.map((b) => <option key={b.id} value={b.id}>🌈 {b.title}</option>)}
          </select>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn-primary" disabled={!title.trim() || !date}>Start counting ✿</button>
      </div>
    </motion.form>
  );
}

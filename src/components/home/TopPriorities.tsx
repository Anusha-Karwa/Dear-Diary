import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, todayKey } from '@/lib/dates';
import { setPriority } from '@/lib/store';
import { TapedCard } from '../TapedCard';

/**
 * Top 3 for today. Stored per date, so they "reset" every morning
 * while past days stay saved (see "past days").
 */
export function TopPriorities({ index = 0, className = '' }: { index?: number; className?: string }) {
  const today = todayKey();
  const row = useLiveQuery(() => db.priorities.get(today), [today]);
  const past = useLiveQuery(
    () => db.priorities.where('date').below(today).reverse().limit(14).toArray(),
    [today],
  );
  const [showPast, setShowPast] = useState(false);
  const items = row?.items ?? [0, 1, 2].map(() => ({ text: '', done: false }));
  const doneCount = items.filter((i) => i.text && i.done).length;

  return (
    <TapedCard dense seed="w-priorities" index={index} maxTilt={0.7} className={`flex min-h-0 flex-col ${className}`} title={<>Top 3 today <span className="text-xl">⭐</span></>}>
      <ol className="ruled space-y-0">
        {items.map((it, i) => <PriorityLine key={`${today}-${i}`} i={i} text={it.text} done={it.done} date={today} />)}
      </ol>
      <div className="mt-2 flex items-center justify-between font-gaegu text-ink-soft">
        <span>{doneCount === 3 ? 'all three! you did it 🎉' : `${doneCount}/3 done`}</span>
        <button className="underline decoration-dotted" onClick={() => setShowPast((s) => !s)}>{showPast ? 'hide' : 'past days ›'}</button>
      </div>
      <AnimatePresence>
        {showPast && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
              {past?.filter((p) => p.items.some((x) => x.text)).map((p) => (
                <div key={p.date} className="rounded-xl bg-paper-shade px-3 py-2">
                  <p className="font-gaegu text-sm text-ink-soft">{format(fromKey(p.date), 'EEE d MMM')}</p>
                  {p.items.filter((x) => x.text).map((x, i) => (
                    <p key={i} className={`font-sticky ${x.done ? 'line-through opacity-60' : ''}`}>{x.done ? '✓' : '○'} {x.text}</p>
                  ))}
                </div>
              ))}
              {!past?.some((p) => p.items.some((x) => x.text)) && <p className="font-gaegu text-ink-soft">nothing saved yet ✿</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </TapedCard>
  );
}

function PriorityLine({ i, text, done, date }: { i: number; text: string; done: boolean; date: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState(text);
  const [focused, setFocused] = useState(false);
  // pick up saved text once it loads (or changes elsewhere), unless you're typing
  useEffect(() => { if (!focused) setDraft(text); }, [text, focused]);
  return (
    <li className="flex h-9 items-center gap-2">
      <span className="w-5 font-hand text-2xl text-blush-deep">{i + 1}.</span>
      <input
        className={`min-w-0 flex-1 bg-transparent font-sticky text-xl outline-none placeholder:text-ink-faint ${done && text ? 'text-ink-soft line-through' : ''}`}
        placeholder={['the big one…', 'next up…', 'and also…'][i]}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); if (draft !== text) setPriority(date, i, { text: draft }); }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label={`Priority ${i + 1}`}
      />
      <motion.button
        ref={ref}
        whileTap={{ scale: 0.8 }}
        animate={done ? { scale: [1, 1.3, 1] } : { scale: 1 }}
        disabled={!draft.trim()}
        aria-label={done ? 'Mark not done' : 'Mark done'}
        onClick={async () => {
          await setPriority(date, i, { text: draft, done: !done });
          if (!done) burst(ref.current!);
        }}
        className={`grid h-7 w-7 place-items-center rounded-full border-2 border-ink/60 text-sm disabled:opacity-30 ${done ? 'bg-butter-deep' : 'bg-white'}`}
      >
        {done ? '★' : ''}
      </motion.button>
    </li>
  );
}

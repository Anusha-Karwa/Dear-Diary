import { AnimatePresence, motion } from 'framer-motion';
import { eachDayOfInterval, endOfMonth, format, startOfMonth } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '@/lib/db';
import { todayKey, toKey } from '@/lib/dates';
import { streak } from '@/lib/habits';
import { PASTEL_BG, PASTEL_DEEP, PASTEL_HEX } from '@/lib/random';
import { habits as habitStore } from '@/lib/store';
import { PASTELS, type Habit, type Pastel } from '@/lib/types';
import { EmptyState } from '../EmptyState';
import { TapedCard } from '../TapedCard';

const EMOJI_IDEAS = ['💧', '📚', '🧘', '🏃‍♀️', '🌙', '🥗', '✍️', '🎸', '💊', '🌿', '📵', '🛏️'];

/** Habits as rows × days of this month as columns. Tap a circle to tick it. */
export function HabitTracker({ index = 0, className = '' }: { index?: number; className?: string }) {
  const now = new Date();
  const today = todayKey();
  const days = useMemo(() => eachDayOfInterval({ start: startOfMonth(now), end: endOfMonth(now) }), [format(now, 'yyyy-MM')]); // recompute only when the month changes
  const list = useLiveQuery(() => db.habits.orderBy('order').filter((h) => !h.archived).toArray(), []);
  const logs = useLiveQuery(() => db.habitLogs.toArray(), []);
  const [mode, setMode] = useState<'grid' | 'overview'>('grid');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // on narrow screens, scroll the grid so today's column is in view
  useEffect(() => {
    const el = scroller.current;
    const cell = el?.querySelector<HTMLElement>('[data-today]');
    if (el && cell) el.scrollLeft = Math.max(0, cell.offsetLeft - el.clientWidth / 2);
  }, [mode, list?.length]);

  // habitId → set of ticked dates
  const ticks = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const l of logs ?? []) (m.get(l.habitId) ?? m.set(l.habitId, new Set()).get(l.habitId)!).add(l.date);
    return m;
  }, [logs]);

  return (
    <TapedCard dense seed="w-habits" index={index} className={`flex min-h-0 flex-col ${className}`} maxTilt={0.4} wiggle={false}
      title={<span className="flex flex-wrap items-center justify-between gap-2">
        <span>Habits · {format(now, 'MMMM')} <span className="text-xl">🌱</span></span>
        <span className="flex items-center gap-1 font-round text-sm">
          {!adding && !editing && <button className="mr-1 rounded-full bg-lavender px-3 py-1 font-semibold text-ink" onClick={() => setAdding(true)}>+ habit</button>}
          {(['grid', 'overview'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1 ${mode === m ? 'bg-mint shadow-note' : 'text-ink-soft'}`}>
              {m === 'grid' ? 'Grid' : 'Mini months'}
            </button>
          ))}
        </span>
      </span>}
    >
      {!list?.length ? (
        <EmptyState emoji="🌱" title="No habits yet">Add one below, small ones count!</EmptyState>
      ) : mode === 'grid' ? (
        <div ref={scroller} className="-mx-1 overflow-x-auto pb-2">
          <table className="border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-[#FFFEFB]" />
                {days.map((d) => (
                  <th key={d.getDate()} data-today={toKey(d) === today || undefined} className={`px-[3px] pb-1 font-gaegu text-xs font-normal ${toKey(d) === today ? 'text-blush-deep font-bold' : 'text-ink-soft'}`}>
                    {d.getDate()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((h) => {
                const set = ticks.get(h.id) ?? new Set();
                const s = streak(set, today);
                return (
                  <tr key={h.id}>
                    <th scope="row" className="sticky left-0 z-10 bg-[#FFFEFB] pr-2 text-left font-normal">
                      <button onClick={() => setEditing(h)} className="flex w-32 items-center gap-1.5 py-0.5 text-left sm:w-44" title="Edit habit">
                        <span className="text-lg">{h.emoji}</span>
                        <span className="truncate font-sticky text-base">{h.name}</span>
                        {s > 0 && <span className="ml-auto shrink-0 font-round text-xs">🔥{s}</span>}
                      </button>
                    </th>
                    {days.map((d) => {
                      const k = toKey(d);
                      return (
                        <td key={k} className={`px-[2px] py-[3px] ${k === today ? 'bg-blush/30' : ''}`}>
                          <HabitDot habit={h} date={k} on={set.has(k)} future={k > today} />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-4 overflow-y-auto sm:grid-cols-3 lg:grid-cols-6">
          {list.map((h) => <MiniMonth key={h.id} habit={h} days={days} ticked={ticks.get(h.id) ?? new Set()} today={today} />)}
        </div>
      )}

      <AnimatePresence mode="wait">
        {adding || editing ? (
          <HabitForm key={editing?.id ?? 'new'} habit={editing ?? undefined} onDone={() => { setAdding(false); setEditing(null); }} />
        ) : null}
      </AnimatePresence>
    </TapedCard>
  );
}

/** One tappable circle with a little pop */
function HabitDot({ habit, date, on, future }: { habit: Habit; date: string; on: boolean; future: boolean }) {
  return (
    <motion.button
      disabled={future}
      onClick={() => habitStore.toggle(habit.id, date)}
      whileTap={{ scale: 0.7 }}
      animate={on ? { scale: [0.6, 1.25, 1] } : { scale: 1 }}
      transition={{ duration: 0.3 }}
      aria-label={`${habit.name} on ${date}: ${on ? 'done' : 'not done'}`}
      aria-pressed={on}
      className="block h-[19px] w-[19px] rounded-full border-2 disabled:opacity-30"
      style={{ borderColor: PASTEL_DEEP[habit.color], background: on ? PASTEL_DEEP[habit.color] : 'white' }}
    />
  );
}

function MiniMonth({ habit, days, ticked, today }: { habit: Habit; days: Date[]; ticked: Set<string>; today: string }) {
  const pad = (days[0].getDay() + 6) % 7; // Monday-first offset
  const elapsed = days.filter((d) => toKey(d) <= today);
  const done = elapsed.filter((d) => ticked.has(toKey(d))).length;
  const pct = elapsed.length ? Math.round((done / elapsed.length) * 100) : 0;
  return (
    <div className={`rounded-2xl p-3 ${PASTEL_BG[habit.color]}`}>
      <p className="mb-1 truncate font-sticky text-base">{habit.emoji} {habit.name}</p>
      <div className="grid grid-cols-7 gap-[3px]">
        {Array.from({ length: pad }, (_, i) => <span key={'p' + i} />)}
        {days.map((d) => {
          const k = toKey(d);
          return <span key={k} className="aspect-square rounded-full border" style={{ borderColor: PASTEL_DEEP[habit.color], background: ticked.has(k) ? PASTEL_DEEP[habit.color] : 'rgba(255,255,255,.7)', opacity: k > today ? 0.35 : 1 }} />;
        })}
      </div>
      <p className="mt-1 font-round text-xs text-ink-soft">{done} days · {pct}% · 🔥{streak(ticked, today)}</p>
    </div>
  );
}

function HabitForm({ habit, onDone }: { habit?: Habit; onDone: () => void }) {
  const [name, setName] = useState(habit?.name ?? '');
  const [emoji, setEmoji] = useState(habit?.emoji ?? '🌿');
  const [color, setColor] = useState<Pastel>(habit?.color ?? 'mint');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (habit) await habitStore.update(habit.id, { name: name.trim(), emoji, color });
    else await habitStore.add({ name: name.trim(), emoji, color });
    onDone();
  };

  return (
    <motion.form initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={save}
      className="dot-grid mt-3 space-y-2 rounded-2xl border-2 border-dashed border-mint-deep p-3">
      <div className="flex gap-2">
        <input className="input !w-14 text-center text-xl" value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Emoji" maxLength={4} />
        <input autoFocus className="input font-sticky text-lg" placeholder="Habit name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-1">
        {EMOJI_IDEAS.map((e) => (
          <button type="button" key={e} onClick={() => setEmoji(e)} className={`rounded-lg px-1.5 text-lg ${emoji === e ? 'bg-butter' : ''}`}>{e}</button>
        ))}
      </div>
      <div className="flex items-center gap-2" role="radiogroup" aria-label="Colour">
        {PASTELS.map((p) => (
          <button type="button" key={p} role="radio" aria-checked={color === p} aria-label={p} onClick={() => setColor(p)}
            className={`h-7 w-7 rounded-full border-2 ${color === p ? 'scale-110 border-ink' : 'border-transparent'}`} style={{ background: PASTEL_HEX[p] }} />
        ))}
      </div>
      <div className="flex justify-between gap-2">
        {habit ? (
          <button type="button" className="btn-ghost text-sm text-ink-soft" onClick={async () => {
            if (confirm(`Delete "${habit.name}" and all its ticks?`)) { await habitStore.remove(habit.id); onDone(); }
          }}>🗑 delete</button>
        ) : <span />}
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
          <button className="btn-primary" disabled={!name.trim()}>{habit ? 'Save' : 'Add'} ✿</button>
        </div>
      </div>
    </motion.form>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { DoodleScatter } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';
import { StickyNote } from '@/components/StickyNote';
import { TapedCard } from '@/components/TapedCard';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { daysAwayLabel, milestone, OCCASION, upcoming, type Upcoming } from '@/lib/people';
import { PASTEL_BG } from '@/lib/random';
import { people as store } from '@/lib/store';
import type { OccasionType, Person } from '@/lib/types';
import { PersonForm } from './PersonForm';

type Filter = 'all' | OccasionType;
const PLURAL: Record<OccasionType, string> = { birthday: 'Birthdays', anniversary: 'Anniversaries', other: 'Other' };

/** /people: upcoming birthdays & anniversaries, soonest first */
export function PeoplePage() {
  const all = useLiveQuery(() => db.people.toArray(), []);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Person | 'new' | null>(null);
  const list = upcoming(all ?? []).filter((u) => (filter === 'all' || u.person.type === filter) && u.person.name.toLowerCase().includes(q.toLowerCase()));
  const today = list.filter((u) => u.daysAway === 0);

  return (
    <PageTransition>
      <div className="relative">
        <DoodleScatter seed="people" count={7} />
        <PageHeader title="People" subtitle="birthdays & anniversaries 🎂"
          right={<motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={() => setEditing('new')}>+ add someone</motion.button>} />

        {today.length > 0 && <TodayBanner items={today} />}

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap rounded-full bg-paper-shade p-1 font-round text-sm" role="tablist" aria-label="Filter">
            {(['all', 'birthday', 'anniversary', 'other'] as Filter[]).map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`relative rounded-full px-3 py-1.5 ${filter === f ? 'text-ink' : 'text-ink-soft'}`}>
                {filter === f && <motion.span layoutId="people-filter" className="absolute inset-0 rounded-full bg-butter shadow-note" />}
                <span className="relative">{f === 'all' ? 'All' : `${OCCASION[f].emoji} ${PLURAL[f]}`}</span>
              </button>
            ))}
          </div>
          <input className="input max-w-[220px]" placeholder="🔍 find someone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
        </div>

        {!list.length ? (
          <EmptyState emoji="🎂" title={all?.length ? 'No one matches' : 'No one here yet'}>
            {all?.length ? 'Try another filter.' : 'Add the birthdays you never want to miss ✿'}
          </EmptyState>
        ) : (
          <>
            <h2 className="mb-4 text-3xl">upcoming ✿</h2>
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence>{list.map((u, i) => <PersonCard key={u.person.id} u={u} index={i} onEdit={() => setEditing(u.person)} />)}</AnimatePresence>
            </div>
          </>
        )}
      </div>
      <PersonForm open={editing !== null} person={editing === 'new' ? undefined : editing ?? undefined} onClose={() => setEditing(null)} />
    </PageTransition>
  );
}

function TodayBanner({ items }: { items: Upcoming[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setTimeout(() => burst(ref.current ?? undefined, 'big'), 400); return () => clearTimeout(t); }, []);
  return (
    <div ref={ref} className="mb-8">
      <StickyNote seed="today-banner" color="butter" className="mx-auto max-w-xl text-center">
        <p className="font-hand text-3xl leading-tight">
          {items.map((u) => `${OCCASION[u.person.type].emoji} ${u.person.name}`).join(' & ')}: it's today!!
        </p>
        <p className="text-ink-soft">{items.map((u) => milestone(u)).filter(Boolean).join(' · ') || 'send some love today 💌'}</p>
      </StickyNote>
    </div>
  );
}

function PersonCard({ u, index, onEdit }: { u: Upcoming; index: number; onEdit: () => void }) {
  const { person } = u;
  const o = OCCASION[person.type];
  const [gift, setGift] = useState('');
  const addGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gift.trim()) return;
    await store.update(person.id, { giftIdeas: [...person.giftIdeas, gift.trim()] });
    setGift('');
  };
  const soon = u.daysAway <= 7;

  return (
    <motion.div layout exit={{ opacity: 0, scale: 0.9 }}>
      <TapedCard seed={person.id} index={Math.min(index, 6)} className={`h-full ${u.daysAway === 0 ? 'bg-butter/50' : ''}`}>
        <div className="flex items-start gap-3">
          <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-blob text-3xl shadow-note ${PASTEL_BG[o.color]}`}>{o.emoji}</div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-hand text-3xl leading-tight">{person.name}</h3>
            <p className="font-round text-sm">
              {format(u.date, 'EEE d MMMM')}
              {milestone(u) && <span className="text-ink-soft"> · {milestone(u)}</span>}
            </p>
            <span className={`chip mt-1 !py-0.5 text-xs ${soon ? 'bg-blush' : 'bg-paper-shade'}`}>{daysAwayLabel(u.daysAway)}</span>
          </div>
          <button onClick={onEdit} className="grid h-8 w-8 place-items-center rounded-full text-ink-soft hover:bg-ink/5" aria-label={`Edit ${person.name}`}>✎</button>
        </div>
        {person.notes && <p className="mt-3 font-sticky text-lg leading-snug">{person.notes}</p>}
        <div className="mt-3">
          <p className="font-gaegu text-ink-soft">gift ideas 🎁</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {person.giftIdeas.map((g, i) => (
              <li key={g + i} className="chip bg-mint/70 text-sm">
                {g}
                <button aria-label={`Remove gift idea ${g}`} className="ml-0.5 text-ink-soft"
                  onClick={() => store.update(person.id, { giftIdeas: person.giftIdeas.filter((_, j) => j !== i) })}>×</button>
              </li>
            ))}
          </ul>
          <form onSubmit={addGift} className="mt-2 flex gap-1.5">
            <input className="input !py-1 text-sm" placeholder="+ gift idea" value={gift} onChange={(e) => setGift(e.target.value)} aria-label={`New gift idea for ${person.name}`} />
            {gift && <button className="btn-soft !px-3 !py-1 text-sm">add</button>}
          </form>
        </div>
        <p className="mt-3 flex flex-wrap gap-2 font-gaegu text-sm text-ink-soft">
          <span>🔔 {person.headsUpDays === 0 ? 'on the day' : `${person.headsUpDays} day${person.headsUpDays === 1 ? '' : 's'} before + on the day`}</span>
          {person.syncToGoogle && <span>📅 {person.googleEventId ? 'in Google Calendar' : 'syncs to Google'}</span>}
        </p>
      </TapedCard>
    </motion.div>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { DoodleScatter } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';
import { StickyNote } from '@/components/StickyNote';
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
    <PageTransition fit>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <DoodleScatter seed="people" count={7} />
        <PageHeader title="People" subtitle="birthdays & anniversaries 🎂"
          right={<motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={() => setEditing('new')}>+ add someone</motion.button>} />

        <div className="mb-1 flex shrink-0 flex-wrap items-center gap-3 pb-2">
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

        <PageBody className="-mx-2 px-2 pb-4 pt-4">
        {today.length > 0 && <TodayBanner items={today} />}
        {!list.length ? (
          <EmptyState emoji="🎂" title={all?.length ? 'No one matches' : 'No one here yet'}>
            {all?.length ? 'Try another filter.' : 'Add the birthdays you never want to miss ✿'}
          </EmptyState>
        ) : (
          <PeopleTable list={list} onEdit={(p) => setEditing(p)} />
        )}
        </PageBody>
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

/** Everyone in one easy-to-read table, soonest first */
function PeopleTable({ list, onEdit }: { list: Upcoming[]; onEdit: (p: Person) => void }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#F1E4EA] bg-white shadow-paper">
      <table className="w-full min-w-[820px] border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-[#FFF3F6] font-round text-xs font-semibold uppercase tracking-wide text-[#B5476A]">
          <tr>
            <th className="py-3 pl-4 pr-2">Name</th>
            <th className="px-2 py-3">Occasion</th>
            <th className="px-2 py-3">Date</th>
            <th className="px-2 py-3">Turning / years</th>
            <th className="px-2 py-3">When</th>
            <th className="px-2 py-3">Gift ideas 🎁</th>
            <th className="px-2 py-3">Reminder</th>
            <th className="py-3 pl-2 pr-4 text-right"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {list.map((u, i) => <PersonRow key={u.person.id} u={u} zebra={i % 2 === 1} onEdit={() => onEdit(u.person)} />)}
          </AnimatePresence>
        </tbody>
      </table>
    </div>
  );
}

function PersonRow({ u, zebra, onEdit }: { u: Upcoming; zebra: boolean; onEdit: () => void }) {
  const { person } = u;
  const o = OCCASION[person.type];
  const [gift, setGift] = useState('');
  const addGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gift.trim()) return;
    await store.update(person.id, { giftIdeas: [...person.giftIdeas, gift.trim()] });
    setGift('');
  };
  const today = u.daysAway === 0;
  const soon = u.daysAway <= 7;
  return (
    <motion.tr layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className={`border-t border-[#F6EAF0] align-middle font-round text-sm ${today ? 'bg-[#FFF6D6]' : zebra ? 'bg-[#FCFAFE]' : ''}`}>
      <td className="py-2.5 pl-4 pr-2">
        <div className="flex items-center gap-2.5">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg ${PASTEL_BG[o.color]}`}>{o.emoji}</span>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-[#3D2C3C]">{person.name}</p>
            {person.notes && <p className="max-w-[180px] truncate text-xs text-ink-soft" title={person.notes}>{person.notes}</p>}
          </div>
        </div>
      </td>
      <td className="px-2 py-2.5 text-ink-soft">{o.label}</td>
      <td className="whitespace-nowrap px-2 py-2.5 font-semibold text-[#3D2C3C]">{format(u.date, 'd MMMM')}<span className="block text-xs font-normal text-ink-soft">{format(u.date, 'EEEE')}</span></td>
      <td className="px-2 py-2.5">{milestone(u) ?? <span className="text-ink-faint">-</span>}</td>
      <td className="whitespace-nowrap px-2 py-2.5">
        <span className={`chip !py-0.5 text-xs font-semibold ${today ? 'bg-[#F0567A] text-white' : soon ? 'bg-[#FFC6D1]' : 'bg-paper-shade'}`}>{daysAwayLabel(u.daysAway)}</span>
      </td>
      <td className="px-2 py-2.5">
        <div className="flex max-w-[260px] flex-wrap items-center gap-1">
          {person.giftIdeas.map((g, i) => (
            <span key={g + i} className="chip !px-2 !py-0.5 bg-mint/80 text-xs">
              {g}
              <button aria-label={`Remove gift idea ${g}`} className="ml-0.5 text-ink-soft"
                onClick={() => store.update(person.id, { giftIdeas: person.giftIdeas.filter((_, j) => j !== i) })}>×</button>
            </span>
          ))}
          <form onSubmit={addGift} className="flex">
            <input className="w-24 rounded-full border border-dashed border-ink/20 bg-white px-2 py-0.5 text-xs outline-none focus:border-lavender-deep"
              placeholder="+ idea" value={gift} onChange={(e) => setGift(e.target.value)} aria-label={`New gift idea for ${person.name}`} />
          </form>
        </div>
      </td>
      <td className="whitespace-nowrap px-2 py-2.5 text-xs text-ink-soft">
        🔔 {person.headsUpDays === 0 ? 'on the day' : `${person.headsUpDays}d before + day`}
        {person.syncToGoogle && <span className="block">📅 Google</span>}
      </td>
      <td className="py-2.5 pl-2 pr-4 text-right">
        <button onClick={onEdit} className="rounded-full px-2 py-1 text-ink-soft hover:bg-ink/5" aria-label={`Edit ${person.name}`}>✎</button>
      </td>
    </motion.tr>
  );
}

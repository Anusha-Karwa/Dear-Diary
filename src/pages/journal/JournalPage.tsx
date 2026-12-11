import { motion } from 'framer-motion';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BottomSheet } from '@/components/BottomSheet';
import { DoodleScatter } from '@/components/Doodles';
import { OnThisDay } from '@/components/home/OnThisDay';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';
import { Gratitude } from './Gratitude';
import { JournalList } from './JournalList';

const TABS = [
  { id: 'daily', label: '📔 Daily' },
  { id: 'gratitude', label: '🫙 Gratitude' },
] as const;

/** /journal: Daily Journal and Gratitude tabs (?tab=gratitude). Fills one screen; lists move inside. */
export function JournalPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'gratitude' ? 'gratitude' : 'daily';
  const [memories, setMemories] = useState(false);

  return (
    <PageTransition fit>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <DoodleScatter seed="journal" count={5} />
        <PageHeader title="Journal" subtitle="daily pages & gratitude ✎" />
        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full bg-paper-shade p-1 font-round text-sm sm:text-base" role="tablist" aria-label="Journal">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id}
              onClick={() => setParams(t.id === 'daily' ? {} : { tab: t.id }, { replace: true })}
              className={`relative rounded-full px-4 py-1.5 ${tab === t.id ? 'text-ink' : 'text-ink-soft'}`}>
              {tab === t.id && <motion.span layoutId="journal-tab" className="absolute inset-0 rounded-full bg-lavender shadow-note" />}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        <button className="btn-soft !px-3 !py-1.5 text-sm" onClick={() => setMemories(true)}>✨ On this day</button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{tab === 'daily' ? <JournalList /> : <Gratitude />}</div>
      </div>
      <BottomSheet open={memories} onClose={() => setMemories(false)} title="On this day ✨">
        <OnThisDay index={0} />
      </BottomSheet>
    </PageTransition>
  );
}

import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { DoodleScatter } from '@/components/Doodles';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';
import { Gratitude } from './Gratitude';
import { JournalList } from './JournalList';

const TABS = [
  { id: 'daily', label: '📔 Daily Journal' },
  { id: 'gratitude', label: '🫙 Gratitude' },
] as const;

/** /journal: the Daily Journal and Gratitude tabs (?tab=gratitude) */
export function JournalPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'gratitude' ? 'gratitude' : 'daily';

  return (
    <PageTransition>
      <div className="relative">
        <DoodleScatter seed="journal" count={6} />
        <PageHeader title="Journal" subtitle="daily pages & gratitude ✎" />
        <div className="mb-6 inline-flex rounded-full bg-paper-shade p-1 font-round" role="tablist" aria-label="Journal">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id}
              onClick={() => setParams(t.id === 'daily' ? {} : { tab: t.id }, { replace: true })}
              className={`relative rounded-full px-4 py-1.5 ${tab === t.id ? 'text-ink' : 'text-ink-soft'}`}>
              {tab === t.id && <motion.span layoutId="journal-tab" className="absolute inset-0 rounded-full bg-lavender shadow-note" />}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        {tab === 'daily' ? <JournalList /> : <Gratitude />}
      </div>
    </PageTransition>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '@/lib/db';
import { todayKey } from '@/lib/dates';
import { brainDump } from '@/lib/store';
import type { BrainDumpNote } from '@/lib/types';
import { EmptyState } from '../EmptyState';
import { StickyNote } from '../StickyNote';
import { TapedCard } from '../TapedCard';
import { useToast } from '../Toast';

/** Messy, undated sticky notes. Each can become a to-do, journal note or bucket-list idea. */
export function BrainDump({ index = 0, className = '' }: { index?: number; className?: string }) {
  const notes = useLiveQuery(() => db.brainDump.orderBy('createdAt').reverse().toArray(), []);
  const [text, setText] = useState('');

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await brainDump.add(text);
    setText('');
  };

  return (
    <TapedCard dense seed="w-brain" index={index} maxTilt={0.7} className={`flex min-h-0 flex-col dot-grid ${className}`} title={<>Brain dump <span className="text-xl">🧠</span></>}>
      <form onSubmit={add} className="flex gap-2">
        <input className="input font-sticky text-lg" placeholder="random thought…" value={text} onChange={(e) => setText(e.target.value)} aria-label="New thought" />
        <button className="btn-primary !px-3" disabled={!text.trim()} aria-label="Add thought">+</button>
      </form>
      <p className="mt-1 font-gaegu text-sm text-ink-soft lg:hidden">or say “brain dump …” to the mic 🎙️</p>
      {!notes?.length ? (
        <EmptyState emoji="💭" title="Head's all clear">Jot anything here, sort it out later.</EmptyState>
      ) : (
        <div className="mt-4 grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-x-3 gap-y-5 overflow-y-auto px-1 pt-2 sm:grid-cols-3">
          <AnimatePresence>{notes.map((n) => <DumpNote key={n.id} note={n} />)}</AnimatePresence>
        </div>
      )}
    </TapedCard>
  );
}

function DumpNote({ note }: { note: BrainDumpNote }) {
  const [menu, setMenu] = useState<null | 'actions' | 'date'>(null);
  const [date, setDate] = useState(todayKey());
  const toast = useToast();

  const act = async (fn: () => Promise<unknown>, msg: string) => { await fn(); toast(msg); };

  return (
    <motion.div layout exit={{ scale: 0.6, opacity: 0, rotate: 12 }}>
      <StickyNote seed={note.id} color={note.color} size="sm" className="min-h-[86px]">
        <button className="block w-full text-left" onClick={() => setMenu(menu ? null : 'actions')} aria-expanded={!!menu}>
          {note.text}
        </button>
        <AnimatePresence>
          {menu === 'actions' && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 flex flex-wrap gap-1 font-round text-[11px]">
              <button className="rounded-full bg-white/80 px-2 py-0.5" onClick={() => setMenu('date')}>☑️ to-do</button>
              <button className="rounded-full bg-white/80 px-2 py-0.5" onClick={() => act(() => brainDump.toJournal(note.id), 'Added to today’s journal 📔')}>📔 journal</button>
              <button className="rounded-full bg-white/80 px-2 py-0.5" onClick={() => act(() => brainDump.toBucket(note.id), 'Added to your bucket list 🌈')}>🌈 bucket</button>
              <button className="rounded-full bg-white/80 px-2 py-0.5" onClick={() => brainDump.remove(note.id)} aria-label="Delete note">🗑</button>
            </motion.div>
          )}
          {menu === 'date' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 flex flex-wrap items-center gap-1">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg bg-white/80 px-1 font-ui text-xs" aria-label="To-do date" />
              <button className="rounded-full bg-white/80 px-2 py-0.5 font-round text-[11px]" onClick={() => act(() => brainDump.toTodo(note.id, date), 'Turned into a to-do ☑️')}>save</button>
            </motion.div>
          )}
        </AnimatePresence>
      </StickyNote>
    </motion.div>
  );
}

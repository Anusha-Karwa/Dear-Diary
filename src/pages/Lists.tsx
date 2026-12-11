import { AnimatePresence, motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { DoodleScatter } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';
import { WashiTape } from '@/components/WashiTape';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { PASTEL_DEEP, PASTEL_HEX } from '@/lib/random';
import { todoLists } from '@/lib/store';
import { PASTELS, type TodoList } from '@/lib/types';

const EMOJI = ['📋', '🛒', '✈️', '📚', '🎁', '🏠', '💪', '🎀', '🍰', '💼', '🧳', '🌱', '🎒', '💌'];

/** /lists: lots of small to-do lists (shopping, packing, reading…), each on its own little card */
export function ListsPage() {
  const lists = useLiveQuery(() => db.todoLists.orderBy('order').toArray(), []);
  const [fresh, setFresh] = useState<string | null>(null);

  const add = async () => {
    const l = await todoLists.add();
    setFresh(l.id);
  };

  return (
    <PageTransition fit>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <DoodleScatter seed="lists" count={5} />
        <PageHeader title="Lists" subtitle="little to-do lists for everything 📋"
          right={<motion.button whileTap={{ scale: 0.95 }} className="btn-primary" onClick={add}>+ new list</motion.button>} />

        <PageBody className="-mx-3 px-3 pb-4 pt-4">
          {lists && !lists.length ? (
            <EmptyState emoji="📋" title="No lists yet">
              Make one for groceries, packing, books to read… anything ✿
              <div className="mt-3"><button className="btn-primary" onClick={add}>+ make my first list</button></div>
            </EmptyState>
          ) : (
            <div className="grid grid-cols-1 items-start gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              <AnimatePresence initial={false}>
                {(lists ?? []).map((l) => <ListCard key={l.id} list={l} autoFocus={fresh === l.id} />)}
              </AnimatePresence>
              <button onClick={add}
                className="grid min-h-[140px] place-items-center rounded-3xl border-2 border-dashed border-paper-line font-hand text-2xl text-ink-soft hover:bg-paper-shade">
                + new list
              </button>
            </div>
          )}
        </PageBody>
      </div>
    </PageTransition>
  );
}

function ListCard({ list, autoFocus }: { list: TodoList; autoFocus: boolean }) {
  const [title, setTitle] = useState(list.title);
  const [draft, setDraft] = useState('');
  const [menu, setMenu] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);
  useEffect(() => setTitle(list.title), [list.title]);
  useEffect(() => { if (autoFocus) titleRef.current?.select(); }, [autoFocus]);

  const done = list.items.filter((i) => i.done).length;
  const total = list.items.length;
  // unfinished first, ticked ones sink to the bottom
  const items = [...list.items].sort((a, b) => Number(a.done) - Number(b.done));

  const saveTitle = () => { const t = title.trim() || 'Untitled'; setTitle(t); if (t !== list.title) todoLists.update(list.id, { title: t }); };
  const addItem = () => { if (!draft.trim()) return; todoLists.addItem(list.id, draft); setDraft(''); };
  const toggle = (itemId: string, wasDone: boolean, el: HTMLElement) => {
    todoLists.toggleItem(list.id, itemId);
    // a little burst when the last thing on the list gets ticked
    if (!wasDone && done + 1 === total) burst(el);
  };

  return (
    <motion.div layout="position" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
      className="paper-card relative flex flex-col p-4 pt-5"
      style={{ background: `linear-gradient(${PASTEL_HEX[list.color]}66, #fff 70px)` }}>
      <WashiTape seed={list.id} color={list.color} width={80} className="-top-3 left-1/2 -translate-x-1/2" />

      {/* title row */}
      <div className="flex items-center gap-2">
        <button className="text-2xl leading-none" aria-label="Change emoji" title="Change emoji"
          onClick={() => todoLists.update(list.id, { emoji: EMOJI[(EMOJI.indexOf(list.emoji) + 1) % EMOJI.length] })}>{list.emoji}</button>
        <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
          onKeyDown={(e) => { if (e.key === 'Enter') { saveTitle(); addRef.current?.focus(); } }}
          className="min-w-0 flex-1 bg-transparent font-hand text-[1.7rem] leading-none outline-none" aria-label="List name" />
        <button onClick={() => setMenu((m) => !m)} className="grid h-8 w-8 place-items-center rounded-full text-ink-soft hover:bg-ink/5" aria-label={`Options for ${list.title}`} aria-expanded={menu}>⋯</button>
      </div>

      <AnimatePresence>
        {menu && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-paper-shade px-3 py-2 text-sm">
              <span className="flex gap-1.5">
                {PASTELS.map((c) => (
                  <button key={c} onClick={() => todoLists.update(list.id, { color: c })} aria-label={`${c} colour`}
                    className={`h-5 w-5 rounded-full border-2 ${list.color === c ? 'border-ink/60' : 'border-white'}`} style={{ background: PASTEL_DEEP[c] }} />
                ))}
              </span>
              <button className="btn-ghost ml-auto !py-1 text-sm text-ink-soft"
                onClick={() => confirm(`Delete “${list.title}”?`) && todoLists.remove(list.id)}>🗑 delete list</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* progress */}
      {total > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <motion.div className="h-full rounded-full" style={{ background: PASTEL_DEEP[list.color] }}
            initial={false} animate={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}

      {/* items */}
      <ul className="mt-2 max-h-[300px] space-y-0.5 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {items.map((i) => (
            <motion.li key={i.id} layout="position" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="group flex items-center gap-2 py-0.5">
              <button role="checkbox" aria-checked={i.done} aria-label={i.text}
                onClick={(e) => toggle(i.id, i.done, e.currentTarget)}
                className="grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 text-xs"
                style={{ borderColor: PASTEL_DEEP[list.color], background: i.done ? PASTEL_DEEP[list.color] : '#fff' }}>
                {i.done && '✓'}
              </button>
              <ItemText text={i.text} done={i.done} onSave={(t) => (t ? todoLists.renameItem(list.id, i.id, t) : todoLists.removeItem(list.id, i.id))} />
              <button onClick={() => todoLists.removeItem(list.id, i.id)} aria-label={`Remove ${i.text}`}
                className="h-6 w-6 shrink-0 rounded-full text-ink-faint opacity-60 hover:bg-ink/5 hover:text-ink md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100">×</button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {/* add */}
      <div className="mt-1 flex items-center gap-2 border-t border-dashed border-paper-line pt-2">
        <span className="text-ink-faint">＋</span>
        <input ref={addRef} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addItem()} onBlur={addItem}
          placeholder="add a thing…" aria-label={`Add to ${list.title}`}
          className="min-w-0 flex-1 bg-transparent font-sticky text-lg outline-none placeholder:text-ink-faint" />
      </div>

      {total > 0 && (
        <div className="mt-1 flex items-center justify-between text-xs text-ink-soft">
          <span className="font-gaegu text-sm">{done === total ? 'all done! ✨' : `${done} of ${total} done`}</span>
          {done > 0 && <button className="underline decoration-dotted" onClick={() => todoLists.clearDone(list.id)}>clear done</button>}
        </div>
      )}
    </motion.div>
  );
}

/** An item you can click to edit in place; clearing the text removes it */
function ItemText({ text, done, onSave }: { text: string; done: boolean; onSave: (t: string) => void }) {
  const [v, setV] = useState(text);
  useEffect(() => setV(text), [text]);
  return (
    <input value={v} onChange={(e) => setV(e.target.value)}
      onBlur={() => { const t = v.trim(); if (t !== text) onSave(t); }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      aria-label="Edit item"
      className={`min-w-0 flex-1 bg-transparent font-sticky text-lg leading-tight outline-none ${done ? 'text-ink-faint line-through' : ''}`} />
  );
}

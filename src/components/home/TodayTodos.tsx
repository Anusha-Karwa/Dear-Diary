import { AnimatePresence, motion, Reorder, useDragControls } from 'framer-motion';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, todayKey } from '@/lib/dates';
import { todos as todoStore } from '@/lib/store';
import type { Priority, Todo } from '@/lib/types';
import { EmptyState } from '../EmptyState';
import { PRIORITY_COLOR, PriorityPicker } from '../PriorityPicker';
import { TapedCard } from '../TapedCard';
import { useToast } from '../Toast';

const NEXT_PRIORITY: Record<Priority, Priority> = { low: 'medium', medium: 'high', high: 'low' };

/** Today's to-dos + anything overdue. Add, edit, reorder, check off, carry over. */
export function TodayTodos({ index = 0, className = '' }: { index?: number; className?: string }) {
  const today = todayKey();
  const live = useLiveQuery(
    () => db.todos.where('date').belowOrEqual(today).filter((t) => t.date === today || !t.done).sortBy('order'),
    [today],
  );
  const categories = useLiveQuery(async () => [...new Set((await db.todos.toArray()).map((t) => t.category).filter(Boolean))] as string[], []);

  // local copy so drag-reordering feels instant; re-synced whenever the DB changes
  const [list, setList] = useState<Todo[]>([]);
  useEffect(() => { if (live) setList(live); }, [live]);

  const [whoosh, setWhoosh] = useState(false);
  const toast = useToast();

  const carryOver = async () => {
    setWhoosh(true);
    const n = await todoStore.carryOver();
    toast(n ? `${n} task${n === 1 ? '' : 's'} moved to tomorrow 🌙` : 'Nothing to carry over, all done! ✨');
    setTimeout(() => setWhoosh(false), 700);
  };

  const undone = list.filter((t) => !t.done).length;

  return (
    <TapedCard dense seed="w-todos" index={index} maxTilt={0.7} className={`flex min-h-0 flex-col ${className}`} title={<>Today's to-dos <span className="text-xl">📝</span></>}>
      <AddTodo categories={categories ?? []} />
      {list.length === 0 ? (
        <EmptyState emoji="🌈" title="Nothing on your list">Enjoy the free time, or add something above.</EmptyState>
      ) : (
        <Reorder.Group
          layoutScroll
          axis="y"
          values={list}
          onReorder={setList}
          className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto"
        >
          <AnimatePresence initial={false} custom={whoosh}>
            {list.map((t) => (
              <TodoRow key={t.id} todo={t} today={today} whoosh={whoosh} onDragEnd={() => todoStore.reorder(list.map((x) => x.id))} />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      )}
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="font-gaegu text-ink-soft">{undone ? `${undone} to go` : list.length ? 'all done ✨' : ''}</span>
        <motion.button whileTap={{ scale: 0.94, x: 6 }} className="btn-soft" onClick={carryOver} disabled={!undone}>
          Carry over to tomorrow ➜
        </motion.button>
      </div>
    </TapedCard>
  );
}

function TodoRow({ todo, today, whoosh, onDragEnd }: { todo: Todo; today: string; whoosh: boolean; onDragEnd: () => void }) {
  const controls = useDragControls();
  const checkRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(todo.title);
  const overdue = todo.date && todo.date < today;

  const saveTitle = () => {
    setEditing(false);
    if (title.trim() && title !== todo.title) todoStore.update(todo.id, { title: title.trim() });
    else setTitle(todo.title);
  };

  return (
    <Reorder.Item
      value={todo}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      // "whoosh": carried-over tasks fly off to the right
      exit={whoosh ? { x: 420, opacity: 0, rotate: 8, transition: { duration: 0.45, ease: 'easeIn' } } : { opacity: 0, scale: 0.9 }}
      className="flex items-center gap-2 rounded-xl border border-paper-line bg-white/70 px-2 py-2"
    >
      <button
        className="cursor-grab touch-none px-0.5 text-ink-faint active:cursor-grabbing"
        onPointerDown={(e) => controls.start(e)}
        aria-label="Drag to reorder"
      >⠿</button>
      <motion.button
        ref={checkRef}
        whileTap={{ scale: 0.8 }}
        animate={todo.done ? { scale: [1, 1.35, 1] } : {}}
        onClick={async () => { if (await todoStore.toggle(todo.id)) burst(checkRef.current!); }}
        aria-label={todo.done ? 'Mark not done' : 'Mark done'}
        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink/60 text-xs ${todo.done ? 'bg-mint-deep' : 'bg-white'}`}
      >
        {todo.done && '✓'}
      </motion.button>
      <div className="min-w-0 flex-1">
        {editing ? (
          <input autoFocus className="w-full bg-transparent font-sticky text-lg outline-none" value={title}
            onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
            onKeyDown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { setTitle(todo.title); setEditing(false); } }} />
        ) : (
          <button onClick={() => setEditing(true)} className={`block w-full truncate text-left font-sticky text-lg leading-tight ${todo.done ? 'text-ink-soft line-through' : ''}`}>
            {todo.title}
          </button>
        )}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {overdue && <span className="rounded-full bg-blush px-2 font-round">from {format(fromKey(todo.date!), 'EEE d MMM')}</span>}
          {todo.category && <span className="rounded-full bg-lavender px-2 font-round">{todo.category}</span>}
        </div>
      </div>
      <input
        type="date" aria-label="Due date" value={todo.date ?? ''}
        onChange={(e) => e.target.value && todoStore.move(todo.id, e.target.value)}
        className="w-7 shrink-0 cursor-pointer bg-transparent text-transparent [color-scheme:light] sm:w-auto sm:text-xs sm:text-ink-soft"
        title="Change due date"
      />
      <button
        aria-label={`Priority: ${todo.priority}. Tap to change`} title={`${todo.priority} priority`}
        onClick={() => todoStore.update(todo.id, { priority: NEXT_PRIORITY[todo.priority] })}
        className={`h-4 w-4 shrink-0 rounded-full ${PRIORITY_COLOR[todo.priority]}`}
      />
      <button onClick={() => todoStore.remove(todo.id)} aria-label={`Delete ${todo.title}`} className="shrink-0 px-1 text-ink-soft hover:text-ink">×</button>
    </Reorder.Item>
  );
}

function AddTodo({ categories }: { categories: string[] }) {
  const [title, setTitle] = useState('');
  const [more, setMore] = useState(false);
  const [date, setDate] = useState(todayKey());
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState('');

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await todoStore.add({ title, date, priority, category });
    setTitle(''); setCategory('');
  };

  return (
    <form onSubmit={add} className="space-y-2">
      <div className="flex gap-2">
        <input className="input font-sticky text-lg" placeholder="+ add a to-do…" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="New to-do" />
        <button type="button" onClick={() => setMore((m) => !m)} className="btn-ghost !px-2.5" aria-expanded={more} aria-label="More options">⋯</button>
        <button className="btn-primary !px-3" disabled={!title.trim()} aria-label="Add to-do">+</button>
      </div>
      <AnimatePresence>
        {more && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex flex-wrap items-center gap-2 overflow-hidden">
            <input type="date" className="input !w-auto !py-1 text-sm" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Due date" />
            <PriorityPicker value={priority} onChange={setPriority} />
            <input className="input !w-36 !py-1 text-sm" placeholder="category" list="todo-cats" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" />
            <datalist id="todo-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

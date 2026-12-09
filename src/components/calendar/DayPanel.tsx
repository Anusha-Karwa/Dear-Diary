import { AnimatePresence, motion } from 'framer-motion';
import { addDays } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDayMap } from '@/hooks/useDayMap';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import { KIND_LABEL, type DayItem } from '@/lib/calendar';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, prettyLong, toKey } from '@/lib/dates';
import { requestPermission } from '@/lib/notify';
import { pastelFor, PASTEL_BG } from '@/lib/random';
import { calendar, setDayStickers, todos } from '@/lib/store';
import { useStickerPage } from '@/hooks/useStickerPage';
import type { PlacedSticker } from '@/lib/types';
import { StickerCanvas } from '../stickers/StickerCanvas';
import { StickerDrawer } from '../stickers/StickerDrawer';
import type { CalendarItem, CalendarKind, DateKey, Priority } from '@/lib/types';
import { BottomSheet } from '../BottomSheet';
import { EmptyState } from '../EmptyState';
import { useToast } from '../Toast';
import { WashiTape } from '../WashiTape';
import { PriorityPicker } from '../PriorityPicker';

type AddKind = CalendarKind | 'todo';
const QUICK: { kind: AddKind; label: string; emoji: string }[] = [
  { kind: 'event', label: 'Event', emoji: '🗓️' },
  { kind: 'todo', label: 'To-do', emoji: '☑️' },
  { kind: 'note', label: 'Note', emoji: '📝' },
  { kind: 'reminder', label: 'Reminder', emoji: '⏰' },
];

/** Everything on one day + quick-add buttons. Opens from a calendar tap. */
export function DayPanel({ date, onClose, onChangeDate }: { date: DateKey | null; onClose: () => void; onChangeDate: (d: DateKey) => void }) {
  const key = date ?? '1970-01-01';
  const items = useDayMap(key, key).get(key) ?? [];
  const [form, setForm] = useState<{ kind: AddKind; editId?: string } | null>(null);

  // close the form when the day changes
  useEffect(() => setForm(null), [date]);

  const shift = (n: number) => date && onChangeDate(toKey(addDays(fromKey(date), n)));

  return (
    <BottomSheet
      open={!!date}
      onClose={onClose}
      title={
        date && (
          <span className="flex items-center gap-2 pr-8">
            <button className="btn-ghost h-8 w-8 !p-0 text-xl" onClick={() => shift(-1)} aria-label="Previous day">‹</button>
            <span className="flex-1 text-[1.7rem] leading-tight sm:text-3xl">{prettyLong(fromKey(date))}</span>
            <button className="btn-ghost h-8 w-8 !p-0 text-xl" onClick={() => shift(1)} aria-label="Next day">›</button>
          </span>
        )
      }
    >
      {date && (
        <>
          <div className="mb-4 grid grid-cols-4 gap-2">
            {QUICK.map((q) => (
              <motion.button
                key={q.kind}
                whileTap={{ scale: 0.92 }}
                whileHover={{ rotate: [-2, 2, 0] }}
                onClick={() => setForm({ kind: q.kind })}
                className={`flex flex-col items-center rounded-2xl py-2 font-round text-xs shadow-note ${PASTEL_BG[pastelFor(q.kind)]} ${form?.kind === q.kind && !form.editId ? 'ring-2 ring-ink/50' : ''}`}
              >
                <span className="text-xl">{q.emoji}</span>+ {q.label}
              </motion.button>
            ))}
          </div>

          <AnimatePresence>
            {form && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <ItemForm date={date} kind={form.kind} editId={form.editId} onDone={() => setForm(null)} />
              </motion.div>
            )}
          </AnimatePresence>

          {items.length === 0 ? (
            <EmptyState emoji="🌤️" title="A blank page!">Add something with the buttons above.</EmptyState>
          ) : (
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {items.map((it) => (
                  <DayRow key={it.key} item={it} onEdit={() => setForm({ kind: it.kind as CalendarKind, editId: it.sourceId })} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          <DayStickers date={date} />
        </>
      )}
    </BottomSheet>
  );
}

function DayRow({ item, onEdit }: { item: DayItem; onEdit: () => void }) {
  const checkRef = useRef<HTMLButtonElement>(null);
  const editable = item.kind === 'event' || item.kind === 'reminder' || item.kind === 'note';
  const peopleKind = item.kind === 'birthday' || item.kind === 'anniversary' || item.kind === 'occasion';
  const cycleKind = item.kind === 'period' || item.kind === 'fertile';

  const remove = async () => {
    if (item.kind === 'todo') await todos.remove(item.sourceId);
    else if (editable) await calendar.remove(item.sourceId);
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
      className={`relative flex items-center gap-3 rounded-[4px_14px_6px_12px] px-3 py-2.5 shadow-note ${PASTEL_BG[item.color ?? pastelFor(item.sourceId)]}`}
    >
      <WashiTape seed={item.key} width={34} height={11} className="-top-1.5 left-4" />
      {item.kind === 'todo' ? (
        <button
          ref={checkRef}
          aria-label={item.done ? 'Mark not done' : 'Mark done'}
          onClick={async () => { if (await todos.toggle(item.sourceId)) burst(checkRef.current!); }}
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink/60 ${item.done ? 'bg-mint-deep' : 'bg-white'}`}
        >
          {item.done && '✓'}
        </button>
      ) : (
        <span className="text-xl">{item.emoji ?? (item.kind === 'period' ? '🌸' : item.kind === 'fertile' ? '🌿' : '🗓️')}</span>
      )}
      <button
        className={`min-w-0 flex-1 text-left font-sticky text-lg leading-tight ${item.done ? 'line-through opacity-60' : ''}`}
        onClick={editable ? onEdit : undefined}
        disabled={!editable}
      >
        {item.time && <span className="mr-1.5 font-ui text-sm text-ink-soft">{item.time}</span>}
        {item.title}
        <span className="block font-ui text-xs text-ink-soft">
          {KIND_LABEL[item.kind]}{item.sub ? ` · ${item.sub}` : ''}{item.fromGoogle ? ' · from Google' : ''}
        </span>
      </button>
      {peopleKind && <Link to="/people" className="chip bg-white/60 text-xs">People ›</Link>}
      {item.kind === 'countdown' && <span className="chip bg-white/60 text-xs">countdown</span>}
      {cycleKind && <Link to="/cycle" className="chip bg-white/60 text-xs">Cycle ›</Link>}
      {(editable || item.kind === 'todo') && (
        <button onClick={remove} aria-label={`Delete ${item.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-white/60">🗑</button>
      )}
    </motion.li>
  );
}

/** Add or edit an event / to-do / note / reminder. When editing, waits for the item before showing the fields. */
function ItemForm({ date, kind, editId, onDone }: { date: DateKey; kind: AddKind; editId?: string; onDone: () => void }) {
  const existing = useLiveQuery(() => (editId ? db.calendarItems.get(editId) : undefined), [editId], null);
  if (editId && !existing) return null; // still loading (or gone)
  return <ItemFormFields key={editId ?? kind} date={date} kind={kind} editId={editId} existing={existing ?? undefined} onDone={onDone} />;
}

function ItemFormFields({ date, kind, editId, existing, onDone }: {
  date: DateKey; kind: AddKind; editId?: string; existing?: CalendarItem; onDone: () => void;
}) {
  // start from the saved values, so nothing you type can be overwritten by a late load
  const [title, setTitle] = useState(existing?.title ?? '');
  const [time, setTime] = useState(existing?.time ?? (kind === 'reminder' ? '09:00' : ''));
  const [endTime, setEndTime] = useState(existing?.endTime ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [onDate, setOnDate] = useState(existing?.date ?? date);
  const [priority, setPriority] = useState<Priority>('medium');
  const settings = useSettings();
  const toast = useToast();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (kind === 'todo') {
      await todos.add({ title, date: onDate, priority });
    } else {
      const data = {
        kind, title: title.trim(), date: onDate, time: time || undefined,
        endTime: kind === 'event' ? endTime || undefined : undefined, notes: notes.trim() || undefined,
      };
      if (editId) await calendar.update(editId, data);
      else await calendar.add(data);
      if (kind === 'reminder' && !settings.notifications.enabled) {
        toast('Want a ping when it’s time?', {
          label: 'Turn on 🔔',
          onClick: async () => {
            const p = await requestPermission();
            await updateSettings({ notifications: { enabled: p === 'granted' } });
            toast(p === 'granted' ? 'Notifications on 🔔' : 'Notifications are blocked in your browser settings');
          },
        });
      }
    }
    onDone();
  };

  return (
    <form onSubmit={save} className="dot-grid mb-4 space-y-2 rounded-2xl border-2 border-dashed border-lavender-deep/60 p-3">
      <p className="font-hand text-2xl leading-none">{editId ? 'Edit' : 'New'} {kind === 'todo' ? 'to-do' : kind}</p>
      <input autoFocus className="input font-sticky text-lg" placeholder="What's happening?" value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-1 text-sm">📅<input type="date" className="input !w-auto !py-1" value={onDate} onChange={(e) => setOnDate(e.target.value)} /></label>
        {(kind === 'event' || kind === 'reminder') && (
          <label className="flex items-center gap-1 text-sm">🕐<input type="time" className="input !w-auto !py-1" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        )}
        {kind === 'event' && (
          <label className="flex items-center gap-1 text-sm">→<input type="time" className="input !w-auto !py-1" value={endTime} onChange={(e) => setEndTime(e.target.value)} aria-label="End time" /></label>
        )}
        {kind === 'todo' && <PriorityPicker value={priority} onChange={setPriority} />}
      </div>
      {kind !== 'todo' && (
        <textarea className="input min-h-[60px] text-sm" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onDone}>Cancel</button>
        <button className="btn-primary" disabled={!title.trim()}>{editId ? 'Save' : 'Add'} ✿</button>
      </div>
    </form>
  );
}

/** A little decorated strip for the day; stickers placed here also peek out of the calendar cell */
function DayStickers({ date }: { date: DateKey }) {
  const decor = useLiveQuery(() => db.dayDecor.get(date), [date]);
  const stickers = decor?.stickers ?? [];
  const save = useCallback((s: PlacedSticker[]) => setDayStickers(date, s), [date]);
  const st = useStickerPage(stickers, save);
  return (
    <div className="mt-5">
      <div className="mb-1 flex items-center justify-between">
        <p className="font-hand text-2xl leading-none">decorate this day</p>
        <button className="btn-soft !py-1 text-sm" onClick={() => st.setDrawerOpen(!st.drawerOpen)}>✿ stickers</button>
      </div>
      <div className="dot-grid relative h-32 rounded-2xl border-2 border-dashed border-paper-line">
        {!stickers.length && <p className="grid h-full place-items-center font-gaegu text-sm text-ink-faint">stick something cute here ✿</p>}
        <StickerCanvas ref={st.canvasRef} stickers={stickers} onChange={save} />
      </div>
      <StickerDrawer open={st.drawerOpen} onClose={() => st.setDrawerOpen(false)} onAdd={st.onAdd} />
    </div>
  );
}

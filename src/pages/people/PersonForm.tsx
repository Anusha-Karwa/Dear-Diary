import { useEffect, useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { useSettings } from '@/hooks/useSettings';
import { OCCASION } from '@/lib/people';
import { PASTEL_BG } from '@/lib/random';
import { people } from '@/lib/store';
import type { OccasionType, Person } from '@/lib/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Add or edit a person / occasion */
export function PersonForm({ open, person, onClose }: { open: boolean; person?: Person; onClose: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<OccasionType>('birthday');
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [year, setYear] = useState('');
  const [notes, setNotes] = useState('');
  const [gifts, setGifts] = useState('');
  const [headsUp, setHeadsUp] = useState<0 | 1 | 7>(1);
  const [sync, setSync] = useState(false);
  const settings = useSettings();
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setName(person?.name ?? ''); setType(person?.type ?? 'birthday');
    setMonth(person?.month ?? now.getMonth() + 1); setDay(person?.day ?? now.getDate());
    setYear(person?.year ? String(person.year) : ''); setNotes(person?.notes ?? '');
    setGifts(person?.giftIdeas.join('\n') ?? ''); setHeadsUp(person?.headsUpDays ?? 1); setSync(person?.syncToGoogle ?? false);
  }, [open, person]);

  const yearNum = year ? Number(year) : undefined;
  const yearValid = !year || (/^\d{4}$/.test(year) && yearNum! > 1900 && yearNum! <= new Date().getFullYear() + 1);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !yearValid) return;
    const data = {
      name: name.trim(), type, month, day: Math.min(day, DAYS_IN[month - 1]), year: yearNum,
      notes: notes.trim() || undefined, giftIdeas: gifts.split('\n').map((g) => g.trim()).filter(Boolean),
      headsUpDays: headsUp, syncToGoogle: sync,
    };
    if (person) await people.update(person.id, data);
    else { await people.add(data); toast(`${OCCASION[type].emoji} ${name.trim()} added. It repeats every year`); }
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title={person ? `Edit ${person.name}` : 'Someone to celebrate ✿'}>
      <form onSubmit={save} className="space-y-3">
        <input autoFocus className="input font-sticky text-lg" placeholder="Name (e.g. Riya, Mom & Dad)" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" />
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Type">
          {(Object.keys(OCCASION) as OccasionType[]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)}
              className={`chip ${PASTEL_BG[OCCASION[t].color]} ${type === t ? 'ring-2 ring-ink/50' : 'opacity-60'}`}>
              {OCCASION[t].emoji} {OCCASION[t].label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="input !w-auto" value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="Day">
            {Array.from({ length: DAYS_IN[month - 1] }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
          <select className="input !w-auto" value={month} onChange={(e) => setMonth(Number(e.target.value))} aria-label="Month">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <input className={`input !w-28 ${yearValid ? '' : '!border-blush-deep'}`} inputMode="numeric" placeholder="year (opt.)" value={year}
            onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} aria-label="Year (optional)" />
        </div>
        <p className="-mt-1 font-gaegu text-sm text-ink-soft">{type === 'birthday' ? 'Add the birth year to see “turning 25”.' : 'Add the year to count the years.'}</p>
        <textarea className="input min-h-[60px] font-sticky text-lg" placeholder="Gift ideas, one per line 🎁" value={gifts} onChange={(e) => setGifts(e.target.value)} aria-label="Gift ideas" />
        <textarea className="input min-h-[50px]" placeholder="Notes (favourite cake, sizes, inside jokes…)" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notes" />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">🔔 remind me</span>
          {([0, 1, 7] as const).map((d) => (
            <button key={d} type="button" onClick={() => setHeadsUp(d)} aria-pressed={headsUp === d}
              className={`chip text-sm ${headsUp === d ? 'bg-lavender ring-2 ring-ink/40' : 'bg-paper-shade'}`}>
              {d === 0 ? 'on the day' : d === 1 ? '1 day before too' : '7 days before too'}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-paper-shade px-3 py-2">
          <span className="text-sm">
            📅 Add to Google Calendar as a yearly event
            {!settings.google.connected ? <span className="block text-xs text-ink-soft">connect Google in Settings first</span>
              : !settings.google.syncBirthdays && <span className="block text-xs text-ink-soft">also turn on birthday sync in Settings</span>}
          </span>
          <Toggle label="Sync to Google Calendar" checked={sync} onChange={setSync} />
        </div>
        <div className="flex justify-between gap-2">
          {person ? (
            <button type="button" className="btn-ghost text-sm text-ink-soft" onClick={async () => {
              if (!confirm(`Remove ${person.name}?`)) return;
              await people.remove(person.id); onClose();
            }}>🗑 delete</button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" disabled={!name.trim() || !yearValid}>{person ? 'Save' : 'Add'} ✿</button>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}

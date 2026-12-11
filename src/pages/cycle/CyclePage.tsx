import { AnimatePresence, motion } from 'framer-motion';
import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DoodleScatter } from '@/components/Doodles';
import { MoodPicker } from '@/components/MoodFace';
import { PageHeader } from '@/components/PageHeader';
import { PageBody, PageTransition } from '@/components/PageTransition';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { TapedCard } from '@/components/TapedCard';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { updateSettings, useSettings } from '@/hooks/useSettings';
import { burst } from '@/lib/confetti';
import { computeStats, FLOWS, PHASES, SYMPTOMS } from '@/lib/cycle';
import { db } from '@/lib/db';
import { fromKey, todayKey, toKey } from '@/lib/dates';
import { requestPermission } from '@/lib/notify';
import { hashPin, isUnlocked, setUnlocked } from '@/lib/pin';
import { cycle } from '@/lib/store';
import type { DateKey, Flow, Period } from '@/lib/types';
import { CycleRing, PhaseLegend } from './CycleRing';
import { PinPad } from './PinPad';

/** /cycle: private period tracker, behind an optional PIN */
export function CyclePage() {
  const settings = useSettings();
  const [open, setOpen] = useState(isUnlocked());
  const locked = !!settings.cycle.pin && !open;

  return (
    <PageTransition fit>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <DoodleScatter seed="cycle" count={6} />
        <PageHeader title="Cycle" subtitle="private · stays on this device 🔒"
          right={settings.cycle.pin && !locked ? <button className="btn-soft" onClick={() => { setUnlocked(false); setOpen(false); }}>🔒 lock</button> : undefined} />
        {locked ? (
          <PageBody><TapedCard seed="pin" className="mx-auto max-w-sm py-8" maxTilt={1}>
            <PinPad title="Enter your PIN" hint="this page is locked 🌸" onComplete={async (pin) => {
              const ok = (await hashPin(pin)) === settings.cycle.pin;
              if (ok) { setUnlocked(true); setOpen(true); }
              return ok;
            }} />
          </TapedCard></PageBody>
        ) : <Tracker />}
      </div>
    </PageTransition>
  );
}

function Tracker() {
  const periods = useLiveQuery(() => db.periods.orderBy('start').toArray(), []);
  const [logDate, setLogDate] = useState<DateKey>(todayKey());
  const [pane, setPane] = useState<0 | 1 | 2>(0);
  const wide = useMediaQuery('(min-width: 1280px)');
  if (!periods) return null;
  const s = computeStats(periods);

  const panes = [
    <TapedCard key="ring" dense seed="cycle-ring" index={0} maxTilt={0.6}>
      <CycleRing s={s} />
      <PhaseLegend />
      {s.phase && <p className="mt-2 text-center font-gaegu text-ink-soft">{PHASES[s.phase].blurb}</p>}
      <PeriodButtons periods={periods} />
      <Predictions s={s} />
    </TapedCard>,
    <DayLog key="log" date={logDate} setDate={setLogDate} />,
    <div key="hist" className="space-y-6">
      <History periods={periods} avgCycle={s.avgCycle} avgPeriod={s.avgPeriod} basedOn={s.cycleLengths.length} />
      <CycleSettings />
    </div>,
  ];

  // big screens: three columns side by side, each moves on its own if it's ever too tall
  if (wide) {
    return (
      <div className="grid min-h-0 flex-1 grid-cols-3 gap-6 [&>*]:min-w-0">
        {panes.map((p, i) => <PageBody key={i} className="-mx-2 px-2 pb-4 pt-4">{p}</PageBody>)}
      </div>
    );
  }
  // smaller screens: one part at a time, picked with tabs
  const labels = ['🌸 Cycle', '📝 Today’s log', '📖 History'];
  return (
    <>
      <div className="mb-1 inline-flex shrink-0 self-start rounded-full bg-paper-shade p-1 font-round text-sm" role="tablist" aria-label="Cycle sections">
        {labels.map((l, i) => (
          <button key={l} role="tab" aria-selected={pane === i} onClick={() => setPane(i as 0 | 1 | 2)}
            className={`relative rounded-full px-3 py-1.5 ${pane === i ? 'text-ink' : 'text-ink-soft'}`}>
            {pane === i && <motion.span layoutId="cycle-tab" className="absolute inset-0 rounded-full bg-blush shadow-note" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>
      <PageBody className="-mx-2 px-2 pb-4 pt-4"><div className="mx-auto max-w-lg">{panes[pane]}</div></PageBody>
    </>
  );
}

function PeriodButtons({ periods }: { periods: Period[] }) {
  const [date, setDate] = useState(todayKey());
  const toast = useToast();
  const isToday = date === todayKey();
  // an unfinished period that started up to 14 days before the chosen date (so past periods can be ended too)
  const ongoing = periods.find((p) => !p.end && p.start <= date && differenceInCalendarDays(fromKey(date), fromKey(p.start)) < 15);

  const start = async (e: React.MouseEvent) => {
    if (periods.some((p) => p.start <= date && (p.end ?? p.start) >= date)) { toast('There’s already a period logged on that day'); return; }
    await cycle.startPeriod(date);
    burst(e.currentTarget as HTMLElement);
    toast('Logged 🌸 Take it easy today');
  };
  const end = async () => {
    if (!ongoing) return;
    if (date < ongoing.start) { toast('The end can’t be before the start'); return; }
    await cycle.updatePeriod(ongoing.id, { end: date });
    toast('Period ended. Noted ✿');
  };

  return (
    <div className="mt-3 flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        {ongoing ? (
          <motion.button whileTap={{ scale: 0.94 }} className="btn-primary" onClick={end}>✓ Period ended {isToday ? 'today' : ''}</motion.button>
        ) : (
          <motion.button whileTap={{ scale: 0.94 }} className="btn-primary" onClick={start}>🌸 Period started {isToday ? 'today' : ''}</motion.button>
        )}
      </div>
      <label className="flex items-center gap-2 font-gaegu text-ink-soft">
        on
        <input type="date" className="input !w-auto !py-1" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date to log" />
      </label>
      {ongoing && <p className="font-gaegu text-ink-soft">day {differenceInCalendarDays(fromKey(date), fromKey(ongoing.start)) + 1} of this period</p>}
    </div>
  );
}

function Predictions({ s }: { s: ReturnType<typeof computeStats> }) {
  const fmt = (d?: Date) => (d ? format(d, 'd MMM') : '-');
  if (!s.hasData) {
    return <p className="mt-3 rounded-xl bg-paper-shade px-3 py-2 text-center text-xs text-ink-soft">Log your period and I’ll estimate the next one 🔮 (28-day cycle until then)</p>;
  }
  return (
    <div className="mt-3 space-y-1 rounded-2xl bg-paper-shade px-3 py-2 text-sm">
      <p>🌸 <b className="font-semibold">Next period</b> {fmt(s.nextStart)} – {fmt(addDays(s.nextStart!, s.avgPeriod - 1))}
        <span className="text-ink-soft"> · {s.late ? 'may start any day' : s.daysUntilNext === 0 ? 'may start today' : `in ~${s.daysUntilNext} days`}</span></p>
      <p>🌿 <b className="font-semibold">Fertile window</b> {fmt(s.fertileStart)} – {fmt(s.fertileEnd)} · ✨ ovulation {fmt(s.ovulation)}</p>
      <p className="text-[11px] leading-snug text-ink-soft">
        Estimates from your average {s.avgCycle}-day cycle{s.cycleLengths.length ? ` (${Math.min(s.cycleLengths.length, 6)} logged)` : ' (default until two periods are logged)'}. Not for contraception or medical decisions.
      </p>
    </div>
  );
}

/** Flow, symptoms, mood and notes for one day */
function DayLog({ date, setDate }: { date: DateKey; setDate: (d: DateKey) => void }) {
  const log = useLiveQuery(() => db.cycleLogs.get(date), [date]);
  const [notes, setNotes] = useState<string | null>(null);
  const isToday = date === todayKey();
  const shift = (n: number) => { setNotes(null); setDate(toKey(addDays(fromKey(date), n))); };
  const toggleSymptom = (id: string) => {
    const cur = log?.symptoms ?? [];
    cycle.setLog(date, { symptoms: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  return (
    <TapedCard dense seed="cycle-log" index={2} maxTilt={0.6} title={<span className="flex items-center gap-2">
      <button className="btn-ghost h-8 w-8 !p-0 text-xl" onClick={() => shift(-1)} aria-label="Previous day">‹</button>
      <span>{isToday ? 'How’s today?' : format(fromKey(date), 'EEE d MMM')}</span>
      <button className="btn-ghost h-8 w-8 !p-0 text-xl disabled:opacity-30" onClick={() => shift(1)} disabled={isToday} aria-label="Next day">›</button>
    </span>}>
      <p className="mb-1 font-gaegu text-ink-soft">flow</p>
      <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Flow">
        {FLOWS.map((f) => (
          <button key={f.id} role="radio" aria-checked={log?.flow === f.id}
            onClick={() => cycle.setLog(date, { flow: log?.flow === f.id ? undefined : (f.id as Flow) })}
            className={`chip text-sm ${log?.flow === f.id ? 'bg-blush ring-2 ring-ink/40' : 'bg-paper-shade'}`}>
            {f.drops ? '💧'.repeat(f.drops) : '·'} {f.label}
          </button>
        ))}
      </div>
      <p className="mb-1 font-gaegu text-ink-soft">symptoms</p>
      <div className="mb-3 flex flex-wrap gap-1">
        {SYMPTOMS.map((sy) => {
          const on = log?.symptoms.includes(sy.id);
          return (
            <motion.button key={sy.id} whileTap={{ scale: 0.9 }} aria-pressed={!!on} onClick={() => toggleSymptom(sy.id)}
              animate={{ scale: on ? 1.05 : 1 }}
              className={`chip !px-2.5 !py-0.5 text-xs ${on ? 'bg-lavender ring-2 ring-ink/30' : 'bg-paper-shade text-ink-soft'}`}>
              <span className="text-base">{sy.emoji}</span> {sy.label}
            </motion.button>
          );
        })}
      </div>
      <p className="mb-1 font-gaegu text-ink-soft">mood</p>
      <MoodPicker value={log?.mood} onChange={(mood) => cycle.setLog(date, { mood })} />
      <textarea rows={2} className="input mt-3 font-sticky text-lg" placeholder="notes for today…"
        value={notes ?? log?.notes ?? ''} onChange={(e) => setNotes(e.target.value)}
        onBlur={() => { if (notes !== null) cycle.setLog(date, { notes: notes.trim() || undefined }); setNotes(null); }} aria-label="Notes" />
    </TapedCard>
  );
}

function History({ periods, avgCycle, avgPeriod, basedOn }: { periods: Period[]; avgCycle: number; avgPeriod: number; basedOn: number }) {
  const [editing, setEditing] = useState<string | null>(null);
  const desc = [...periods].sort((a, b) => b.start.localeCompare(a.start));
  return (
    <TapedCard dense seed="cycle-hist" index={3} maxTilt={0.6} title={<>History <span className="text-xl">📖</span></>}>
      <div className="mb-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-blush/50 py-2"><p className="font-hand text-4xl leading-none">{avgCycle}</p><p className="text-xs text-ink-soft">avg cycle (days){basedOn ? '' : ' · default'}</p></div>
        <div className="rounded-2xl bg-lavender/60 py-2"><p className="font-hand text-4xl leading-none">{avgPeriod}</p><p className="text-xs text-ink-soft">avg period (days)</p></div>
      </div>
      {!desc.length ? <p className="font-gaegu text-ink-soft">nothing logged yet ✿</p> : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {desc.map((p, i) => {
              const prev = desc[i + 1];
              const cycleLen = prev ? differenceInCalendarDays(fromKey(p.start), fromKey(prev.start)) : undefined;
              const len = p.end ? differenceInCalendarDays(fromKey(p.end), fromKey(p.start)) + 1 : undefined;
              return (
                <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl bg-paper-shade px-3 py-2">
                  {editing === p.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input type="date" className="input !w-auto !py-1" defaultValue={p.start} aria-label="Start date"
                        onChange={(e) => e.target.value && cycle.updatePeriod(p.id, { start: e.target.value })} />
                      →
                      <input type="date" className="input !w-auto !py-1" defaultValue={p.end ?? ''} min={p.start} aria-label="End date"
                        onChange={(e) => cycle.updatePeriod(p.id, { end: e.target.value || undefined })} />
                      <button className="btn-ghost !py-1 text-sm" onClick={() => setEditing(null)}>done</button>
                      <button className="btn-ghost !py-1 text-sm text-ink-soft" onClick={() => confirm('Delete this period?') && cycle.removePeriod(p.id)}>🗑</button>
                    </div>
                  ) : (
                    <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setEditing(p.id)} aria-label={`Edit period starting ${p.start}`}>
                      <span className="font-round">🌸 {format(fromKey(p.start), 'd MMM')} – {p.end ? format(fromKey(p.end), 'd MMM yyyy') : 'ongoing'}</span>
                      <span className="text-right text-xs text-ink-soft">{len ? `${len} days` : ''}{cycleLen ? ` · cycle ${cycleLen}d` : ''} ✎</span>
                    </button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </TapedCard>
  );
}

function CycleSettings() {
  const settings = useSettings();
  const toast = useToast();
  return (
    <TapedCard dense seed="cycle-set" index={4} maxTilt={0.6} title={<>Privacy & nudges <span className="text-xl">🔒</span></>}>
      <p className="mb-3 text-sm text-ink-soft">Cycle data stays only on this device. It never syncs to Google Calendar or anywhere else.</p>
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-3">
          <span>Show period & fertile dots on my calendar</span>
          <Toggle label="Show on calendar" checked={settings.cycle.showOnCalendar} onChange={(v) => updateSettings({ cycle: { showOnCalendar: v } })} />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span>“Period may start in 2 days 🌸” notification</span>
          <Toggle label="Period notification" checked={settings.notifications.enabled && settings.notifications.cycle}
            onChange={async (v) => {
              if (v && !settings.notifications.enabled) {
                const p = await requestPermission();
                if (p !== 'granted') { toast('Notifications are blocked in your browser settings'); return; }
                await updateSettings({ notifications: { enabled: true, cycle: true } });
              } else await updateSettings({ notifications: { cycle: v } });
            }} />
        </label>
        <p className="text-sm text-ink-soft">PIN lock: set it up in <Link to="/settings" className="underline decoration-dotted">Settings</Link>.</p>
      </div>
    </TapedCard>
  );
}

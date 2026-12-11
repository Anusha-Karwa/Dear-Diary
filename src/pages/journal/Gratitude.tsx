import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { addDays, format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart } from '@/components/Doodles';
import { EmptyState } from '@/components/EmptyState';
import { StickerCanvas } from '@/components/stickers/StickerCanvas';
import { StickerDrawer } from '@/components/stickers/StickerDrawer';
import { StickyNote } from '@/components/StickyNote';
import { PageBody } from '@/components/PageTransition';
import { TapedCard } from '@/components/TapedCard';
import { WashiTape } from '@/components/WashiTape';
import { useStickerPage } from '@/hooks/useStickerPage';
import { burst } from '@/lib/confetti';
import { db } from '@/lib/db';
import { fromKey, todayKey, toKey } from '@/lib/dates';
import { PASTEL_DEEP, PASTEL_HEX, seededRandom } from '@/lib/random';
import { gratitude } from '@/lib/store';
import { PASTELS, type DateKey, type PlacedSticker } from '@/lib/types';
import { StickerFab } from './JournalEditor';

/** Gratitude tab: today's three lines + the jar of past days. */
export function Gratitude() {
  const [date, setDate] = useState<DateKey>(todayKey());
  const isToday = date === todayKey();
  const day = useLiveQuery(() => db.gratitude.get(date), [date]);
  const stickers = day?.stickers ?? [];
  const saveStickers = useCallback((s: PlacedSticker[]) => gratitude.setStickers(date, s), [date]);
  const st = useStickerPage(stickers, saveStickers);
  const shift = (n: number) => setDate((d) => toKey(addDays(fromKey(d), n)));

  return (
    <PageBody className="-mx-3 grid items-start gap-6 px-3 pb-4 pt-3 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch lg:overflow-hidden">
      <div className="lg:overflow-y-auto">
        <div className="mb-3 flex items-center gap-2">
          <button className="btn-ghost h-9 w-9 !p-0 text-xl" onClick={() => shift(-1)} aria-label="Previous day">‹</button>
          <span className="font-gaegu text-lg">{isToday ? 'today' : format(fromKey(date), 'EEEE d MMMM yyyy')}</span>
          <button className="btn-ghost h-9 w-9 !p-0 text-xl disabled:opacity-30" onClick={() => shift(1)} disabled={isToday} aria-label="Next day">›</button>
          {!isToday && <button className="btn-soft !py-1 text-sm" onClick={() => setDate(todayKey())}>back to today</button>}
        </div>

        <div className="paper-card relative px-5 pb-8 pt-8 sm:px-8">
          <WashiTape seed={'g' + date} pattern="gingham" width={110} className="-top-3 left-1/2 -translate-x-1/2" />
          <h2 className="text-3xl leading-tight sm:text-4xl">
            {isToday ? 'Today I’m grateful for…' : `On ${format(fromKey(date), 'EEE d MMM')} I was grateful for…`}
          </h2>
          <ol className="mt-6 space-y-5">
            {[0, 1, 2].map((i) => (
              <GratitudeLine key={`${date}-${i}`} index={i} date={date} text={day?.lines[i] ?? ''} />
            ))}
          </ol>
          <Heart size={28} className="absolute bottom-4 right-5 rotate-12" />
          <StickerCanvas ref={st.canvasRef} stickers={stickers} onChange={saveStickers} />
        </div>
      </div>

      <GratitudeJar onOpenDay={setDate} />

      <StickerFab onClick={() => st.setDrawerOpen(true)} hidden={st.drawerOpen} />
      <StickerDrawer open={st.drawerOpen} onClose={() => st.setDrawerOpen(false)} onAdd={st.onAdd} />
    </PageBody>
  );
}

function GratitudeLine({ index, date, text }: { index: number; date: DateKey; text: string }) {
  const [draft, setDraft] = useState(text);
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(text); }, [text, focused]);
  const flowerColor = PASTEL_DEEP[PASTELS[index * 2]];

  return (
    <li className="flex items-end gap-3">
      <span className="pb-1 text-2xl" style={{ color: flowerColor }} aria-hidden>✿</span>
      <input
        className="min-w-0 flex-1 border-b-2 border-dashed border-paper-line bg-transparent pb-1 font-sticky text-2xl outline-none placeholder:text-ink-faint focus:border-blush-deep"
        placeholder={['a little thing…', 'a person…', 'a moment…'][index]}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); if (draft !== text) gratitude.setLine(date, index, draft.trim()); }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label={`Grateful for, line ${index + 1}`}
      />
    </li>
  );
}

/* ------------------------------ The jar ------------------------------ */

/** Listen for a real phone shake (where the browser allows it) */
function useShake(onShake: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    const h = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0);
      if (mag > 24 && Date.now() - last > 1500) { last = Date.now(); onShake(); }
    };
    window.addEventListener('devicemotion', h);
    return () => window.removeEventListener('devicemotion', h);
  }, [onShake, enabled]);
}

function GratitudeJar({ onOpenDay }: { onOpenDay: (d: DateKey) => void }) {
  const today = todayKey();
  const days = useLiveQuery(() => db.gratitude.orderBy('date').reverse().toArray(), []);
  const past = (days ?? []).filter((d) => d.date <= today && d.lines.some(Boolean));
  const memories = useMemo(() => past.flatMap((d) => d.lines.filter(Boolean).map((text) => ({ text, date: d.date }))), [past]);
  const [memory, setMemory] = useState<{ text: string; date: string } | null>(null);
  const [motionOk, setMotionOk] = useState(false);
  const jar = useAnimationControls();
  const jarRef = useRef<HTMLDivElement>(null);

  const shake = useCallback(async () => {
    if (!memories.length) return;
    setMemory(null);
    await jar.start({ rotate: [0, -12, 10, -8, 6, -3, 0], x: [0, -6, 6, -4, 4, 0], transition: { duration: 0.7 } });
    // pick a memory that isn't the one we just showed
    setMemory((prev) => {
      const same = (m: { text: string; date: string }) => m.text === prev?.text && m.date === prev?.date;
      const pool = memories.length > 1 ? memories.filter((m) => !same(m)) : memories;
      return pool[Math.floor(Math.random() * pool.length)];
    });
    burst(jarRef.current ?? undefined);
  }, [memories, jar]);

  useShake(shake, motionOk);

  const onShakeClick = async () => {
    // iOS needs permission (from a tap) before the page may read the motion sensor
    const DME = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    if (!motionOk && DME) {
      try { setMotionOk(DME.requestPermission ? (await DME.requestPermission()) === 'granted' : true); } catch { /* ignore */ }
    }
    shake();
  };

  return (
    <TapedCard dense seed="g-jar" title={<>Gratitude jar <span className="text-xl">🫙</span></>} maxTilt={0.8} className="flex flex-col lg:min-h-0">
      <div className="relative flex flex-col items-center">
        <AnimatePresence>
          {memory && (
            <motion.div
              key={memory.text + memory.date}
              initial={{ y: 60, scale: 0.4, opacity: 0, rotate: -10 }}
              animate={{ y: 0, scale: 1, opacity: 1, rotate: -3 }}
              exit={{ y: 40, scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="z-10 mb-2 w-full max-w-[280px]"
            >
              <StickyNote seed={memory.date + memory.text} color="butter">
                “{memory.text}”
                <span className="mt-1 block text-right text-sm text-ink-soft">{format(fromKey(memory.date), 'EEE d MMM yyyy')}</span>
              </StickyNote>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div ref={jarRef} animate={jar} style={{ originY: 0.9 }}>
          <JarArt count={memories.length} />
        </motion.div>
        <p className="mt-1 font-gaegu text-ink-soft">{memories.length} happy thing{memories.length === 1 ? '' : 's'} saved</p>
        <motion.button whileTap={{ scale: 0.92, rotate: -3 }} className="btn-primary mt-2" onClick={onShakeClick} disabled={!memories.length}>
          Shake the jar ✨
        </motion.button>
      </div>

      <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
        {past.length === 0 ? (
          <EmptyState emoji="🫙" title="Your jar is empty">Fill in today's three lines to drop your first notes in.</EmptyState>
        ) : past.map((d) => (
          <button key={d.date} onClick={() => onOpenDay(d.date)} className="block w-full rounded-2xl bg-paper-shade px-4 py-3 text-left hover:bg-butter/50">
            <p className="font-gaegu text-sm text-ink-soft">{format(fromKey(d.date), 'EEEE d MMM yyyy')}</p>
            {d.lines.filter(Boolean).map((l, i) => <p key={i} className="font-sticky text-lg leading-snug">✿ {l}</p>)}
          </button>
        ))}
      </div>
    </TapedCard>
  );
}

/** A glass jar with folded paper notes inside (one per memory, up to 40) */
function JarArt({ count }: { count: number }) {
  const notes = useMemo(() => {
    const rnd = seededRandom('jar');
    return Array.from({ length: Math.min(count, 40) }, (_, i) => {
      // fill from the bottom up
      const row = Math.floor(i / 6);
      return {
        x: 46 + rnd() * 88, y: 182 - row * 15 - rnd() * 8, r: (rnd() - 0.5) * 70,
        c: PASTEL_HEX[PASTELS[Math.floor(rnd() * PASTELS.length)]],
      };
    });
  }, [count]);
  return (
    <svg viewBox="0 0 180 220" width="104" height="127" aria-label={`A jar with ${count} notes`}>
      <defs>
        <clipPath id="jar-inside"><path d="M40 62 C 26 70, 24 90, 24 120 L 24 186 C 24 202, 36 208, 52 208 L 128 208 C 144 208, 156 202, 156 186 L 156 120 C 156 90, 154 70, 140 62 Z" /></clipPath>
      </defs>
      {/* glass */}
      <path d="M40 62 C 26 70, 24 90, 24 120 L 24 186 C 24 202, 36 208, 52 208 L 128 208 C 144 208, 156 202, 156 186 L 156 120 C 156 90, 154 70, 140 62 Z" fill="#EAF4FB" stroke="#5B4B5A" strokeWidth="3" />
      <g clipPath="url(#jar-inside)">
        {notes.map((n, i) => (
          <g key={i} transform={`translate(${n.x} ${n.y}) rotate(${n.r})`}>
            <rect x="-10" y="-6" width="20" height="12" rx="2" fill={n.c} stroke="#5B4B5A" strokeWidth="1.2" />
            <path d="M-10 -6 L0 1 L10 -6" fill="none" stroke="#5B4B5A" strokeWidth="1" opacity=".5" />
          </g>
        ))}
      </g>
      {/* shine */}
      <path d="M42 96 C 40 120, 40 160, 44 184" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".8" />
      {/* lid + ribbon */}
      <rect x="34" y="40" width="112" height="24" rx="6" fill="#FADADD" stroke="#5B4B5A" strokeWidth="3" />
      <path d="M34 48 L146 48" stroke="#F2A7B0" strokeWidth="3" strokeDasharray="6 5" />
      <path d="M90 52 C 74 30, 58 38, 66 50 C 70 56, 82 54, 90 52 C 98 54, 110 56, 114 50 C 122 38, 106 30, 90 52 Z" fill="#E6E6FA" stroke="#5B4B5A" strokeWidth="2.5" />
      <circle cx="90" cy="52" r="5" fill="#B9B3EA" stroke="#5B4B5A" strokeWidth="2" />
      <text x="90" y="150" textAnchor="middle" fontFamily="Caveat, cursive" fontSize="22" fontWeight="700" fill="#5B4B5A" opacity=".75">thankful</text>
    </svg>
  );
}

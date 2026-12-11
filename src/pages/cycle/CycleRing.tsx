import { motion } from 'framer-motion';
import { phaseOf, PHASES, type CycleStats, type Phase } from '@/lib/cycle';

/**
 * The cycle as a ring: one coloured arc per phase, a heart on today,
 * and the day + phase in the middle.
 */
export function CycleRing({ s }: { s: CycleStats }) {
  const total = s.avgCycle;
  const R = 92, C = 2 * Math.PI * R;
  // group consecutive days with the same phase into arcs
  const arcs: { phase: Phase; from: number; to: number }[] = [];
  for (let d = 1; d <= total; d++) {
    const ph = phaseOf(d, s.avgCycle, s.avgPeriod);
    const last = arcs[arcs.length - 1];
    if (last && last.phase === ph) last.to = d; else arcs.push({ phase: ph, from: d, to: d });
  }
  const day = s.cycleDay ? Math.min(s.cycleDay, total) : undefined;
  const angle = day ? ((day - 0.5) / total) * 2 * Math.PI - Math.PI / 2 : 0;
  const phase = s.phase ? PHASES[s.phase] : undefined;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[200px]">
      <svg viewBox="0 0 240 240" className="h-full w-full" role="img"
        aria-label={day ? `Day ${s.cycleDay} of about ${total}, ${phase?.label}` : 'Cycle ring (no data yet)'}>
        <circle cx="120" cy="120" r={R} fill="none" stroke="#F1E8DA" strokeWidth="22" />
        {arcs.map((a, i) => {
          const len = ((a.to - a.from + 1) / total) * C;
          const offset = -((a.from - 1) / total) * C;
          return (
            <motion.circle key={i} cx="120" cy="120" r={R} fill="none" stroke={PHASES[a.phase].color} strokeWidth="22"
              strokeDasharray={`${Math.max(len - 2.5, 1)} ${C}`} strokeDashoffset={offset} transform="rotate(-90 120 120)"
              initial={{ opacity: 0 }} animate={{ opacity: s.hasData ? 0.95 : 0.35 }} transition={{ delay: i * 0.08 }} />
          );
        })}
        {/* day ticks */}
        {Array.from({ length: total }, (_, i) => {
          const a = (i / total) * 2 * Math.PI - Math.PI / 2;
          return <circle key={i} cx={120 + Math.cos(a) * 118} cy={120 + Math.sin(a) * 118} r="1.3" fill="#D9C9B2" />;
        })}
        {day && (
          <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.5 }}
            style={{ transformOrigin: `${120 + Math.cos(angle) * R}px ${120 + Math.sin(angle) * R}px` }}>
            <circle cx={120 + Math.cos(angle) * R} cy={120 + Math.sin(angle) * R} r="15" fill="#fff" stroke="#5B4B5A" strokeWidth="2.5" />
            <text x={120 + Math.cos(angle) * R} y={120 + Math.sin(angle) * R + 5} textAnchor="middle" fontSize="14">💗</text>
          </motion.g>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {day ? (
          <>
            <p className="font-gaegu text-ink-soft">day</p>
            <p className="-mt-2 font-hand text-6xl leading-none">{s.cycleDay}</p>
            <p className="mt-1 font-round text-sm font-semibold">{phase?.emoji} {phase?.label}</p>
          </>
        ) : (
          <p className="max-w-[9rem] font-gaegu text-lg text-ink-soft">log your period to start the ring 🌸</p>
        )}
      </div>
    </div>
  );
}

export function PhaseLegend() {
  return (
    <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
      {(Object.keys(PHASES) as Phase[]).map((p) => (
        <span key={p} className="flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: PHASES[p].color }} />{PHASES[p].label}</span>
      ))}
    </div>
  );
}

import { motion } from 'framer-motion';
import { MOODS } from '@/lib/moods';
import type { Mood } from '@/lib/types';

const INK = '#5B4B5A';
const FILL: Record<Mood, string> = { 1: '#D6EAF8', 2: '#E6E6FA', 3: '#D5F5E3', 4: '#FFF5BA', 5: '#FADADD' };

/** Five little hand-drawn faces, from rough (1) to amazing (5) */
export function MoodFace({ mood, size = 36 }: { mood: Mood; size?: number }) {
  const eye = (cx: number) =>
    mood === 5 ? (
      <path d={`M${cx} 21 c-1.6 -2.2 -4.6 -0.8 -3.4 1.4 c0.8 1.4 3.4 3.2 3.4 3.2 s2.6 -1.8 3.4 -3.2 c1.2 -2.2 -1.8 -3.6 -3.4 -1.4z`} fill="#F2A7B0" stroke={INK} strokeWidth="1" />
    ) : mood === 4 ? (
      <path d={`M${cx - 2.6} 22.5 q2.6 -3 5.2 0`} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    ) : <circle cx={cx} cy="22" r="1.9" fill={INK} />;
  const mouth = {
    1: <path d="M15 33 q5 -4.5 10 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />,
    2: <path d="M15 32 q2.5 -1.5 5 0 t5 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />,
    3: <path d="M16 31 q4 2 8 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />,
    4: <path d="M14.5 30 q5.5 5.5 11 0" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />,
    5: <path d="M14 29 q6 8 12 0 z" fill="#fff" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />,
  }[mood];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <path d="M20 3 C 31 3, 37 10, 37 20 C 37 31, 30 37, 20 37 C 9 37, 3 30, 3 20 C 3 10, 10 3, 20 3 Z" fill={FILL[mood]} stroke={INK} strokeWidth="2" />
      {eye(14)}{eye(26)}
      <ellipse cx="9.5" cy="27" rx="2.8" ry="1.7" fill="#F2A7B0" opacity=".7" />
      <ellipse cx="30.5" cy="27" rx="2.8" ry="1.7" fill="#F2A7B0" opacity=".7" />
      {mouth}
      {mood === 1 && <path d="M11 25 q-1.5 3 0 4 q1.5 -1 0 -4z" fill="#94C4EA" />}
    </svg>
  );
}

/** Pick one of the five faces */
export function MoodPicker({ value, onChange }: { value?: Mood; onChange: (m: Mood | undefined) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Mood">
      {MOODS.map((m) => (
        <motion.button
          key={m.value} type="button" role="radio" aria-checked={value === m.value} aria-label={m.label} title={m.label}
          whileHover={{ y: -3, rotate: [-6, 6, 0] }} whileTap={{ scale: 0.85 }}
          animate={{ scale: value === m.value ? 1.18 : 1, opacity: value && value !== m.value ? 0.5 : 1 }}
          onClick={() => onChange(value === m.value ? undefined : m.value)}
          className={`rounded-full p-0.5 ${value === m.value ? 'ring-2 ring-ink/40' : ''}`}
        >
          <MoodFace mood={m.value} size={34} />
        </motion.button>
      ))}
    </div>
  );
}

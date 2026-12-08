import { motion } from 'framer-motion';
import type { SVGProps } from 'react';
import { useMotionOK } from '@/hooks/useMotion';
import { seededRandom } from '@/lib/random';

/* Hand-drawn style doodles. Wobbly strokes in ink, soft pastel fills. */

type P = SVGProps<SVGSVGElement> & { size?: number; fill?: string };
const stroke = { stroke: '#5B4B5A', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const Star = ({ size = 24, fill = '#FFF5BA', ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" {...p}>
    <path d="M16 3.5 L19.6 11.8 L28.4 12.6 L21.7 18.4 L23.8 27.3 L16 22.6 L8.3 27.4 L10.2 18.5 L3.6 12.5 L12.5 11.7 Z" fill={fill} {...stroke} />
  </svg>
);

export const Heart = ({ size = 24, fill = '#FADADD', ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" {...p}>
    <path d="M16 27.5 C 7 21, 3.5 16.5, 4 11.5 C 4.5 7, 9.5 4.5, 13 7.3 C 14.5 8.4, 15.5 9.8, 16 11 C 16.6 9.6, 17.8 8.2, 19.3 7.2 C 23 4.8, 28 7.2, 28 12 C 28 16.8, 24.5 21.2, 16 27.5 Z" fill={fill} {...stroke} />
  </svg>
);

export const Flower = ({ size = 24, fill = '#E6E6FA', ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" {...p}>
    {[0, 72, 144, 216, 288].map((r) => (
      <ellipse key={r} cx="16" cy="9" rx="4.6" ry="6.2" fill={fill} transform={`rotate(${r} 16 16)`} {...stroke} strokeWidth={1.8} />
    ))}
    <circle cx="16" cy="16" r="3.6" fill="#FFF5BA" {...stroke} strokeWidth={1.8} />
  </svg>
);

export const Sparkle = ({ size = 24, fill = '#D6EAF8', ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" {...p}>
    <path d="M16 3 C 17 11, 21 15, 29 16 C 21 17, 17 21, 16 29 C 15 21, 11 17, 3 16 C 11 15, 15 11, 16 3 Z" fill={fill} {...stroke} />
  </svg>
);

export const Swirl = ({ size = 24, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" {...p}>
    <path d="M16 16 C 16 14, 19 14, 19 16.5 C 19 19.5, 14 20, 13 16.5 C 12 12, 18 10, 21.5 12.5 C 26 16, 23 24, 16 24 C 9 24, 6 17, 9 11" {...stroke} stroke="#B9B3EA" />
  </svg>
);

export const Cloud = ({ size = 24, fill = '#fff', ...p }: P) => (
  <svg width={size} height={size * 0.7} viewBox="0 0 40 28" {...p}>
    <path d="M10 24 C 4 24, 3 16, 9 15 C 9 9, 17 7, 19.5 12 C 22 6, 32 7, 31 14 C 37 14, 38 24, 31 24 Z" fill={fill} {...stroke} />
  </svg>
);

/** A doodled circle drawn around today's date (stroke animates in) */
export const ScribbleCircle = ({ className = '', color = '#F2A7B0' }: { className?: string; color?: string }) => {
  const ok = useMotionOK();
  return (
    <svg viewBox="0 0 60 60" className={`pointer-events-none absolute ${className}`} fill="none" aria-hidden>
      <motion.path
        d="M30 5 C 47 4, 56 17, 55 30 C 54 46, 41 56, 28 55 C 13 54, 4 43, 5 29 C 6 15, 17 6, 34 7 C 40 8, 44 10, 46 12"
        stroke={color} strokeWidth="3.2" strokeLinecap="round"
        initial={{ pathLength: ok ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeInOut' }}
      />
    </svg>
  );
};

const DOODLES = [Star, Heart, Flower, Sparkle, Swirl];
const FILLS = ['#FADADD', '#E6E6FA', '#D5F5E3', '#FFF5BA', '#D6EAF8', '#FFE5D0'];

/** A doodle that floats gently up and down */
export function FloatingDoodle({
  kind = 0, size = 22, className = '', delay = 0, fill,
}: { kind?: number; size?: number; className?: string; delay?: number; fill?: string }) {
  const ok = useMotionOK();
  const D = DOODLES[kind % DOODLES.length];
  return (
    <motion.div
      aria-hidden
      className={`pointer-events-none absolute ${className}`}
      animate={ok ? { y: [0, -6, 0], rotate: [-6, 6, -6] } : undefined}
      transition={{ duration: 4 + (kind % 3), repeat: Infinity, ease: 'easeInOut', delay }}
    >
      <D size={size} fill={fill ?? FILLS[kind % FILLS.length]} />
    </motion.div>
  );
}

/**
 * Sprinkles a handful of doodles around the edges of a container
 * (the parent must be `relative`). Seeded so each page keeps its layout.
 */
export function DoodleScatter({ seed, count = 6 }: { seed: string; count?: number }) {
  const rnd = seededRandom(seed);
  const items = Array.from({ length: count }, (_, i) => {
    // keep them near the edges so they don't cover content
    const edge = i % 4;
    const along = 4 + rnd() * 88;
    const pos =
      edge === 0 ? { top: `${-1 + rnd() * 3}%`, left: `${along}%` }
      : edge === 1 ? { top: `${along}%`, right: `${-1 + rnd() * 2}%` }
      : edge === 2 ? { bottom: `${-1 + rnd() * 3}%`, left: `${along}%` }
      : { top: `${along}%`, left: `${-1 + rnd() * 2}%` };
    return { pos, kind: Math.floor(rnd() * 5), size: 14 + rnd() * 14, delay: rnd() * 2 };
  });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-0 hidden opacity-70 sm:block">
      {items.map((d, i) => (
        <div key={i} className="absolute" style={d.pos}>
          <FloatingDoodle kind={d.kind} size={d.size} delay={d.delay} className="relative" />
        </div>
      ))}
    </div>
  );
}

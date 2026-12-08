import { useId, useMemo, type CSSProperties } from 'react';
import { pick, seededRandom, PASTEL_DEEP, PASTEL_HEX } from '@/lib/random';
import { PASTELS, type Pastel } from '@/lib/types';

export type TapePattern = 'striped' | 'dotted' | 'gingham' | 'checkered' | 'plain';
const PATTERNS: TapePattern[] = ['striped', 'dotted', 'gingham', 'checkered', 'plain'];

interface WashiTapeProps {
  /** Same seed → same tape. Use the item's id so it stays put between renders. */
  seed?: string;
  pattern?: TapePattern;
  color?: Pastel;
  width?: number;
  height?: number;
  /** Degrees. Defaults to a random -9°…9° from the seed. */
  rotate?: number;
  /** Position it with Tailwind, e.g. "-top-3 left-1/2 -translate-x-1/2" (it's absolutely positioned) */
  className?: string;
  style?: CSSProperties;
  /** Render inline instead of absolute */
  inline?: boolean;
}

/** A jagged vertical edge, like tape torn by hand */
function tornEdge(x: number, h: number, rnd: () => number, dir: 1 | -1) {
  const steps = 6;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = (h / steps) * i;
    const jag = rnd() * 3.2;
    pts.push(`${(x + dir * jag).toFixed(1)},${y.toFixed(1)}`);
  }
  return pts;
}

/**
 * A strip of semi-transparent washi tape with torn ends.
 * Patterns: striped, dotted, gingham, checkered or plain, all in the pastel palette.
 */
export function WashiTape({
  seed, pattern, color, width = 88, height = 24, rotate, className = '', style, inline,
}: WashiTapeProps) {
  const uid = useId().replace(/:/g, '');
  const fallbackSeed = useId();
  const s = seed ?? fallbackSeed;

  const cfg = useMemo(() => {
    const rnd = seededRandom(s + ':tape');
    const c = color ?? pick(PASTELS, rnd);
    const p = pattern ?? pick(PATTERNS, rnd);
    const rot = rotate ?? (rnd() * 2 - 1) * 9;
    // polygon: left torn edge top→bottom, right torn edge bottom→top
    const left = tornEdge(0, height, rnd, 1);
    const right = tornEdge(width, height, rnd, -1).reverse();
    return { c, p, rot, points: [...left, ...right].join(' ') };
  }, [s, color, pattern, rotate, width, height]);

  const base = PASTEL_HEX[cfg.c];
  const deep = PASTEL_DEEP[cfg.c];
  const pid = `tape-${uid}`;

  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`${inline ? '' : 'absolute'} pointer-events-none z-10 drop-shadow-[0_1px_1px_rgba(91,75,90,0.15)] ${className}`}
      style={{ rotate: `${cfg.rot}deg`, ...style }}
    >
      <defs>
        {cfg.p === 'striped' && (
          <pattern id={pid} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill={base} />
            <rect width="3.5" height="8" fill={deep} opacity="0.55" />
          </pattern>
        )}
        {cfg.p === 'dotted' && (
          <pattern id={pid} width="9" height="9" patternUnits="userSpaceOnUse">
            <rect width="9" height="9" fill={base} />
            <circle cx="2.5" cy="2.5" r="1.6" fill={deep} opacity="0.75" />
            <circle cx="7" cy="7" r="1.6" fill="#fff" opacity="0.8" />
          </pattern>
        )}
        {cfg.p === 'gingham' && (
          <pattern id={pid} width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#fff" />
            <rect width="10" height="5" fill={deep} opacity="0.35" />
            <rect width="5" height="10" fill={deep} opacity="0.35" />
          </pattern>
        )}
        {cfg.p === 'checkered' && (
          <pattern id={pid} width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="12" height="12" fill={base} />
            <rect width="6" height="6" fill={deep} opacity="0.5" />
            <rect x="6" y="6" width="6" height="6" fill={deep} opacity="0.5" />
          </pattern>
        )}
        {cfg.p === 'plain' && (
          <pattern id={pid} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill={base} />
            <path d="M0 6 L6 0" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
          </pattern>
        )}
      </defs>
      {/* semi-transparent like real washi */}
      <polygon points={cfg.points} fill={`url(#${pid})`} opacity="0.82" />
      {/* a faint sheen along the top */}
      <polygon points={cfg.points} fill="#fff" opacity="0.12" />
    </svg>
  );
}

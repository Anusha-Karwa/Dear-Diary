import { useMemo } from 'react';
import { seededRandom } from '@/lib/random';

/**
 * Wobbly, hand-drawn grid lines drawn over the calendar.
 * Stretches to its container (non-scaling strokes keep the pen width constant).
 */
export function HandGrid({ rows, cols = 7, seed }: { rows: number; cols?: number; seed: string }) {
  const paths = useMemo(() => {
    const rnd = seededRandom(seed);
    const j = () => (rnd() - 0.5) * 2.4; // wobble
    const W = cols * 100, H = rows * 100;
    const out: string[] = [];
    for (let r = 1; r < rows; r++) {
      const y = r * 100;
      out.push(`M ${-2 + j()} ${y + j()} C ${W * 0.33} ${y + j()}, ${W * 0.66} ${y + j()}, ${W + 2} ${y + j()}`);
    }
    for (let c = 1; c < cols; c++) {
      const x = c * 100;
      out.push(`M ${x + j()} ${-2} C ${x + j()} ${H * 0.33}, ${x + j()} ${H * 0.66}, ${x + j()} ${H + 2}`);
    }
    return { out, W, H };
  }, [rows, cols, seed]);

  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${paths.W} ${paths.H}`} preserveAspectRatio="none">
      {paths.out.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#F1D5DE" strokeWidth={1.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

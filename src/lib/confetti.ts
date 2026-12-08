import confetti from 'canvas-confetti';
import { PASTEL_DEEP, PASTEL_HEX } from './random';

const COLORS = [...Object.values(PASTEL_HEX), ...Object.values(PASTEL_DEEP)];

/** Module-level switch, kept in sync with settings by <App> */
let enabled = true;
export const setConfettiEnabled = (on: boolean) => { enabled = on; };

/** A soft pastel burst. Pass the element (or a point) it should come from. */
export function burst(origin?: HTMLElement | { x: number; y: number }, intensity: 'small' | 'big' = 'small') {
  if (!enabled) return;
  let o = { x: 0.5, y: 0.6 };
  if (origin instanceof HTMLElement) {
    const r = origin.getBoundingClientRect();
    o = { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
  } else if (origin) o = origin;
  confetti({
    particleCount: intensity === 'big' ? 140 : 40,
    spread: intensity === 'big' ? 100 : 60,
    startVelocity: intensity === 'big' ? 38 : 22,
    scalar: 0.9,
    ticks: 160,
    origin: o,
    colors: COLORS,
    shapes: ['circle', 'square'],
    disableForReducedMotion: true,
  });
}

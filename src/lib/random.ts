/**
 * Deterministic randomness: every item gets a "random" tape, color and tilt
 * derived from its id, so it looks hand-placed but doesn't jump around on re-render.
 */
import { PASTELS, type Pastel } from './types';

/** FNV-1a string hash → 32-bit unsigned int */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 PRNG seeded from a string */
export function seededRandom(seed: string) {
  let a = hashString(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T,>(arr: readonly T[], rnd: () => number): T => arr[Math.floor(rnd() * arr.length)];

/** Tilt between -max and +max degrees */
export const tiltFor = (seed: string, max = 3) => (seededRandom(seed + ':tilt')() * 2 - 1) * max;

export const pastelFor = (seed: string): Pastel => pick(PASTELS, seededRandom(seed + ':color'));

/** Hex values of the palette, for SVG fills and confetti */
export const PASTEL_HEX: Record<Pastel, string> = {
  blush: '#FADADD',
  lavender: '#E6E6FA',
  mint: '#D5F5E3',
  butter: '#FFF5BA',
  baby: '#D6EAF8',
  peach: '#FFE5D0',
};
/** Deeper accents used for stripes, dots and outlines */
export const PASTEL_DEEP: Record<Pastel, string> = {
  blush: '#F2A7B0',
  lavender: '#B9B3EA',
  mint: '#8FD9B0',
  butter: '#F5DD6B',
  baby: '#94C4EA',
  peach: '#F9B98A',
};

/** Tailwind classes per pastel (written out in full so Tailwind can see them) */
export const PASTEL_BG: Record<Pastel, string> = {
  blush: 'bg-blush',
  lavender: 'bg-lavender',
  mint: 'bg-mint',
  butter: 'bg-butter',
  baby: 'bg-baby',
  peach: 'bg-peach',
};

/** Brighter, more saturated chip colours for the white calendar */
export const PASTEL_BRIGHT: Record<Pastel, string> = {
  blush: 'bg-[#FFC6D1] border-[#F59AAD]',
  lavender: 'bg-[#DCD3FF] border-[#B3A4F5]',
  mint: 'bg-[#BDF2D3] border-[#7FD9A6]',
  butter: 'bg-[#FFEA8F] border-[#F2CF4A]',
  baby: 'bg-[#C4E4FF] border-[#8CC4F5]',
  peach: 'bg-[#FFD3B3] border-[#F7AE78]',
};

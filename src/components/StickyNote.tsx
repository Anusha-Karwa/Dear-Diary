import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { pastelFor, tiltFor, PASTEL_BG } from '@/lib/random';
import type { Pastel } from '@/lib/types';
import { WashiTape } from './WashiTape';

interface StickyNoteProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  seed: string;
  color?: Pastel;
  children: ReactNode;
  size?: 'tiny' | 'sm' | 'md';
  className?: string;
  tape?: boolean;
}

/** A pastel sticky note in Patrick Hand, taped on at a little tilt. */
export function StickyNote({ seed, color, children, size = 'md', className = '', tape = true, ...rest }: StickyNoteProps) {
  const c = color ?? pastelFor(seed);
  const tilt = tiltFor(seed, size === 'tiny' ? 2 : 3);
  const pad = size === 'tiny' ? 'px-1 py-0.5 text-[11px] leading-tight' : size === 'sm' ? 'px-3 py-2 text-base' : 'px-4 py-4 text-lg';
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, rotate: tilt * 3 }}
      animate={{ opacity: 1, scale: 1, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className={`relative font-sticky text-ink shadow-note ${PASTEL_BG[c]} ${size === 'tiny' ? 'rounded-[3px]' : 'rounded-[4px_14px_6px_10px]'} ${pad} ${className}`}
      {...rest}
    >
      {tape && size !== 'tiny' && <WashiTape seed={seed} width={size === 'sm' ? 46 : 60} height={size === 'sm' ? 15 : 18} className="-top-2 left-1/2 -translate-x-1/2" />}
      {children}
    </motion.div>
  );
}

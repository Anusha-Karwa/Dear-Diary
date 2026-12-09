import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { tiltFor } from '@/lib/random';
import { WashiTape, type TapePattern } from './WashiTape';
import type { Pastel } from '@/lib/types';

interface TapedCardProps extends Omit<HTMLMotionProps<'div'>, 'children' | 'title'> {
  /** Stable seed (item id or widget name) → stable tape + tilt */
  seed: string;
  children: ReactNode;
  title?: ReactNode;
  /** Where the tape goes */
  tape?: 'top' | 'corners' | 'none';
  tapePattern?: TapePattern;
  tapeColor?: Pastel;
  /** Max tilt in degrees (default 3, i.e. -3°…3°) */
  maxTilt?: number;
  /** Delay for the bounce-in, for staggering */
  index?: number;
  className?: string;
  /** Wiggle on hover (default true) */
  wiggle?: boolean;
  /** Tighter padding and a smaller title (Home widgets) */
  dense?: boolean;
}

/**
 * A paper card held on with washi tape, placed at a small random tilt.
 * Bounces in on mount and wiggles on hover.
 */
export function TapedCard({
  seed, children, title, tape = 'top', tapePattern, tapeColor, maxTilt = 3, index = 0,
  className = '', wiggle = true, dense = false, ...rest
}: TapedCardProps) {
  const tilt = tiltFor(seed, maxTilt);
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.94, rotate: tilt * 2 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 260, damping: 18, delay: index * 0.07 }}
      whileHover={wiggle ? { rotate: [tilt, tilt - 1.2, tilt + 1.2, tilt], transition: { duration: 0.45 } } : undefined}
      className={`paper-card ${dense ? 'p-3 pt-5 sm:p-4 sm:pt-5' : 'p-4 pt-6 sm:p-5 sm:pt-7'} ${className}`}
      {...rest}
    >
      {tape === 'top' && (
        <WashiTape seed={seed} pattern={tapePattern} color={tapeColor} className="-top-3 left-1/2 -translate-x-1/2" width={96} />
      )}
      {tape === 'corners' && (
        <>
          <WashiTape seed={seed + 'a'} pattern={tapePattern} color={tapeColor} rotate={-38} width={64} height={20} className="-left-4 -top-1" />
          <WashiTape seed={seed + 'b'} pattern={tapePattern} color={tapeColor} rotate={38} width={64} height={20} className="-right-4 -top-1" />
        </>
      )}
      {title && <h2 className={`leading-none ${dense ? 'mb-1.5 text-2xl' : 'mb-2 text-[1.7rem]'}`}>{title}</h2>}
      {children}
    </motion.div>
  );
}

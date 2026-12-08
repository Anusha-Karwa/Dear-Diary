import { motion } from 'framer-motion';
import { tiltFor } from '@/lib/random';
import { WashiTape } from './WashiTape';

interface PolaroidProps {
  seed: string;
  src: string;
  caption?: string;
  alt?: string;
  onClick?: () => void;
  className?: string;
  credit?: React.ReactNode;
}

/** A photo in a polaroid frame held on with tape. */
export function Polaroid({ seed, src, caption, alt = '', onClick, className = '', credit }: PolaroidProps) {
  const tilt = tiltFor(seed, 3);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 16, rotate: tilt * 2 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ scale: 1.03, rotate: 0, zIndex: 5 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className={`relative bg-white p-2 pb-3 shadow-note ${onClick ? 'cursor-pointer' : ''} ${className}`}
      onClick={onClick}
    >
      <WashiTape seed={seed} width={62} height={18} className="-top-2.5 left-1/2 -translate-x-1/2" />
      <img src={src} alt={alt} loading="lazy" className="block aspect-square w-full bg-paper-shade object-cover" />
      {(caption || credit) && (
        <figcaption className="mt-2 text-center font-sticky text-base leading-tight text-ink">
          {caption}
          {credit && <div className="mt-0.5 font-ui text-[10px] text-ink-soft">{credit}</div>}
        </figcaption>
      )}
    </motion.figure>
  );
}

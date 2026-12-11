import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Sparkle } from './Doodles';

/** Big handwritten page title with a scribbled underline and an optional subtitle. */
export function PageHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <header className="relative mb-4 flex shrink-0 flex-wrap items-end justify-between gap-3 pr-[7.5rem] md:pr-0">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -8, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          className="relative inline-block text-4xl leading-none sm:text-5xl"
        >
          <span className="scribble-underline">{title}</span>
          <Sparkle size={22} className="absolute -right-7 -top-2" />
        </motion.h1>
        {subtitle && <p className="mt-1 font-gaegu text-base text-ink-soft">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

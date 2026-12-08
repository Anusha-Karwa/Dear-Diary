import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { Sparkle } from './Doodles';

/** Big handwritten page title with a scribbled underline and an optional subtitle. */
export function PageHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <header className="relative mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -8, rotate: -2 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          className="relative inline-block text-5xl leading-none sm:text-6xl"
        >
          <span className="scribble-underline">{title}</span>
          <Sparkle size={22} className="absolute -right-7 -top-2" />
        </motion.h1>
        {subtitle && <p className="mt-2 font-gaegu text-lg text-ink-soft">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

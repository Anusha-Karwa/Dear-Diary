import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

/**
 * Each page slides in like a turned page. Wrap every route's content in this.
 * `fit`: the page fills exactly the screen (title stays, the page's own lists scroll inside).
 */
export function PageTransition({ children, fit }: { children: ReactNode; fit?: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 28, rotate: 0.6 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      exit={{ opacity: 0, x: -28, rotate: -0.6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      style={{ transformOrigin: 'left center' }}
      className={fit ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      {children}
    </motion.div>
  );
}

/** The part of a fitted page that may move when its content is longer than the screen (no scrollbar shown) */
export function PageBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${className}`}>{children}</div>;
}

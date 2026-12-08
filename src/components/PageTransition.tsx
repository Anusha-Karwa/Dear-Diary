import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

/** Each page slides in like a turned page. Wrap every route's content in this. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 28, rotate: 0.6 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      exit={{ opacity: 0, x: -28, rotate: -0.6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      style={{ transformOrigin: 'left center' }}
    >
      {children}
    </motion.div>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { WashiTape } from './WashiTape';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** Cap the height (default 85dvh) */
  maxHeight?: string;
}

/**
 * Slides up from the bottom on phones; a centred taped sheet on desktop.
 * Used for the day panel, sticker drawer, voice confirmation, forms...
 */
export function BottomSheet({ open, onClose, title, children, maxHeight = '85dvh' }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Portal to <body>: a transformed ancestor (page transitions, tilted cards) would otherwise break position: fixed
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
          <motion.div
            className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog" aria-modal="true"
            className="paper-card relative w-full overflow-y-auto rounded-b-none px-5 pb-8 pt-8 md:mx-4 md:max-w-lg md:rounded-[22px] pb-safe"
            style={{ maxHeight }}
            initial={{ y: '100%', rotate: 0 }}
            animate={{ y: 0, rotate: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120) onClose(); }}
          >
            <div className="absolute left-1/2 top-2.5 h-1.5 w-12 -translate-x-1/2 rounded-full bg-ink/15 md:hidden" />
            <WashiTape seed="sheet" width={110} className="-top-3 left-8 hidden md:block" />
            {title && <h2 className="mb-3 text-3xl">{title}</h2>}
            <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-xl text-ink-soft hover:bg-ink/5">×</button>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

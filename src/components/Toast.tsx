import { AnimatePresence, motion } from 'framer-motion';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { WashiTape } from './WashiTape';

interface ToastMsg { id: number; text: string; action?: { label: string; onClick: () => void } }
type ToastFn = (text: string, action?: ToastMsg['action']) => void;

const ToastCtx = createContext<ToastFn>(() => {});

/** `const toast = useToast(); toast('3 tasks moved to tomorrow 🌙')` */
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const toast = useCallback<ToastFn>((text, action) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-3 px-4 md:bottom-8"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: 30, opacity: 0, rotate: -4, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, rotate: -1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              className="pointer-events-auto relative flex items-center gap-3 rounded-xl bg-butter px-5 py-3 font-sticky text-lg shadow-lift"
            >
              <WashiTape seed={String(t.id)} className="-top-3 left-1/2 -translate-x-1/2" width={64} />
              <span>{t.text}</span>
              {t.action && (
                <button className="rounded-full bg-white/70 px-3 py-0.5 font-round text-sm" onClick={t.action.onClick}>
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

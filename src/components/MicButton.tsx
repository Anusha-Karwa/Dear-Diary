import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useMotionOK } from '@/hooks/useMotion';
import { StickyNote } from './StickyNote';

/**
 * Floating mic, bottom-right on every page.
 * Stage 1: the button, its pulsing "listening" glow and the speech bubble.
 * Stage 8 wires it to the Web Speech API + chrono-node intent parser.
 */
export function MicButton() {
  const [listening, setListening] = useState(false);
  const ok = useMotionOK();

  // Placeholder: stop "listening" after a few seconds
  useEffect(() => {
    if (!listening) return;
    const t = setTimeout(() => setListening(false), 4500);
    return () => clearTimeout(t);
  }, [listening]);

  return (
    <div className="fixed bottom-[5.5rem] right-4 z-40 md:bottom-8 md:right-8">
      <AnimatePresence>
        {listening && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            className="absolute bottom-20 right-0 w-56"
          >
            <StickyNote seed="mic-bubble" color="butter" size="sm">
              I'm all ears… 👂<br />
              <span className="text-sm text-ink-soft">(voice magic gets wired up in stage 8 ✿)</span>
            </StickyNote>
          </motion.div>
        )}
      </AnimatePresence>

      {/* pulsing glow rings while listening */}
      {listening && ok && [0, 0.6].map((d) => (
        <motion.span
          key={d}
          aria-hidden
          className="absolute inset-0 rounded-full bg-blush-deep"
          initial={{ scale: 1, opacity: 0.55 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 1.4, repeat: Infinity, delay: d, ease: 'easeOut' }}
        />
      ))}

      <motion.button
        type="button"
        aria-label={listening ? 'Stop listening' : 'Speak to your planner'}
        aria-pressed={listening}
        onClick={() => setListening((l) => !l)}
        whileHover={{ rotate: [0, -8, 8, 0], transition: { duration: 0.4 } }}
        whileTap={{ scale: 0.9 }}
        animate={listening ? { boxShadow: '0 0 0 6px rgba(242,167,176,.35), 0 0 28px 8px rgba(242,167,176,.55)' } : { boxShadow: '0 10px 22px -8px rgba(91,75,90,.45)' }}
        className={`relative grid h-16 w-16 place-items-center rounded-full border-[2.5px] border-ink/80 text-3xl ${listening ? 'bg-blush' : 'bg-lavender'}`}
      >
        <span aria-hidden>🎙️</span>
      </motion.button>
    </div>
  );
}

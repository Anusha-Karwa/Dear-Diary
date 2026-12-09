import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useMotionOK } from '@/hooks/useMotion';
import { parseCommand, type VoiceCommand } from '@/lib/intent';
import { useSpeechRecognition } from '@/lib/voice';
import { StickyNote } from './StickyNote';
import { VoiceConfirm } from './voice/VoiceConfirm';

const EXAMPLES = ['“Remind me to call mom next Friday at 5pm”', '“Brain dump: learn pottery”', '“Riya’s birthday is on 12 March”', '“I’m grateful for sunny mornings”', '“Countdown to Goa trip on 12 February”'];

/**
 * Floating mic on every page. Tap, talk, and it works out what you meant
 * (reminder, to-do, event, note, birthday, gratitude, cycle, countdown, moodboard…),
 * then shows a card to check before anything is saved.
 */
export function MicButton() {
  const sr = useSpeechRecognition({ continuous: false });
  const [bubble, setBubble] = useState<'off' | 'listen' | 'type'>('off');
  const [typed, setTyped] = useState('');
  const [command, setCommand] = useState<VoiceCommand | null>(null);
  const [example, setExample] = useState(0);
  const wasListening = useRef(false);
  const ok = useMotionOK();

  // when listening stops by itself, read what was said
  useEffect(() => {
    if (wasListening.current && !sr.listening) {
      const said = sr.transcript.trim();
      if (said) { setCommand(parseCommand(said)); setBubble('off'); sr.reset(); }
    }
    wasListening.current = sr.listening;
  }, [sr.listening, sr.transcript, sr.reset]);

  useEffect(() => {
    if (bubble === 'off') return;
    const t = setInterval(() => setExample((e) => (e + 1) % EXAMPLES.length), 2600);
    return () => clearInterval(t);
  }, [bubble]);

  const tap = () => {
    if (sr.listening) { sr.stop(); return; }
    if (!sr.supported) { setBubble(bubble === 'type' ? 'off' : 'type'); return; }
    sr.reset();
    setBubble('listen');
    sr.start();
  };

  const submitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    setCommand(parseCommand(typed));
    setTyped(''); setBubble('off');
  };

  return (
    <>
      {/* phones: centred in the tab bar · bigger screens: floating bottom-right */}
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.45rem)] left-1/2 z-40 -translate-x-1/2 md:bottom-8 md:left-auto md:right-8 md:translate-x-0">
        <AnimatePresence>
          {bubble !== 'off' && (
            <motion.div key="bubble" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-[4.5rem] left-1/2 w-[min(18rem,calc(100vw-2rem))] -ml-[min(9rem,calc(50vw-1rem))] md:bottom-20 md:left-auto md:right-0 md:ml-0">
              <StickyNote seed="mic-bubble" color="butter" size="sm">
                {bubble === 'listen' ? (
                  <div aria-live="polite">
                    <p>{sr.listening ? 'I’m listening… 👂' : sr.error ? '' : 'one sec…'}</p>
                    {(sr.transcript || sr.interim) && <p className="mt-1 text-ink">“{sr.transcript} <span className="text-ink-soft">{sr.interim}</span>”</p>}
                    {!sr.transcript && !sr.interim && !sr.error && <p className="mt-1 text-sm text-ink-soft">try {EXAMPLES[example]}</p>}
                    {sr.error && <p className="mt-1 text-sm">{sr.error}</p>}
                    <button className="mt-1 text-sm underline decoration-dotted" onClick={() => { sr.stop(); setBubble('type'); }}>⌨️ type instead</button>
                  </div>
                ) : (
                  <form onSubmit={submitTyped}>
                    <p className="text-sm">{sr.supported ? 'Type it instead ✍️' : 'Voice isn’t supported in this browser, so type it instead ✍️'}</p>
                    <input autoFocus className="mt-1 w-full rounded-lg bg-white/80 px-2 py-1 font-sticky text-lg outline-none" value={typed}
                      onChange={(e) => setTyped(e.target.value)} placeholder={EXAMPLES[example].replace(/[“”]/g, '')} aria-label="Type a command" />
                    <div className="mt-1 flex justify-end gap-2 text-sm">
                      <button type="button" className="underline decoration-dotted" onClick={() => setBubble('off')}>close</button>
                      <button className="rounded-full bg-white/80 px-3">go ✿</button>
                    </div>
                  </form>
                )}
              </StickyNote>
            </motion.div>
          )}
        </AnimatePresence>

        {/* pulsing glow while listening */}
        {sr.listening && ok && [0, 0.6].map((d) => (
          <motion.span key={d} aria-hidden className="absolute inset-0 rounded-full bg-blush-deep"
            initial={{ scale: 1, opacity: 0.55 }} animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 1.4, repeat: Infinity, delay: d, ease: 'easeOut' }} />
        ))}

        <motion.button
          type="button"
          aria-label={sr.listening ? 'Stop listening' : 'Speak to your planner'}
          aria-pressed={sr.listening}
          onClick={tap}
          onContextMenu={(e) => { e.preventDefault(); setBubble('type'); }}
          whileHover={{ rotate: [0, -8, 8, 0], transition: { duration: 0.4 } }}
          whileTap={{ scale: 0.9 }}
          animate={sr.listening ? { boxShadow: '0 0 0 6px rgba(242,167,176,.35), 0 0 28px 8px rgba(242,167,176,.55)' } : { boxShadow: '0 10px 22px -8px rgba(91,75,90,.45)' }}
          className={`relative grid h-14 w-14 place-items-center rounded-full border-[2.5px] border-ink/80 text-2xl md:h-16 md:w-16 md:text-3xl ${sr.listening ? 'bg-blush' : 'bg-lavender'}`}
        >
          <span aria-hidden>🎙️</span>
        </motion.button>
      </div>
      <VoiceConfirm command={command} onClose={() => setCommand(null)} />
    </>
  );
}

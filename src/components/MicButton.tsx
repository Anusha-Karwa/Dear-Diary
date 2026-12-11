import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMotionOK } from '@/hooks/useMotion';
import { understand, type Understood } from '@/lib/assistant';
import { useSpeechRecognition } from '@/lib/voice';
import { StickyNote } from './StickyNote';
import { VoiceConfirm } from './voice/VoiceConfirm';

const EXAMPLES = ['“Remind me to call mom next Friday at 5pm”', '“Write a note: today was so cozy”', '“Add my dad’s birthday on 23rd July”', '“I’m grateful for sunny mornings”', '“Countdown to Goa trip on 12 February”'];

/**
 * The planner's assistant. Tap, talk (or type), and Gemini works out what you meant,
 * then shows cards to check before anything is saved.
 * - variant "sidebar": a full-width button in the desktop sidebar, lined up with the menu
 * - variant "tab": a tab-sized mic in the middle of the phone tab bar
 */
export function MicButton({ variant }: { variant: 'sidebar' | 'tab' }) {
  const sr = useSpeechRecognition({ continuous: true, silenceMs: 2000 });
  const [bubble, setBubble] = useState<'off' | 'listen' | 'type'>('off');
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<Understood | null>(null);
  const [thinking, setThinking] = useState<string | null>(null);
  const [example, setExample] = useState(0);
  const [heardNothing, setHeardNothing] = useState(false);
  const wasListening = useRef(false);
  const ok = useMotionOK();

  // when listening stops (by itself after a pause, or you tap), read everything that was said
  useEffect(() => {
    if (wasListening.current && !sr.listening) {
      const said = sr.transcript.trim();
      if (said) { setBubble('off'); sr.reset(); void ask(said); }
      else if (!sr.error) setHeardNothing(true);
    }
    wasListening.current = sr.listening;
  }, [sr.listening, sr.transcript]); // runs when listening stops; ask/reset are stable enough here

  useEffect(() => {
    if (bubble === 'off') return;
    const t = setInterval(() => setExample((e) => (e + 1) % EXAMPLES.length), 2600);
    return () => clearInterval(t);
  }, [bubble]);

  const ask = async (said: string) => {
    setThinking(said);
    try { setResult(await understand(said)); } finally { setThinking(null); }
  };

  const tap = () => {
    if (sr.listening) { sr.stop(); return; }
    if (!sr.supported) { setBubble(bubble === 'type' ? 'off' : 'type'); return; }
    sr.reset(); setHeardNothing(false);
    setBubble('listen');
    sr.start();
  };

  const submitTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    const said = typed;
    setTyped(''); setBubble('off');
    void ask(said);
  };

  const listening = sr.listening;
  // where the bubble appears: to the right of the sidebar, or above the tab bar
  const bubbleAt = variant === 'sidebar'
    ? 'fixed bottom-6 left-[11.75rem] z-50 w-80'
    : 'fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-50';

  return (
    <>
      {/* bubbles render at the top of the page, so the sidebar/tab bar can't trap them under the calendar */}
      {createPortal(<AnimatePresence>
        {thinking && (
          <motion.div key="thinking" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={bubbleAt}>
            <StickyNote seed="mic-think" color="lavender" size="sm" tape={false}>
              <p role="status" className="font-round font-semibold">✨ thinking…</p>
              <p className="mt-1 text-ink-soft">“{thinking}”</p>
            </StickyNote>
          </motion.div>
        )}
        {bubble !== 'off' && !thinking && (
          <motion.div key="bubble" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className={bubbleAt}>
            <StickyNote seed="mic-bubble" color="butter" size="sm" tape={false}>
              {bubble === 'listen' ? (
                <div aria-live="polite">
                  <p className="font-round font-semibold">{listening ? '🎙️ Listening… pause when you’re done' : heardNothing ? 'I didn’t hear anything 🙉' : '…'}</p>
                  {(sr.transcript || sr.interim) && <p className="mt-1 text-lg text-ink">“{sr.transcript} <span className="text-ink-soft">{sr.interim}</span>”</p>}
                  {!sr.transcript && !sr.interim && !sr.error && <p className="mt-1 text-ink-soft">try {EXAMPLES[example]}</p>}
                  {sr.error && <p className="mt-1">{sr.error}</p>}
                  <div className="mt-2 flex gap-3 font-round text-sm">
                    {heardNothing && <button className="rounded-full bg-white/80 px-3 py-0.5" onClick={tap}>try again</button>}
                    <button className="underline decoration-dotted" onClick={() => { sr.stop(); setBubble('type'); }}>⌨️ type instead</button>
                    <button className="ml-auto underline decoration-dotted" onClick={() => { sr.stop(); sr.reset(); setBubble('off'); }}>close</button>
                  </div>
                </div>
              ) : (
                <form onSubmit={submitTyped}>
                  <p className="font-round text-sm font-semibold">{sr.supported ? 'Type it ✍️' : 'Voice isn’t supported in this browser, so type it ✍️'}</p>
                  <input autoFocus className="mt-1 w-full rounded-lg bg-white/90 px-2 py-1.5 font-sticky text-lg outline-none" value={typed}
                    onChange={(e) => setTyped(e.target.value)} placeholder={EXAMPLES[example].replace(/[“”]/g, '')} aria-label="Type a command" />
                  <div className="mt-2 flex justify-end gap-3 font-round text-sm">
                    <button type="button" className="underline decoration-dotted" onClick={() => setBubble('off')}>close</button>
                    <button className="rounded-full bg-white/90 px-3">go ✿</button>
                  </div>
                </form>
              )}
            </StickyNote>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {variant === 'sidebar' ? (
        <motion.button
          type="button" onClick={tap} whileTap={{ scale: 0.97 }}
          onContextMenu={(e) => { e.preventDefault(); setBubble('type'); }}
          aria-label={listening ? 'Stop listening' : 'Speak to your planner'} aria-pressed={listening}
          animate={listening && ok ? { boxShadow: ['0 0 0 0 rgba(240,86,122,.5)', '0 0 0 8px rgba(240,86,122,0)'] } : { boxShadow: '0 2px 8px -2px rgba(91,75,90,.25)' }}
          transition={listening ? { duration: 1.2, repeat: Infinity } : {}}
          className={`flex w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5 font-round text-[0.95rem] font-semibold ${
            listening ? 'border-[#F0567A] bg-[#FFE3EA] text-[#C93C60]' : 'border-[#B9B3EA] bg-[#F1EDFF] text-[#5B4B8A]'
          }`}
        >
          <span className="text-lg">🎙️</span>
          <span className="leading-tight">{listening ? 'Listening… tap to finish' : 'Speak or type'}</span>
        </motion.button>
      ) : (
        <button type="button" onClick={tap} onContextMenu={(e) => { e.preventDefault(); setBubble('type'); }}
          aria-label={listening ? 'Stop listening' : 'Speak to your planner'} aria-pressed={listening}
          className="flex w-full flex-col items-center gap-0.5 py-2">
          <span className="relative grid h-9 w-9 place-items-center">
            {listening && ok && [0, 0.6].map((d) => (
              <motion.span key={d} aria-hidden className="absolute inset-0 rounded-full bg-[#F0567A]"
                initial={{ scale: 1, opacity: 0.5 }} animate={{ scale: 1.9, opacity: 0 }}
                transition={{ duration: 1.3, repeat: Infinity, delay: d, ease: 'easeOut' }} />
            ))}
            <span className={`relative grid h-9 w-9 place-items-center rounded-full border-2 text-lg ${listening ? 'border-[#F0567A] bg-[#FFE3EA]' : 'border-[#B9B3EA] bg-[#F1EDFF]'}`}>🎙️</span>
          </span>
          <span className={`font-round text-[9.5px] ${listening ? 'font-semibold text-[#C93C60]' : 'text-ink-soft'}`}>{listening ? 'listening' : 'Ask'}</span>
        </button>
      )}
      <VoiceConfirm result={result} onClose={() => setResult(null)} />
    </>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { BottomSheet } from '@/components/BottomSheet';
import { Cloud, Sparkle, Star } from '@/components/Doodles';
import { useToast } from '@/components/Toast';
import { useMotionOK } from '@/hooks/useMotion';
import { ApiError, moodboardAI } from '@/lib/ai';
import { burst } from '@/lib/confetti';
import { moodboard } from '@/lib/store';
import type { BucketItem, MoodboardItem, MoodboardMeta } from '@/lib/types';
import { useSpeechRecognition } from '@/lib/voice';

const EXAMPLE = 'I want a Goa trip: sunset beach photos in flowy white dresses, cafe hopping in Assagao, a scooter ride, film-camera vibes…';

/** "🎙️ Talk to create moodboard": speak (or type), then the AI builds or adds to the board. */
export function TalkSheet({ open, onClose, item, meta, images, initialText, autoGo }: {
  open: boolean; onClose: () => void; item: BucketItem; meta?: MoodboardMeta; images: MoodboardItem[];
  /** words already spoken to the floating mic */
  initialText?: string;
  /** dream it up straight away (coming from the mic) */
  autoGo?: boolean;
}) {
  const sr = useSpeechRecognition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const hasBoard = !!meta && (meta.palette.length > 0 || meta.shotIdeas.length > 0 || images.length > 0);
  const text = (sr.transcript + (sr.interim ? ` ${sr.interim}` : '')).trim();

  // fresh start each time the sheet opens (sr's functions are stable)
  useEffect(() => { if (!open) { sr.stop(); sr.reset(); setError(null); } }, [open, sr.stop, sr.reset]);

  // arriving from the floating mic: fill in what was said and start dreaming once
  const started = useRef(false);
  useEffect(() => {
    if (!open || !initialText || !autoGo || started.current) return;
    started.current = true;
    sr.setTranscript(initialText);
    void go(initialText);
  }, [open, initialText, autoGo]); // `go` reads the latest board on each render; we only want this once

  const go = async (override?: string) => {
    sr.stop();
    const said = override ?? text;
    if (!said) return;
    setBusy(true); setError(null);
    const mode = hasBoard ? 'add' : 'create';
    try {
      const r = await moodboardAI({
        mode, dream: item.title, transcripts: [...(meta?.transcripts ?? []), said],
        current: meta ? { title: meta.title, palette: meta.palette, shotIdeas: meta.shotIdeas, outfitIdeas: meta.outfitIdeas, places: meta.places } : undefined,
        excludeImageIds: images.map((i) => i.externalId).filter(Boolean) as string[],
      });
      await moodboard.applyAI(item.id, r, mode, undefined, said);
      r.warnings.forEach((w) => toast(w));
      burst(undefined, 'big');
      toast(mode === 'create' ? 'Your board is ready ✨' : 'Added to your board ✨');
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet open={open} onClose={() => !busy && onClose()} title={hasBoard ? 'Tell me more ☁️' : 'Describe your dream ☁️'}>
      {busy ? <Dreaming /> : (
        <div className="space-y-4">
          <p className="font-gaegu text-lg text-ink-soft">
            {hasBoard ? 'What else do you imagine? I’ll add it to the board.' : 'Close your eyes and tell me what you imagine. Places, colours, outfits, the vibe.'}
          </p>
          <div className="flex justify-center">
            <MicBig listening={sr.listening} onClick={() => (sr.listening ? sr.stop() : sr.start())} disabled={!sr.supported} />
          </div>
          <p className="text-center font-round text-sm text-ink-soft" aria-live="polite">
            {!sr.supported ? 'Voice isn’t supported in this browser. Type it instead ✍️' : sr.listening ? 'listening… tap to stop' : 'tap the mic and start talking'}
          </p>
          {sr.error && <p className="rounded-xl bg-blush/60 px-3 py-2 text-sm">{sr.error}</p>}
          <textarea
            className="input min-h-[110px] font-sticky text-lg"
            placeholder={EXAMPLE}
            value={text}
            onChange={(e) => sr.setTranscript(e.target.value)}
            readOnly={sr.listening}
            aria-label="Your description"
          />
          {error && <p className="rounded-xl bg-blush/70 px-3 py-2 text-sm" role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            {text && <button className="btn-ghost" onClick={sr.reset}>clear</button>}
            <motion.button whileTap={{ scale: 0.95 }} className="btn-primary" disabled={!text} onClick={() => go()}>
              {hasBoard ? 'Add to my board ✨' : 'Dream it up ✨'}
            </motion.button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

/** Big mic with a pulsing glow while listening */
export function MicBig({ listening, onClick, disabled }: { listening: boolean; onClick: () => void; disabled?: boolean }) {
  const ok = useMotionOK();
  return (
    <div className="relative grid h-24 w-24 place-items-center">
      {listening && ok && [0, 0.5, 1].map((d) => (
        <motion.span key={d} className="absolute inset-0 rounded-full bg-blush-deep" initial={{ scale: 1, opacity: 0.5 }} animate={{ scale: 1.8, opacity: 0 }}
          transition={{ duration: 1.5, repeat: Infinity, delay: d, ease: 'easeOut' }} />
      ))}
      <motion.button
        type="button" onClick={onClick} disabled={disabled} whileTap={{ scale: 0.9 }}
        aria-label={listening ? 'Stop listening' : 'Start talking'} aria-pressed={listening}
        className={`relative grid h-24 w-24 place-items-center rounded-full border-[3px] border-ink/80 text-4xl shadow-lift disabled:opacity-40 ${listening ? 'bg-blush' : 'bg-lavender'}`}
      >🎙️</motion.button>
    </div>
  );
}

const LINES = ['picking your colours 🎨', 'finding the perfect photos 📷', 'planning your shots ✨', 'choosing outfits 👗', 'scouting places 📍'];

/** "dreaming up your board… ☁️" */
export function Dreaming({ small }: { small?: boolean }) {
  const [i, setI] = useState(0);
  const ok = useMotionOK();
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % LINES.length), 1800); return () => clearInterval(t); }, []);
  return (
    <div className={`relative flex flex-col items-center justify-center text-center ${small ? 'py-6' : 'py-12'}`} role="status">
      <div className="relative h-24 w-48">
        {[{ x: 10, s: 64, d: 0 }, { x: 90, s: 52, d: 0.6 }, { x: 50, s: 80, d: 1.1 }].map((c, k) => (
          <motion.div key={k} className="absolute" style={{ left: c.x, top: k * 10 }}
            animate={ok ? { x: [0, 12, 0], y: [0, -6, 0] } : undefined} transition={{ duration: 3 + k, repeat: Infinity, delay: c.d, ease: 'easeInOut' }}>
            <Cloud size={c.s} fill={['#fff', '#E6E6FA', '#FADADD'][k]} />
          </motion.div>
        ))}
        <motion.div className="absolute right-2 top-0" animate={ok ? { rotate: 360 } : undefined} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}><Sparkle size={20} /></motion.div>
        <Star size={14} className="absolute bottom-0 left-2" />
      </div>
      <p className="mt-3 font-hand text-3xl">dreaming up your board… ☁️</p>
      <AnimatePresence mode="wait">
        <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="font-gaegu text-lg text-ink-soft">{LINES[i]}</motion.p>
      </AnimatePresence>
    </div>
  );
}

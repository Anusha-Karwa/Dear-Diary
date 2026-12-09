import { motion, useAnimationControls } from 'framer-motion';
import { useEffect, useState } from 'react';

/** 4 dots + a number pad. Calls onComplete with the 4 digits; return false to shake & clear. */
export function PinPad({ title, onComplete, hint }: { title: string; hint?: string; onComplete: (pin: string) => Promise<boolean> | boolean }) {
  const [pin, setPin] = useState('');
  const shake = useAnimationControls();

  useEffect(() => {
    if (pin.length !== 4) return;
    Promise.resolve(onComplete(pin)).then((ok) => {
      if (!ok) shake.start({ x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.4 } }).then(() => setPin(''));
      else setPin('');
    });
  }, [pin]); // runs once per completed PIN; onComplete/shake are stable enough here

  // typing on a keyboard works too
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 4 ? p + e.key : p));
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const press = (d: string) => setPin((p) => (p.length < 4 ? p + d : p));
  return (
    <div className="flex flex-col items-center">
      <p className="font-hand text-3xl">{title}</p>
      {hint && <p className="mt-1 font-gaegu text-ink-soft">{hint}</p>}
      <motion.div animate={shake} className="my-5 flex gap-4" aria-label={`${pin.length} of 4 digits entered`} role="status">
        {[0, 1, 2, 3].map((i) => (
          <motion.span key={i} animate={{ scale: i < pin.length ? 1.15 : 1 }}
            className={`h-4 w-4 rounded-full border-2 border-ink/60 ${i < pin.length ? 'bg-blush-deep' : 'bg-white'}`} />
        ))}
      </motion.div>
      <div className="grid grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) => k === '' ? <span key="blank" /> : (
          <motion.button key={k} whileTap={{ scale: 0.88 }} type="button"
            onClick={() => (k === '⌫' ? setPin((p) => p.slice(0, -1)) : press(k))}
            aria-label={k === '⌫' ? 'Delete' : k}
            className="grid h-16 w-16 place-items-center rounded-full bg-white/80 font-round text-2xl shadow-note hover:bg-blush/60">{k}</motion.button>
        ))}
      </div>
    </div>
  );
}

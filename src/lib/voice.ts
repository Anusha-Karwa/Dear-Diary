/**
 * Speech-to-text with the browser's Web Speech API (SpeechRecognition / webkitSpeechRecognition).
 * Works in Chrome, Edge and Safari; Firefox has no support, so callers show a typing fallback.
 * Stage 8 builds the global mic + intent parsing on top of this.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

// Minimal typings (not in TypeScript's DOM lib everywhere)
interface SRResult { 0: { transcript: string }; isFinal: boolean; length: number }
interface SREvent { resultIndex: number; results: ArrayLike<SRResult> }
interface SR {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type SRCtor = new () => SR;

export function getRecognition(): SRCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
export const speechSupported = () => typeof window !== 'undefined' && !!getRecognition();

const FRIENDLY: Record<string, string> = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings 🎙️',
  'service-not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings 🎙️',
  'no-speech': 'I didn’t hear anything. Try again a little closer to the mic?',
  'audio-capture': 'No microphone found.',
  network: 'Speech recognition needs an internet connection.',
};

/**
 * `transcript` = finalised text so far, `interim` = words still being recognised.
 * Each start() continues after the existing transcript, so you can pause and resume.
 */
export function useSpeechRecognition({ lang = navigator.language || 'en-IN', continuous = true }: { lang?: string; continuous?: boolean } = {}) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<SR | null>(null);

  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor) { setError('Voice input isn’t supported in this browser. You can type instead ✍️'); return; }
    setError(null);
    const r = new Ctor();
    r.lang = lang;
    r.continuous = continuous; // false: stops by itself after a pause
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = '';
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else live += res[0].transcript;
      }
      if (finalText) setTranscript((t) => `${t} ${finalText}`.replace(/\s+/g, ' ').trim());
      setInterim(live);
    };
    r.onerror = (e) => { if (e.error !== 'aborted') setError(FRIENDLY[e.error] ?? 'Voice input stopped unexpectedly.'); };
    r.onend = () => { setListening(false); setInterim(''); };
    rec.current = r;
    try { r.start(); setListening(true); } catch { setError('Couldn’t start the microphone.'); }
  }, [lang, continuous]);

  const stop = useCallback(() => rec.current?.stop(), []);
  const reset = useCallback(() => { setTranscript(''); setInterim(''); setError(null); }, []);

  return { supported: speechSupported(), listening, transcript, setTranscript, interim, error, start, stop, reset };
}

import { useEffect, useRef } from 'react';

/** Returns a function that calls `fn` once things go quiet for `ms`. Flushes on unmount. */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, ms = 600) {
  const t = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef(fn);
  const pending = useRef<A | null>(null);
  latest.current = fn;
  useEffect(() => () => {
    clearTimeout(t.current);
    if (pending.current) latest.current(...pending.current); // don't lose the last keystrokes
  }, []);
  return (...args: A) => {
    pending.current = args;
    clearTimeout(t.current);
    t.current = setTimeout(() => { pending.current = null; latest.current(...args); }, ms);
  };
}

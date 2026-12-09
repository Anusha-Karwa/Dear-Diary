import { useSyncExternalStore } from 'react';

/** true while the CSS media query matches, e.g. useMediaQuery('(min-width: 1280px)') */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

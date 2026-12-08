import type { ReactNode } from 'react';
import { Cloud, Star } from './Doodles';

/** Cute placeholder for when there's nothing to show yet. */
export function EmptyState({ emoji = '☁️', title, children }: { emoji?: string; title: string; children?: ReactNode }) {
  return (
    <div className="relative flex flex-col items-center px-4 py-6 text-center">
      <Cloud size={48} className="absolute left-4 top-2 opacity-60" />
      <Star size={16} className="absolute right-8 top-4" />
      <div className="text-4xl">{emoji}</div>
      <p className="mt-2 font-hand text-2xl">{title}</p>
      {children && <div className="mt-1 max-w-xs text-sm text-ink-soft">{children}</div>}
    </div>
  );
}

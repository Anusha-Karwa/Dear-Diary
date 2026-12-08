import { StickyNote } from './StickyNote';
import { TapedCard } from './TapedCard';
import { DoodleScatter } from './Doodles';

/** Placeholder for pages that arrive in a later build stage. */
export function ComingSoon({ stage, features, seed }: { stage: number; features: string[]; seed: string }) {
  return (
    <div className="relative">
      <DoodleScatter seed={seed} count={8} />
      <TapedCard seed={seed} tape="corners" className="dot-grid mx-auto max-w-3xl">
        <p className="font-hand text-3xl">Arriving in stage {stage} ✿</p>
        <p className="mb-5 text-ink-soft">Here's what's planned for this page:</p>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {features.map((f, i) => (
            <StickyNote key={f} seed={seed + i} size="sm">{f}</StickyNote>
          ))}
        </div>
      </TapedCard>
    </div>
  );
}

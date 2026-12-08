import { useRef } from 'react';
import { Cloud, FloatingDoodle, Flower, Heart, ScribbleCircle, Sparkle, Star, Swirl } from '@/components/Doodles';
import { Polaroid } from '@/components/Polaroid';
import { StickyNote } from '@/components/StickyNote';
import { TapedCard } from '@/components/TapedCard';
import { useToast } from '@/components/Toast';
import { WashiTape, type TapePattern } from '@/components/WashiTape';
import { burst } from '@/lib/confetti';
import { PASTEL_DEEP, PASTEL_HEX } from '@/lib/random';
import { PASTELS } from '@/lib/types';

/** A little sunset drawn as an SVG, to demo the polaroid without network images */
const DEMO_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE5D0"/><stop offset=".55" stop-color="#FADADD"/><stop offset=".56" stop-color="#94C4EA"/><stop offset="1" stop-color="#D6EAF8"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="55" r="16" fill="#F9B98A"/><rect y="55" width="100" height="45" fill="#94C4EA" opacity=".85"/><path d="M10 68h20M45 74h25M70 64h18" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>`);

const PATTERNS: TapePattern[] = ['striped', 'dotted', 'gingham', 'checkered', 'plain'];

/** Every building block of the design system on one page. */
export function DesignKit() {
  const toast = useToast();
  const confettiBtn = useRef<HTMLButtonElement>(null);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <TapedCard seed="kit-palette" title="Palette" index={0}>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {PASTELS.map((p) => (
            <div key={p} className="text-center">
              <div className="mx-auto h-14 w-14 rounded-blob border-2 border-ink/10 shadow-note" style={{ background: PASTEL_HEX[p] }}>
                <div className="ml-auto mr-1 mt-1 h-4 w-4 rounded-full" style={{ background: PASTEL_DEEP[p] }} />
              </div>
              <p className="mt-1 font-sticky text-sm">{p}</p>
            </div>
          ))}
        </div>
      </TapedCard>

      <TapedCard seed="kit-type" title="Type" index={1}>
        <p className="font-hand text-4xl leading-tight">Caveat for headings</p>
        <p className="font-gaegu text-2xl">Gaegu for little asides</p>
        <p className="font-ui">Nunito for everyday UI text that stays easy to read.</p>
        <p className="font-round font-medium">Fredoka for buttons & chips</p>
        <p className="font-sticky text-xl">Patrick Hand for sticky notes ✎</p>
      </TapedCard>

      <TapedCard seed="kit-tape" title="Washi tape" index={2}>
        <p className="mb-4 text-sm text-ink-soft">5 patterns × 6 colours, torn ends, seeded random tilt.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-5">
          {PATTERNS.map((pat, i) =>
            PASTELS.slice(i % 3, (i % 3) + 3).map((c) => (
              <WashiTape key={pat + c} inline seed={pat + c} pattern={pat} color={c} width={92} />
            )),
          )}
        </div>
      </TapedCard>

      <TapedCard seed="kit-doodles" title="Doodles" index={3} className="overflow-hidden">
        <div className="relative flex flex-wrap items-center gap-4 py-2">
          <Star size={36} /> <Heart size={36} /> <Flower size={36} /> <Sparkle size={36} /> <Swirl size={36} /> <Cloud size={44} />
          <div className="relative ml-2 grid h-12 w-12 place-items-center font-hand text-3xl">
            8<ScribbleCircle className="-inset-1 h-14 w-14" />
          </div>
          <span className="font-gaegu text-ink-soft">← today's circle</span>
        </div>
        <div className="relative h-14">
          {[0, 1, 2, 3, 4].map((k) => (
            <div key={k} className="absolute top-3" style={{ left: `${6 + k * 19}%` }}>
              <FloatingDoodle kind={k} size={22} delay={k * 0.3} className="relative" />
            </div>
          ))}
        </div>
      </TapedCard>

      <TapedCard seed="kit-notes" title="Sticky notes & polaroids" index={4}>
        <div className="grid grid-cols-2 gap-5">
          <div className="flex flex-col gap-5">
            <StickyNote seed="n1">call mom 📞</StickyNote>
            <StickyNote seed="n2" size="sm">buy film for the camera</StickyNote>
            <div className="flex flex-wrap gap-1.5">
              {['🎂 Riya', '⏳ Goa', '☕ Coffee', '✅ Rent'].map((t, i) => (
                <StickyNote key={t} seed={'tiny' + i} size="tiny">{t}</StickyNote>
              ))}
            </div>
          </div>
          <Polaroid seed="kit-photo" src={DEMO_PHOTO} caption="golden hour ☀️" />
        </div>
      </TapedCard>

      <TapedCard seed="kit-controls" title="Buttons & bits" index={5}>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" ref={confettiBtn} onClick={() => burst(confettiBtn.current!, 'big')}>Confetti! 🎉</button>
          <button className="btn-soft" onClick={() => toast('3 tasks moved to tomorrow 🌙')}>Show a toast</button>
          <button className="btn-ghost">Ghost</button>
        </div>
        <input className="input mt-4" placeholder="Type something lovely…" />
        <div className="mt-4 flex flex-wrap gap-2">
          {PASTELS.map((p) => (
            <span key={p} className="chip" style={{ background: PASTEL_HEX[p] }}>{p} chip</span>
          ))}
        </div>
      </TapedCard>
    </div>
  );
}

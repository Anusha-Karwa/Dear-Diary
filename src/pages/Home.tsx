import { format } from 'date-fns';
import { DoodleScatter } from '@/components/Doodles';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';
import { StickyNote } from '@/components/StickyNote';
import { TapedCard } from '@/components/TapedCard';
import { greeting } from '@/lib/dates';
import { DesignKit } from './DesignKit';

/**
 * HOME = the calendar.
 * Stage 1 shows the design kit here for review; stage 2 replaces it with
 * the month/week calendar + home widgets.
 */
export function Home() {
  const now = new Date();
  return (
    <PageTransition>
      <div className="relative">
        <DoodleScatter seed="home" count={7} />
        <PageHeader title={greeting(now)} subtitle={format(now, "EEEE, d MMMM yyyy")} />

        <TapedCard seed="home-cal-teaser" tape="corners" maxTilt={1} className="dot-grid mb-10" wiggle={false}>
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <div className="text-5xl">📅</div>
            <div className="flex-1">
              <p className="font-hand text-3xl leading-none">Your 2027 calendar lands here in stage 2</p>
              <p className="mt-1 text-ink-soft">Journal-spread month & week views, washi-taped sticky notes on each day, and all the home widgets below it.</p>
            </div>
            <StickyNote seed="stage1" size="sm" color="mint">stage 1 ✓<br />design kit</StickyNote>
          </div>
        </TapedCard>

        <h2 className="mb-6 text-4xl"><span className="scribble-underline">The design kit</span> ✿</h2>
        <DesignKit />
      </div>
    </PageTransition>
  );
}

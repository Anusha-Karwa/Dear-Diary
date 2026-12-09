import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';

/* Pages that get built in later stages. Each one gets its own file when it's built. */

export const CyclePage = () => (
  <PageTransition>
    <PageHeader title="Cycle" subtitle="private, stays on this device 🔒" />
    <ComingSoon seed="cycle" stage={6} features={[
      'Log period, flow, symptoms & mood',
      'Cycle ring with today’s phase',
      'Predicted next period & fertile window',
      'Optional 4-digit PIN lock',
      'Never syncs anywhere',
      'Gentle "may start in 2 days 🌸" nudge',
    ]} />
  </PageTransition>
);

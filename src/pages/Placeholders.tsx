import { ComingSoon } from '@/components/ComingSoon';
import { PageHeader } from '@/components/PageHeader';
import { PageTransition } from '@/components/PageTransition';

/* Pages that get built in later stages. Each one gets its own file when it's built. */

export const JournalPage = () => (
  <PageTransition>
    <PageHeader title="Journal" subtitle="daily pages & gratitude ✎" />
    <ComingSoon seed="journal" stage={3} features={[
      'Daily journal with a handwritten date header',
      'Rich text, mood faces & autosave',
      'Polaroid photos with captions',
      'Gratitude jar you can shake 🫙',
      'Sticker drawer: drag, resize, rotate',
      'Search & filter by mood',
    ]} />
  </PageTransition>
);

export const BucketPage = () => (
  <PageTransition>
    <PageHeader title="Bucket List" subtitle="dreams for 2027 🌈" />
    <ComingSoon seed="bucket" stage={4} features={[
      'Dream cards by category',
      'DONE ✨ rubber stamp + photo proof',
      'Pinterest-style moodboard per dream',
      '🎙️ Talk to create an AI moodboard',
      'One-tap countdowns',
      'Link cards with previews',
    ]} />
  </PageTransition>
);

export const PeoplePage = () => (
  <PageTransition>
    <PageHeader title="People" subtitle="birthdays & anniversaries 🎂" />
    <ComingSoon seed="people" stage={5} features={[
      'Birthdays 🎂 & anniversaries 💞',
      '"Turning 25" when you know the year',
      'Heads-up 1 or 7 days before',
      'Gift ideas list',
      'Upcoming, sorted by next date',
      'Optional yearly Google Calendar sync',
    ]} />
  </PageTransition>
);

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

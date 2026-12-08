import type { Mood } from './types';

/** The five mood faces used by the journal, cycle tracker and On This Day */
export const MOODS: { value: Mood; emoji: string; label: string }[] = [
  { value: 1, emoji: '😢', label: 'rough' },
  { value: 2, emoji: '😕', label: 'meh' },
  { value: 3, emoji: '😌', label: 'okay' },
  { value: 4, emoji: '😊', label: 'good' },
  { value: 5, emoji: '🥰', label: 'amazing' },
];
export const moodEmoji = (m?: Mood) => MOODS.find((x) => x.value === m)?.emoji;

/**
 * First-run sample data so the planner looks alive.
 * Everything here has `sample: true` and can be removed in Settings → "Clear sample data".
 */
import { addDays, format, startOfMonth, subMonths } from 'date-fns';
import { db, newId, stamp } from './db';
import { toKey } from './dates';
import type { Habit } from './types';

const SEED_KEY = 'seeded-v1';

export async function seedIfEmpty() {
  if (await db.meta.get(SEED_KEY)) return;
  await db.transaction('rw', db.tables, async () => {
    // a second tab could race us here; re-check inside the transaction
    if (await db.meta.get(SEED_KEY)) return;
    await seed();
    await db.meta.put({ key: SEED_KEY, value: Date.now() });
  });
}

async function seed() {
  const today = new Date();
  const k = (offset: number) => toKey(addDays(today, offset));
  const s = { sample: true as const };

  // ---- To-dos ----
  const todos = [
    { title: 'Water the plants 🪴', date: k(0), priority: 'low', category: 'Home' },
    { title: 'Finish reading chapter 4', date: k(0), priority: 'medium', category: 'Personal' },
    { title: 'Book Goa flights ✈️', date: k(0), priority: 'high', category: 'Travel' },
    { title: 'Call the dentist', date: k(-1), priority: 'medium', category: 'Health' },
    { title: 'Buy washi tape refills', date: k(2), priority: 'low', category: 'Shopping' },
    { title: 'Make my 2027 vision board ✨', date: '2027-01-02', priority: 'high', category: 'Personal' },
    { title: 'Book a dentist check-up', date: '2027-01-20', priority: 'medium', category: 'Health' },
  ] as const;
  await db.todos.bulkAdd(todos.map((t, i) => ({ id: newId(), ...stamp(), ...s, ...t, done: false, order: i })));

  // ---- Calendar items ----
  await db.calendarItems.bulkAdd([
    { id: newId(), ...stamp(), ...s, kind: 'event', title: 'Coffee with Riya ☕', date: k(1), time: '11:00', color: 'peach' },
    { id: newId(), ...stamp(), ...s, kind: 'reminder', title: 'Pay rent', date: k(3), time: '09:00', color: 'butter' },
    { id: newId(), ...stamp(), ...s, kind: 'note', title: 'Try the new bakery 🥐', date: k(5), color: 'mint' },
    { id: newId(), ...stamp(), ...s, kind: 'event', title: "New Year's party 🎉", date: '2026-12-31', time: '21:00', color: 'lavender' },
    { id: newId(), ...stamp(), ...s, kind: 'event', title: 'Yoga class', date: '2027-01-04', time: '07:30', color: 'mint' },
    { id: newId(), ...stamp(), ...s, kind: 'note', title: 'Start a new film roll 📷', date: '2027-01-01', color: 'butter' },
    { id: newId(), ...stamp(), ...s, kind: 'event', title: 'Brunch with the girls 🥞', date: '2027-01-09', time: '11:00', color: 'peach' },
    { id: newId(), ...stamp(), ...s, kind: 'reminder', title: 'Renew gym membership', date: '2027-01-15', time: '10:00', color: 'baby' },
    { id: newId(), ...stamp(), ...s, kind: 'event', title: 'Pottery class 🏺', date: '2027-01-23', time: '16:00', color: 'lavender' },
  ]);

  // ---- Top 3 priorities ----
  await db.priorities.put({
    date: k(0), ...s,
    items: [{ text: 'Plan the week', done: true }, { text: 'Gym 💪', done: false }, { text: '', done: false }],
  });

  // ---- Habits (+ a few ticks this month) ----
  const habits: Habit[] = [
    { id: newId(), ...stamp(), ...s, name: 'Drink water', emoji: '💧', color: 'baby', order: 0 },
    { id: newId(), ...stamp(), ...s, name: 'Read 20 min', emoji: '📚', color: 'lavender', order: 1 },
    { id: newId(), ...stamp(), ...s, name: 'Move my body', emoji: '🧘', color: 'mint', order: 2 },
    { id: newId(), ...stamp(), ...s, name: 'No phone in bed', emoji: '🌙', color: 'blush', order: 3 },
  ];
  await db.habits.bulkAdd(habits);
  const first = startOfMonth(today);
  const logs = [];
  for (let d = first; toKey(d) < toKey(today); d = addDays(d, 1)) {
    for (const [i, h] of habits.entries()) {
      // a pleasant-looking, slightly irregular pattern (today is left for you to tick)
      if ((d.getDate() + i * 2) % 4 !== 0) logs.push({ id: `${h.id}:${toKey(d)}`, habitId: h.id, date: toKey(d), ...s });
    }
  }
  await db.habitLogs.bulkAdd(logs);

  // ---- Brain dump ----
  await db.brainDump.bulkAdd([
    { id: newId(), ...stamp(), ...s, text: 'Learn to make pasta from scratch?', color: 'butter' },
    { id: newId(), ...stamp(), ...s, text: 'gift idea for Mom: pottery class', color: 'blush' },
    { id: newId(), ...stamp(), ...s, text: 'Start a film camera roll for 2027 📷', color: 'mint' },
  ]);

  // ---- Bucket list + moodboard ----
  const goaId = newId();
  await db.bucket.bulkAdd([
    {
      id: goaId, ...stamp(), ...s, title: 'Goa trip with the girls', category: 'Travel', emoji: '🏝️',
      targetDate: '2027-02-12', notes: 'Sunsets, cafes and scooter rides.', links: ['https://www.goa-tourism.com/'],
      status: 'dreaming', proofPhotoIds: [],
    },
    {
      id: newId(), ...stamp(), ...s, title: 'Learn to bake sourdough', category: 'Food', emoji: '🍞',
      links: [], status: 'dreaming', proofPhotoIds: [],
    },
    {
      id: newId(), ...stamp(), ...s, title: 'Run my first 5K', category: 'Adventure', emoji: '🏃‍♀️',
      targetDate: '2027-04-18', links: [], status: 'dreaming', proofPhotoIds: [],
    },
  ]);
  await db.moodboardMeta.put({
    bucketId: goaId, ...s, title: 'Golden hour in Goa',
    palette: ['#F6C9A8', '#F9E4C8', '#9ED6D3', '#E98A7E', '#FFF7EC'],
    shotIdeas: ['Walking away on the shoreline at golden hour', 'Over-the-shoulder at a café window', 'Scooter ride, hair in the wind'],
    outfitIdeas: ['Flowy white linen dress', 'Straw hat + gold hoops', 'Crochet top & denim shorts'],
    places: ['Assagao cafés', 'Palolem beach sunset', 'Fontainhas walk'],
    transcripts: [], updatedAt: Date.now(),
  });
  await db.moodboardItems.bulkAdd([
    { id: newId(), ...stamp(), ...s, bucketId: goaId, type: 'note', text: 'bring the film camera 📷', order: 0 },
    {
      id: newId(), ...stamp(), ...s, bucketId: goaId, type: 'link', url: 'https://www.goa-tourism.com/',
      title: 'Goa Tourism', description: 'Official guide to Goa', order: 1,
    },
  ]);

  // ---- Countdown ----
  await db.countdowns.add({ id: newId(), ...stamp(), ...s, title: 'Goa trip', emoji: '✈️', targetDate: '2027-02-12', bucketItemId: goaId });
  await db.countdowns.add({ id: newId(), ...stamp(), ...s, title: 'Hello 2027', emoji: '🎆', targetDate: '2027-01-01' });

  // ---- Journal ----
  await db.journal.add({
    id: newId(), ...stamp(), ...s, date: k(-1), mood: 4, photoIds: [],
    stickers: [
      { id: newId(), stickerId: 'b:coffee', x: 86, y: 12, scale: 1, rotation: 10 },
      { id: newId(), stickerId: 'b:cozy', x: 78, y: 62, scale: 1.1, rotation: -8 },
    ],
    html: '<p>Slow, cozy day. Made <b>chai</b> and finally started planning <i>2027</i> ✿</p><ul><li>finished my book</li><li>long walk at sunset</li></ul>',
  });

  // a memory from a month ago, so "On This Day" has something to show
  const monthAgo = subMonths(today, 1);
  if (monthAgo.getDate() === today.getDate()) {
    await db.journal.add({
      id: newId(), ...stamp(), ...s, date: toKey(monthAgo), mood: 5, photoIds: [], stickers: [],
      html: '<p>Rainy afternoon, fairy lights on, and a whole new notebook to fill 🌧️✨</p>',
    });
  }

  // ---- Gratitude ----
  await db.gratitude.put({
    date: k(-1), ...s, updatedAt: Date.now(),
    stickers: [{ id: newId(), stickerId: 'b:sun', x: 88, y: 18, scale: 0.9, rotation: 8 }],
    lines: ['warm chai on a cold morning', 'a long call with my sister', 'the sunset on my walk'],
  });

  await db.gratitude.put({
    date: k(-3), ...s, updatedAt: Date.now(), stickers: [],
    lines: ['fresh flowers from the market', 'finishing a hard week', 'mom’s rajma chawal'],
  });
  await db.dayDecor.put({ date: '2027-01-01', sample: true, stickers: [{ id: newId(), stickerId: 'b:sparkles', x: 50, y: 50, scale: 1, rotation: 0 }] });

  // ---- People ----
  const next = (m: number) => format(addDays(today, m), 'M-d').split('-').map(Number);
  const [bm, bd] = next(12);
  await db.people.bulkAdd([
    { id: newId(), ...stamp(), ...s, name: 'Mom', type: 'birthday', month: 1, day: 14, year: 1972, giftIdeas: ['pottery class', 'silk scarf'], headsUpDays: 7, syncToGoogle: false },
    { id: newId(), ...stamp(), ...s, name: 'Riya', type: 'birthday', month: bm, day: bd, year: 2002, giftIdeas: ['polaroid film'], headsUpDays: 1, syncToGoogle: false },
    { id: newId(), ...stamp(), ...s, name: 'Mom & Dad', type: 'anniversary', month: 3, day: 2, year: 1996, giftIdeas: [], headsUpDays: 7, syncToGoogle: false },
  ]);
}

/** Remove every record created by the seed */
export async function clearSampleData() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      if (t.name === 'meta' || t.name === 'settings') continue;
      await t.filter((r: { sample?: boolean }) => r.sample === true).delete();
    }
  });
}

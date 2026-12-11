/**
 * Save a confirmed voice command. Everything goes through the store, so Google sync,
 * calendars and widgets update exactly as if you'd tapped it in.
 */
import { differenceInCalendarDays } from 'date-fns';
import { db } from './db';
import { fromKey, todayKey } from './dates';
import type { VoiceCommand } from './intent';
import { brainDump, bucket, calendar, countdowns, cycle, gratitude, journal, people, todos } from './store';

/** message for the toast; `view` = where it went (for the toast's View button); navigateTo = go there right away */
export interface SaveResult { message: string; view?: string; navigateTo?: string }

/** "make a moodboard for my Goa trip, sunsets…" → "Goa trip" */
export function dreamTitle(cmd: VoiceCommand): string {
  const m = cmd.transcript.match(/\b(?:for|of|about)\s+(?:my|a|an|the)?\s*([^,.;]+)/i);
  const raw = (m?.[1] ?? cmd.text).replace(/^(i imagine|my vision for)\s*/i, '').split(/\s+/).slice(0, 6).join(' ');
  return raw ? raw[0].toUpperCase() + raw.slice(1) : 'New dream';
}

export async function saveCommand(cmd: VoiceCommand): Promise<SaveResult> {
  const title = cmd.text.trim();
  switch (cmd.type) {
    case 'reminder':
      await calendar.add({ kind: 'reminder', title, date: cmd.date ?? todayKey(), time: cmd.time ?? '09:00', notes: cmd.notes });
      return { message: 'Reminder saved 📌', view: '/' };
    case 'event':
      await calendar.add({ kind: 'event', title, date: cmd.date ?? todayKey(), time: cmd.time, endTime: cmd.endTime, notes: cmd.notes });
      return { message: 'Added to your calendar 🗓️', view: '/' };
    case 'note': {
      // notes go into that day's journal page
      const id = await journal.appendToDay(cmd.date ?? todayKey(), cmd.notes ? `${title}. ${cmd.notes}` : title);
      return { message: 'Written in your journal 📔', view: `/journal/${id}` };
    }
    case 'todo':
      await todos.add({ title, date: cmd.date ?? todayKey(), priority: cmd.priority });
      return { message: 'To-do added ☑️', view: '/' };
    case 'braindump':
      await brainDump.add(title);
      return { message: 'Into the brain dump 🧠', view: '/' };
    case 'gratitude': {
      const today = todayKey();
      const lines = (await db.gratitude.get(today))?.lines ?? ['', '', ''];
      const i = lines.findIndex((l) => !l.trim());
      if (i >= 0) await gratitude.setLine(today, i, title);
      else await gratitude.setLine(today, 2, `${lines[2]} · ${title}`);
      return { message: 'Dropped into your gratitude jar 🫙', view: '/journal?tab=gratitude' };
    }
    case 'person': {
      if (!cmd.date) throw new Error('Which date is it? Add it above.');
      const d = fromKey(cmd.date);
      const year = cmd.birthYear ?? (d.getFullYear() < new Date().getFullYear() ? d.getFullYear() : undefined);
      await people.add({ name: title, type: cmd.personType ?? 'birthday', month: d.getMonth() + 1, day: d.getDate(), year, notes: cmd.notes, giftIdeas: [], headsUpDays: 1, syncToGoogle: false });
      return { message: `${cmd.personType === 'anniversary' ? '💞' : '🎂'} ${title} added. It repeats every year`, view: '/people' };
    }
    case 'cycle': {
      const date = cmd.date ?? todayKey();
      const periods = await db.periods.toArray();
      if (cmd.cycleAction === 'end') {
        const open = periods.filter((p) => !p.end && p.start <= date).sort((a, b) => b.start.localeCompare(a.start))[0];
        if (!open || differenceInCalendarDays(fromKey(date), fromKey(open.start)) > 14) throw new Error('There’s no ongoing period to end.');
        await cycle.updatePeriod(open.id, { end: date });
        return { message: 'Period ended. Noted ✿', view: '/cycle' };
      }
      if (periods.some((p) => p.start <= date && (p.end ?? p.start) >= date)) throw new Error('There’s already a period logged on that day.');
      await cycle.startPeriod(date);
      return { message: 'Logged 🌸 Take it easy', view: '/cycle' };
    }
    case 'countdown':
      if (!cmd.date) throw new Error('When is it? Add the date above.');
      await countdowns.add({ title, emoji: cmd.emoji ?? '✨', targetDate: cmd.date });
      return { message: `Counting down to ${title} ⏳`, view: '/' };
    case 'moodboard': {
      const name = cmd.dreamTitle ?? dreamTitle(cmd);
      // reuse a dream whose title shares a word with what you said
      const words = name.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
      const match = (await db.bucket.toArray()).find((b) => words.some((w) => b.title.toLowerCase().includes(w)));
      const exact = (await db.bucket.toArray()).find((b) => b.title.toLowerCase() === name.toLowerCase());
      const found = exact ?? match;
      const id = found?.id ?? (await bucket.add({ title: name, category: 'Travel', emoji: cmd.emoji ?? '✨' })).id;
      return { message: found ? `Opening the ${found.title} board 🎨` : `New dream: ${name} 🌈`, navigateTo: `/bucket/${id}?talk=${encodeURIComponent(cmd.notes ?? cmd.transcript)}` };
    }
  }
}

/**
 * Understand a spoken / typed request.
 * First choice: Gemini via /api/assistant (understands context: "add my dad's birthday on 23rd July"
 * → Dad · birthday · 23 July). If Gemini isn't available (no key yet, offline, busy),
 * falls back to the built-in keyword parser so the mic always works.
 */
import { format } from 'date-fns';
import { ApiError, assistantAI, type AssistantAction } from './ai';
import { db } from './db';
import { parseWhen } from './dateParser';
import { parseCommand, VOICE_TYPES, type VoiceCommand, type VoiceType } from './intent';

export interface Understood {
  commands: VoiceCommand[];
  /** Gemini's one-line summary (or answer, when there's nothing to save) */
  reply?: string;
  source: 'gemini' | 'basic';
  /** why we fell back to the basic parser */
  note?: string;
}

function toCommand(a: AssistantAction, transcript: string): VoiceCommand | null {
  if (!(a.type in VOICE_TYPES)) return null;
  const type = a.type as VoiceType;
  // safety net: Gemini occasionally leaves out a date/time you clearly said, so read it ourselves
  const said = parseWhen(transcript);
  if (VOICE_TYPES[type].usesDate && !a.date && said.date) a = { ...a, date: said.date };
  if (VOICE_TYPES[type].usesTime && !a.time && said.time) a = { ...a, time: said.time };
  return {
    type, transcript, text: a.title,
    date: type === 'gratitude' || type === 'braindump' || type === 'moodboard' ? undefined : a.date,
    time: VOICE_TYPES[type].usesTime ? a.time : undefined,
    endTime: type === 'event' ? a.endTime : undefined,
    personType: type === 'person' ? (a.personType ?? 'birthday') : undefined,
    birthYear: a.birthYear,
    cycleAction: type === 'cycle' ? (a.cycleAction ?? 'start') : undefined,
    notes: a.notes, emoji: a.emoji, priority: a.priority, dreamTitle: a.dreamTitle,
  };
}

export async function understand(text: string): Promise<Understood> {
  const said = text.trim();
  try {
    const dreams = (await db.bucket.toArray()).map((b) => b.title);
    const r = await assistantAI({
      text: said, now: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, dreams,
    });
    const commands = r.actions.map((a) => toCommand(a, said)).filter(Boolean) as VoiceCommand[];
    return { commands, reply: r.reply, source: 'gemini' };
  } catch (e) {
    const note = e instanceof ApiError && (e.code === 'no_gemini_key' || e.code === 'no_api')
      ? 'Understood with the basic parser. Add a Gemini key for smarter understanding.'
      : `Gemini wasn’t available${e instanceof ApiError ? ` (${e.message})` : ''}, so I used the basic parser.`;
    return { commands: [parseCommand(said)], source: 'basic', note };
  }
}

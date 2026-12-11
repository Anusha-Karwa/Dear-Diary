/**
 * Turns what you said into a planner action. Keywords decide the type
 * (see the table in the brief); chrono-node finds the date and time.
 */
import { parseDuration, parseWhen } from './dateParser';
import type { DateKey, OccasionType } from './types';

export type VoiceType =
  | 'reminder' | 'note' | 'event' | 'todo' | 'braindump' | 'gratitude' | 'person' | 'cycle' | 'countdown' | 'moodboard';

export const VOICE_TYPES: Record<VoiceType, { emoji: string; label: string; usesDate: boolean; usesTime: boolean }> = {
  reminder: { emoji: '📌', label: 'Reminder', usesDate: true, usesTime: true },
  event: { emoji: '🗓️', label: 'Event', usesDate: true, usesTime: true },
  todo: { emoji: '☑️', label: 'To-do', usesDate: true, usesTime: false },
  note: { emoji: '📔', label: 'Journal note', usesDate: true, usesTime: false },
  braindump: { emoji: '🧠', label: 'Brain dump', usesDate: false, usesTime: false },
  gratitude: { emoji: '🫙', label: 'Gratitude', usesDate: false, usesTime: false },
  person: { emoji: '🎂', label: 'Birthday / anniversary', usesDate: true, usesTime: false },
  cycle: { emoji: '🌸', label: 'Cycle log', usesDate: true, usesTime: false },
  countdown: { emoji: '⏳', label: 'Countdown', usesDate: true, usesTime: false },
  moodboard: { emoji: '🎨', label: 'AI moodboard', usesDate: false, usesTime: false },
};

export interface VoiceCommand {
  type: VoiceType;
  text: string;
  date?: DateKey;
  time?: string;
  /** what was actually said */
  transcript: string;
  personType?: OccasionType;
  birthYear?: number;
  cycleAction?: 'start' | 'end';
  /** extra details Gemini picked out */
  endTime?: string;
  notes?: string;
  emoji?: string;
  priority?: 'low' | 'medium' | 'high';
  /** moodboard: which dream it's for */
  dreamTitle?: string;
}

/** Keyword rules, checked in order (more specific first) */
const RULES: [VoiceType, RegExp][] = [
  ['cycle', /\bperiod\b.*\b(start(ed|s)?|began|begun|came|arrived|end(ed|s)?|stopped|finished|over|done)\b/i],
  ['gratitude', /\b(grateful|thankful)\b/i],
  ['braindump', /\b(brain ?dump|random thought)\b/i],
  ['moodboard', /\b(mood ?board|vision board|i imagine|my vision for)\b/i],
  ['countdown', /\bcount ?down\b/i],
  ['person', /\b(birthday|b-?day|anniversary)\b/i],
  ['reminder', /\b(remind me|reminder|timer|alarm)\b/i],
  ['note', /\b(note|write down|jot down)\b/i],
  ['todo', /\b(to ?-?do|task|i need to|i have to|i must|i should)\b/i],
  ['event', /\b(meeting|appointment|party|dinner|lunch|brunch|class|interview|date night|call with|concert|wedding)\b/i],
];

/** Phrases that are instructions, not part of the title */
const STRIP = [
  /^(hey|ok(ay)?|please|can you|could you)\b[\s,]*/i,
  /\b(set|add|create|make|start|put|log)\s+(an?\s+|my\s+|the\s+)?(new\s+)?(timer|alarm|reminder|note|task|to ?-?do|event|countdown|brain ?dump|mood ?board|vision board)\b\s*(for|to|that|about|called|:)?/i,
  /\bremind me (to|that|about)?\b/i,
  /\b(write|jot) (it )?down( that)?\b:?/i,
  /^\s*(note|task|to ?-?do|todo|reminder)\b\s*(that|to|:)?/i,
  /\b(i need to|i have to|i must|i should)\b/i,
  /\b(brain ?dump|random thought)\b:?/i,
  /\b(i'?m|i am|i feel)?\s*(so\s+)?(grateful|thankful)\s+(for|that)?\b/i,
  /\bcount ?down( to| until)?\b/i,
  /\b(make|create)?\s*(a|my)?\s*(mood ?board|vision board)\s*(for|of|about)?\b/i,
  /\b(my vision for)\b/i,
  /\badd to (my )?(calendar|planner|list)\b/i,
];

const tidy = (s: string) => {
  const t = s.replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '').replace(/\s+(on|at|by|for|in|from)$/i, '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
};

export function parseCommand(transcript: string, now = new Date()): VoiceCommand {
  const said = transcript.trim();
  const type: VoiceType = RULES.find(([, re]) => re.test(said))?.[0] ?? 'braindump';
  const when = (type === 'reminder' && parseDuration(said, now)) || parseWhen(said, now);

  // remove the date words (and the little word before them) from the title
  let text = said;
  if (when.matched) text = text.replace(new RegExp(`\\b(on|at|by|for|this|next|in|from)?\\s*${when.matched.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), ' ');
  for (const re of STRIP) text = text.replace(re, ' ');

  const cmd: VoiceCommand = { type, text: tidy(text), date: when.date, time: when.time, transcript: said };

  if (type === 'person') {
    cmd.personType = /anniversary/i.test(said) ? 'anniversary' : 'birthday';
    // "Riya's birthday is on 12 March" / "birthday of Riya" / "Mom and Dad's anniversary"
    const m = said.match(/([\p{L}][\p{L}'’ &.-]*?)['’]s?\s+(birthday|b-?day|anniversary)/iu) ?? said.match(/(?:birthday|anniversary) (?:of|for) ([\p{L}][\p{L}'’ &.-]*?)(?:\s+(?:is|on|in)\b|$)/iu);
    // drop request words ("can you add my dad's…" → "dad"), then tidy() capitalises → "Dad"
    let name = m?.[1]?.replace(/['’]s$/i, '');
    for (let i = 0; name && i < 6; i++) name = name.replace(/^(can|could|would|will)\s+you\s+|^(please|hey|ok(ay)?|add|remember|save|put|set|it'?s|its|it is|a|the|my|our)\s+/i, '');
    cmd.text = tidy((name ?? text.replace(/\b(birthday|b-?day|anniversary|is|on)\b/gi, ' ')).replace(/\s+and\s+/i, ' & '))
      .replace(/(^|\s)(\p{Ll})/gu, (_, sp: string, ch: string) => sp + ch.toUpperCase()); // names: "Mom & Dad"
    const y = said.match(/\b(19\d{2}|20[0-2]\d)\b/);
    if (y) cmd.birthYear = Number(y[1]);
  }
  if (type === 'cycle') {
    cmd.cycleAction = /\b(end(ed|s)?|stopped|finished|over|done)\b/i.test(said) ? 'end' : 'start';
    cmd.text = cmd.cycleAction === 'start' ? 'Period started' : 'Period ended';
    cmd.date ??= todayKeyOf(now);
  }
  if (type === 'gratitude') cmd.date = undefined;
  const explicitDump = /\b(brain ?dump|random thought)\b/i.test(said);
  // no keyword at all: a time means an event, a date means a to-do on that day
  if (type === 'braindump' && !explicitDump && when.time) cmd.type = 'event';
  else if (type === 'braindump' && !explicitDump && when.date) cmd.type = 'todo';
  if (cmd.type === 'braindump' || cmd.type === 'moodboard') { cmd.time = undefined; cmd.date = undefined; }
  if (cmd.type === 'reminder' || cmd.type === 'event') cmd.date ??= todayKeyOf(now);
  // nothing left after removing the instruction words ("set a timer for 10 minutes")
  if (!cmd.text) cmd.text = /\b(timer|alarm)\b/i.test(said) ? 'Timer ⏰' : VOICE_TYPES[cmd.type].label;
  return cmd;
}

const todayKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Cycle predictions. PRIVATE: this data never leaves the device and never syncs.
 * Everything here is an estimate from averages, and is labelled that way in the UI.
 */
import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns';
import { fromKey, toKey } from './dates';
import type { DateKey, Period } from './types';

export const DEFAULT_CYCLE = 28;
export const DEFAULT_PERIOD = 5;
/** Ovulation is usually ~14 days before the next period */
const LUTEAL = 14;

export type Phase = 'menstrual' | 'follicular' | 'fertile' | 'ovulation' | 'luteal';
export const PHASES: Record<Phase, { label: string; emoji: string; color: string; blurb: string }> = {
  menstrual: { label: 'Period', emoji: '🌸', color: '#F2A7B0', blurb: 'Rest, warmth and snacks are valid.' },
  follicular: { label: 'Follicular', emoji: '🌱', color: '#B9B3EA', blurb: 'Energy usually rises this week.' },
  fertile: { label: 'Fertile window', emoji: '🌿', color: '#8FD9B0', blurb: 'Estimated fertile days.' },
  ovulation: { label: 'Ovulation (est.)', emoji: '✨', color: '#4FBF8A', blurb: 'Estimated ovulation day.' },
  luteal: { label: 'Luteal', emoji: '🍂', color: '#F9B98A', blurb: 'Be gentle with yourself as your period nears.' },
};

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export interface CycleStats {
  hasData: boolean;
  /** cycles used for the average (start-to-start, plausible lengths only) */
  cycleLengths: number[];
  avgCycle: number;
  avgPeriod: number;
  lastStart?: DateKey;
  ongoing?: Period;
  /** day of the current cycle (1 = first day of the last period) */
  cycleDay?: number;
  phase?: Phase;
  nextStart?: Date;
  daysUntilNext?: number;
  late: boolean;
  ovulation?: Date;
  fertileStart?: Date;
  fertileEnd?: Date;
}

/** Which phase a given day of the cycle falls in */
export function phaseOf(day: number, avgCycle: number, avgPeriod: number, ongoing = false): Phase {
  const ov = avgCycle - LUTEAL;
  if (ongoing || day <= avgPeriod) return 'menstrual';
  if (day === ov) return 'ovulation';
  if (day >= ov - 5 && day <= ov + 1) return 'fertile';
  return day < ov ? 'follicular' : 'luteal';
}

export function computeStats(periods: Period[], today = new Date()): CycleStats {
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));
  const t = startOfDay(today);
  const periodLens = sorted.filter((p) => p.end).map((p) => differenceInCalendarDays(fromKey(p.end!), fromKey(p.start)) + 1).filter((n) => n >= 1 && n <= 15);
  const cycleLengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const n = differenceInCalendarDays(fromKey(sorted[i].start), fromKey(sorted[i - 1].start));
    if (n >= 15 && n <= 60) cycleLengths.push(n); // skip gaps from forgotten logs
  }
  // the most recent cycles matter most: use up to the last 6
  const recent = cycleLengths.slice(-6);
  const avgCycle = recent.length ? Math.round(mean(recent)) : DEFAULT_CYCLE;
  const avgPeriod = periodLens.length ? Math.round(mean(periodLens.slice(-6))) : DEFAULT_PERIOD;
  const last = sorted[sorted.length - 1];
  if (!last) return { hasData: false, cycleLengths, avgCycle, avgPeriod, late: false };

  const lastStart = fromKey(last.start);
  const ongoing = !last.end && differenceInCalendarDays(t, lastStart) < 15 ? last : undefined;
  let nextStart = addDays(lastStart, avgCycle);
  // if several cycles were never logged, project forward instead of saying "very late"
  while (differenceInCalendarDays(t, nextStart) > avgCycle / 2) nextStart = addDays(nextStart, avgCycle);
  const daysUntilNext = differenceInCalendarDays(nextStart, t);
  const ovulation = addDays(nextStart, -LUTEAL);
  const cycleDay = differenceInCalendarDays(t, lastStart) + 1;
  return {
    hasData: true, cycleLengths, avgCycle, avgPeriod, lastStart: last.start, ongoing,
    cycleDay: cycleDay <= avgCycle + 20 ? cycleDay : undefined,
    phase: cycleDay <= avgCycle + 20 ? phaseOf(cycleDay, avgCycle, avgPeriod, !!ongoing) : undefined,
    nextStart, daysUntilNext, late: daysUntilNext < 0,
    ovulation, fertileStart: addDays(ovulation, -5), fertileEnd: addDays(ovulation, 1),
  };
}

export interface CycleMarker { date: DateKey; kind: 'period' | 'fertile'; predicted: boolean }

/** Logged period days + predicted periods & fertile windows for the next few cycles, within [start, end] */
export function cycleMarkers(periods: Period[], start: DateKey, end: DateKey, today = new Date()): CycleMarker[] {
  const out: CycleMarker[] = [];
  const push = (d: Date, kind: CycleMarker['kind'], predicted: boolean) => {
    const k = toKey(d);
    if (k >= start && k <= end) out.push({ date: k, kind, predicted });
  };
  for (const p of periods) {
    const last = p.end ? fromKey(p.end) : addDays(fromKey(p.start), DEFAULT_PERIOD - 1);
    for (let d = fromKey(p.start); d <= last; d = addDays(d, 1)) push(d, 'period', !p.end && d > startOfDay(today));
  }
  const s = computeStats(periods, today);
  if (s.nextStart) {
    for (let i = 0; i < 4; i++) {
      const ns = addDays(s.nextStart, i * s.avgCycle);
      const ov = addDays(ns, -LUTEAL);
      for (let d = addDays(ov, -5); d <= addDays(ov, 1); d = addDays(d, 1)) if (d > startOfDay(today)) push(d, 'fertile', true);
      for (let j = 0; j < s.avgPeriod; j++) push(addDays(ns, j), 'period', true);
    }
  }
  // logged days win over predictions on the same date
  const seen = new Map<string, CycleMarker>();
  for (const m of out) {
    const cur = seen.get(m.date);
    if (!cur || (cur.predicted && !m.predicted) || (cur.kind === 'fertile' && m.kind === 'period')) seen.set(m.date, m);
  }
  return [...seen.values()];
}

export const SYMPTOMS: { id: string; label: string; emoji: string }[] = [
  { id: 'cramps', label: 'cramps', emoji: '🌀' },
  { id: 'bloating', label: 'bloating', emoji: '🎈' },
  { id: 'headache', label: 'headache', emoji: '🤕' },
  { id: 'acne', label: 'acne', emoji: '🫧' },
  { id: 'mood-swings', label: 'mood swings', emoji: '🎭' },
  { id: 'tender', label: 'tender breasts', emoji: '💗' },
  { id: 'fatigue', label: 'tired', emoji: '😴' },
  { id: 'cravings', label: 'cravings', emoji: '🍫' },
  { id: 'backache', label: 'back pain', emoji: '🦴' },
  { id: 'nausea', label: 'nausea', emoji: '🤢' },
  { id: 'insomnia', label: 'bad sleep', emoji: '🌙' },
  { id: 'glowing', label: 'feeling great', emoji: '✨' },
];

export const FLOWS = [
  { id: 'spotting', label: 'spotting', drops: 0 },
  { id: 'light', label: 'light', drops: 1 },
  { id: 'medium', label: 'medium', drops: 2 },
  { id: 'heavy', label: 'heavy', drops: 3 },
] as const;

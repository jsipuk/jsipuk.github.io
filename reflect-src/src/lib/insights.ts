/* Descriptive summaries only. No correlations, predictions, scores or advice.
   Every number carries its denominator. Missing days and unanswered fields are
   never turned into zeros. */
import { addDays, dateRange, diffDays } from './dates';
import type { Choices, Reflection } from './reflection';
import { CHOICES, CORE_RATINGS, NONE_ID, UNSURE_ID, choiceLabel, type ChoiceDef, type CoreRating } from './schema';

export const MIN_GROUP = 5;
export const BASELINE_WORKDAYS = 10;

export interface Filter {
  from: string;
  to: string;
  workdayOnly: boolean;
}

export function applyFilter(entries: Reflection[], f: Filter): Reflection[] {
  return entries.filter(
    (e) => e.reflectionDate >= f.from && e.reflectionDate <= f.to && (!f.workdayOnly || e.dayType === 'workday'),
  );
}

export interface Coverage {
  daysInRange: number;
  entries: number;
  daysWithoutEntry: number;
  dayTypes: { workday: number; day_off: number; leave: number; mixed: number; unspecified: number };
}

export function coverage(allEntries: Reflection[], f: Filter): Coverage {
  const inRange = applyFilter(allEntries, { ...f, workdayOnly: false });
  const shown = applyFilter(allEntries, f);
  const dayTypes = { workday: 0, day_off: 0, leave: 0, mixed: 0, unspecified: 0 };
  for (const e of inRange) dayTypes[e.dayType ?? 'unspecified']++;
  const daysInRange = diffDays(f.from, f.to) + 1;
  return { daysInRange, entries: shown.length, daysWithoutEntry: daysInRange - inRange.length, dayTypes };
}

export interface RatingStats {
  answered: number;
  unanswered: number;
  counts: [number, number, number, number, number];
  mean: number | null;
}

export function ratingStats(entries: Reflection[], key: CoreRating | 'initiationDifficulty' | 'stoppingDifficulty'): RatingStats {
  const counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let sum = 0;
  let answered = 0;
  for (const e of entries) {
    const v = e[key];
    if (v === null) continue;
    counts[v - 1]!++;
    sum += v;
    answered++;
  }
  return { answered, unanswered: entries.length - answered, counts, mean: answered ? sum / answered : null };
}

export function trend(entries: Reflection[], key: CoreRating, from: string, to: string): { date: string; value: number | null }[] {
  const byDate = new Map(entries.map((e) => [e.reflectionDate, e[key]] as const));
  return dateRange(from, to).map((date) => ({ date, value: byDate.get(date) ?? null }));
}

export interface FactorStats {
  /** Entries where the field was answered with something other than "Not sure". */
  answered: number;
  unsure: number;
  none: number;
  unanswered: number;
  items: { id: string; label: string; count: number }[];
}

export function factorStats(entries: Reflection[], key: ChoiceDef['key']): FactorStats {
  let answered = 0;
  let unsure = 0;
  let none = 0;
  let unanswered = 0;
  const counts = new Map<string, number>();
  for (const e of entries) {
    const v: Choices = e[key];
    if (v === null) {
      unanswered++;
      continue;
    }
    if (v.includes(UNSURE_ID)) {
      unsure++;
      continue;
    }
    answered++;
    if (v.length === 0) none++;
    for (const id of v) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const items = [...counts.entries()]
    .map(([id, count]) => ({ id, label: choiceLabel(key, id), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { answered, unsure, none, unanswered, items };
}

export interface GroupStat {
  n: number;
  mean: number | null;
}
export interface Comparison {
  outcome: CoreRating;
  withFactor: GroupStat;
  withoutFactor: GroupStat;
  /** withFactor.mean - withoutFactor.mean, only when both groups reach MIN_GROUP. */
  difference: number | null;
  enough: boolean;
}

function group(values: number[]): GroupStat {
  return { n: values.length, mean: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
}

/**
 * Compare an outcome rating on days a factor was chosen vs days it was explicitly not chosen.
 * Days where the field was unanswered or "Not sure" are excluded from both groups.
 */
export function compareFactor(entries: Reflection[], key: 'helpful' | 'barriers', factorId: string): Comparison[] {
  return CORE_RATINGS.map((outcome) => {
    const withV: number[] = [];
    const withoutV: number[] = [];
    for (const e of entries) {
      const v = e[key];
      const r = e[outcome];
      if (v === null || v.includes(UNSURE_ID) || r === null) continue;
      (v.includes(factorId) ? withV : withoutV).push(r);
    }
    const w = group(withV);
    const wo = group(withoutV);
    const enough = w.n >= MIN_GROUP && wo.n >= MIN_GROUP;
    return { outcome, withFactor: w, withoutFactor: wo, enough, difference: enough ? w.mean! - wo.mean! : null };
  });
}

export function comparableFactors(key: 'helpful' | 'barriers'): { id: string; label: string }[] {
  const def = CHOICES[key];
  return [...def.core, ...def.extra].filter((o) => o.id !== 'other' && o.id !== NONE_ID);
}

export interface BaselineDay {
  date: string;
  entry: Reflection | null;
}
export interface Baseline {
  start: string;
  end: string;
  days: BaselineDay[];
  workdayEntries: number;
  unspecifiedEntries: number;
  complete: boolean;
}

/** Coverage from the baseline start until 10 entries marked "Workday", today, or 4 weeks. */
export function baseline(entries: Reflection[], start: string, today: string): Baseline {
  const byDate = new Map(entries.map((e) => [e.reflectionDate, e] as const));
  const days: BaselineDay[] = [];
  let workdayEntries = 0;
  let unspecifiedEntries = 0;
  const hardEnd = addDays(start, 27);
  let d = start;
  while (d <= today && d <= hardEnd) {
    const entry = byDate.get(d) ?? null;
    days.push({ date: d, entry });
    if (entry?.dayType === 'workday') workdayEntries++;
    if (entry && entry.dayType === null) unspecifiedEntries++;
    if (workdayEntries >= BASELINE_WORKDAYS) break;
    d = addDays(d, 1);
  }
  return {
    start,
    end: days.at(-1)?.date ?? start,
    days,
    workdayEntries,
    unspecifiedEntries,
    complete: workdayEntries >= BASELINE_WORKDAYS,
  };
}

/** One decimal place: enough for a 1–5 self-report scale, no more. */
export function fmt1(n: number | null): string {
  return n === null ? '–' : n.toFixed(1);
}

export function fmtDiff(n: number | null): string {
  if (n === null) return '–';
  const r = Math.round(n * 10) / 10;
  if (r === 0) return '0.0';
  return (r > 0 ? '+' : '−') + Math.abs(r).toFixed(1);
}

export function pct(count: number, of: number): string {
  if (!of) return '';
  return `${Math.round((count / of) * 100)}%`;
}

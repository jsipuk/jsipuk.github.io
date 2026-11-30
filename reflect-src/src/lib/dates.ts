/* Calendar-date helpers. A reflection date is a plain local calendar date
   (YYYY-MM-DD) in an IANA timezone. We never derive it by slicing a UTC ISO
   string; we ask Intl for the wall-clock date in the chosen zone.
   Arithmetic on YYYY-MM-DD is done on whole days via Date.UTC, which has no DST. */

export const DEFAULT_TIMEZONE = 'Europe/London';
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Local calendar date of an instant in a timezone, e.g. 2026-03-29. */
export function localDateIn(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year').padStart(4, '0')}-${get('month')}-${get('day')}`;
}

export function todayIn(timezone: string, now: Date = new Date()): string {
  return localDateIn(now, timezone);
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || y > 2999 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toDayNumber(date: string): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`Invalid date: ${date}`);
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

function fromDayNumber(n: number): string {
  const d = new Date(n * 86_400_000);
  return `${String(d.getUTCFullYear()).padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: string, b: string): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(date: string): number {
  // 1970-01-01 was a Thursday (index 3).
  return (((toDayNumber(date) + 3) % 7) + 7) % 7;
}

export function isWeekend(date: string): boolean {
  return weekdayIndex(date) >= 5;
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  const n = diffDays(from, to);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}

export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function firstOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function lastOfMonth(date: string): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  return `${date.slice(0, 7)}-${String(daysInMonth(y, m)).padStart(2, '0')}`;
}

export function addMonths(date: string, months: number): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7)) - 1 + months;
  const ny = y + Math.floor(m / 12);
  const nm = ((m % 12) + 12) % 12 + 1;
  return `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}-01`;
}

/** Monday-start grid of weeks covering a month; null for padding cells. */
export function monthGrid(anyDateInMonth: string): (string | null)[][] {
  const first = firstOfMonth(anyDateInMonth);
  const last = lastOfMonth(anyDateInMonth);
  const cells: (string | null)[] = Array.from({ length: weekdayIndex(first) }, () => null);
  for (const d of dateRange(first, last)) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function asUtcNoon(date: string): Date {
  return new Date(toDayNumber(date) * 86_400_000 + 12 * 3_600_000);
}

export function formatLong(date: string): string {
  return LONG.format(asUtcNoon(date));
}
export function formatShort(date: string): string {
  return SHORT.format(asUtcNoon(date));
}
export function formatMonth(date: string): string {
  return MONTH.format(asUtcNoon(date));
}

/** Human description of an ISO instant in a timezone, e.g. "30 Nov 2026, 17:31". */
export function formatInstant(iso: string, timezone: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

export function isFutureDate(date: string, timezone: string, now: Date = new Date()): boolean {
  return diffDays(todayIn(timezone, now), date) > 0;
}

/** True when an entry was written on a later local day than the date it describes. */
export function isBackfilled(reflectionDate: string, createdAt: string, timezone: string): boolean {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime()) || !isValidTimezone(timezone)) return false;
  return diffDays(reflectionDate, localDateIn(created, timezone)) > 0;
}

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dateRange,
  diffDays,
  isBackfilled,
  isFutureDate,
  isValidDate,
  lastOfMonth,
  localDateIn,
  monthGrid,
  startOfWeek,
  todayIn,
  weekdayIndex,
} from '../src/lib/dates';

describe('localDateIn', () => {
  it('uses the London calendar date, not the UTC date', () => {
    // 23:30 UTC on 30 June is 00:30 BST on 1 July.
    expect(localDateIn(new Date('2026-06-30T23:30:00Z'), 'Europe/London')).toBe('2026-07-01');
    // In winter London = UTC.
    expect(localDateIn(new Date('2026-12-31T23:59:59Z'), 'Europe/London')).toBe('2026-12-31');
    expect(localDateIn(new Date('2027-01-01T00:00:00Z'), 'Europe/London')).toBe('2027-01-01');
  });

  it('handles UK DST transitions', () => {
    // Clocks go forward 01:00 UTC on 29 March 2026.
    expect(localDateIn(new Date('2026-03-29T00:59:59Z'), 'Europe/London')).toBe('2026-03-29');
    expect(localDateIn(new Date('2026-03-28T23:30:00Z'), 'Europe/London')).toBe('2026-03-28');
    // Clocks go back 01:00 UTC on 25 October 2026. 23:30 UTC on 24 Oct = 00:30 BST 25 Oct.
    expect(localDateIn(new Date('2026-10-24T23:30:00Z'), 'Europe/London')).toBe('2026-10-25');
    expect(localDateIn(new Date('2026-10-25T23:30:00Z'), 'Europe/London')).toBe('2026-10-25');
  });

  it('respects other timezones around UTC midnight', () => {
    const t = new Date('2026-11-30T23:30:00Z');
    expect(localDateIn(t, 'UTC')).toBe('2026-11-30');
    expect(localDateIn(t, 'Asia/Tokyo')).toBe('2026-12-01');
    expect(localDateIn(t, 'America/New_York')).toBe('2026-11-30');
    expect(localDateIn(new Date('2026-12-01T03:00:00Z'), 'America/New_York')).toBe('2026-11-30');
  });
});

describe('calendar arithmetic', () => {
  it('validates dates including leap days', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('2026-1-01')).toBe(false);
    expect(isValidDate('2026-04-31')).toBe(false);
    expect(isValidDate(20260101)).toBe(false);
  });

  it('crosses month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // across DST, still whole days
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
    expect(lastOfMonth('2028-02-10')).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
    expect(dateRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });

  it('weeks start on Monday', () => {
    expect(weekdayIndex('2026-11-30')).toBe(0); // Monday
    expect(weekdayIndex('2026-12-06')).toBe(6); // Sunday
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30');
    const grid = monthGrid('2026-11-10');
    // 1 Nov 2026 is a Sunday: six blanks then the 1st.
    expect(grid[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid.at(-1)![0]).toBe('2026-11-30');
  });

  it('rejects future dates in the selected timezone', () => {
    const now = new Date('2026-11-30T23:30:00Z');
    expect(isFutureDate('2026-12-01', 'Europe/London', now)).toBe(true);
    expect(isFutureDate('2026-11-30', 'Europe/London', now)).toBe(false);
    // Already 1 December in Tokyo.
    expect(isFutureDate('2026-12-01', 'Asia/Tokyo', now)).toBe(false);
    expect(todayIn('Europe/London', now)).toBe('2026-11-30');
  });

  it('detects backfilled entries using the recorded timezone', () => {
    expect(isBackfilled('2026-11-27', '2026-11-30T09:00:00.000Z', 'Europe/London')).toBe(true);
    expect(isBackfilled('2026-11-30', '2026-11-30T17:25:00.000Z', 'Europe/London')).toBe(false);
    // Written at 00:30 BST on 1 July for 30 June: a later local day.
    expect(isBackfilled('2026-06-30', '2026-06-30T23:30:00.000Z', 'Europe/London')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { applyFilter, baseline, compareFactor, coverage, factorStats, fmtDiff, ratingStats, trend } from '../src/lib/insights';
import { entry } from './fixtures';

describe('insights', () => {
  const entries = [
    entry('2026-11-02', { energy: 2, dayType: 'workday', helpful: ['interest'] }),
    entry('2026-11-03', { energy: null, focus: 4, dayType: 'workday', helpful: ['unsure'] }),
    entry('2026-11-04', { energy: 4, dayType: 'day_off', helpful: [] }),
    entry('2026-11-05', { energy: 5, helpful: null }),
  ];

  it('rating stats exclude unanswered from the denominator', () => {
    const s = ratingStats(entries, 'energy');
    expect(s.answered).toBe(3);
    expect(s.unanswered).toBe(1);
    expect(s.mean).toBeCloseTo(11 / 3);
    expect(s.counts).toEqual([0, 1, 0, 1, 1]);
    expect(ratingStats([], 'energy').mean).toBeNull();
  });

  it('factor stats separate answered, none, unsure and unanswered', () => {
    const s = factorStats(entries, 'helpful');
    expect(s).toMatchObject({ answered: 2, none: 1, unsure: 1, unanswered: 1 });
    expect(s.items).toEqual([{ id: 'interest', label: 'Interest', count: 1 }]);
  });

  it('coverage counts missing days neutrally and day types explicitly', () => {
    const c = coverage(entries, { from: '2026-11-01', to: '2026-11-07', workdayOnly: false });
    expect(c).toMatchObject({ daysInRange: 7, entries: 4, daysWithoutEntry: 3 });
    expect(c.dayTypes).toEqual({ workday: 2, day_off: 1, leave: 0, mixed: 0, unspecified: 1 });
  });

  it('workday filter uses the explicit day type, not the weekday', () => {
    const f = applyFilter(entries, { from: '2026-11-01', to: '2026-11-30', workdayOnly: true });
    expect(f.map((e) => e.reflectionDate)).toEqual(['2026-11-02', '2026-11-03']);
  });

  it('trend keeps gaps as null, never zero', () => {
    const t = trend(entries, 'energy', '2026-11-01', '2026-11-05');
    expect(t.map((p) => p.value)).toEqual([null, 2, null, 4, 5]);
  });

  it('comparisons need 5 in each group and exclude unsure/unanswered', () => {
    const few = compareFactor(entries, 'helpful', 'interest');
    expect(few[0]!.enough).toBe(false);
    expect(few[0]!.difference).toBeNull();
    // energy: with=[2], without=[4] (the [] day); unsure and null days excluded.
    expect(few[0]!.withFactor.n).toBe(1);
    expect(few[0]!.withoutFactor.n).toBe(1);

    const many = [
      ...[1, 2, 3, 4, 5].map((d) => entry(`2026-10-0${d}`, { energy: 4, barriers: ['meetings'] })),
      ...[6, 7, 8, 9].map((d) => entry(`2026-10-0${d}`, { energy: 2, barriers: ['boredom'] })),
      entry('2026-10-10', { energy: 2, barriers: [] }),
      entry('2026-10-11', { energy: 1, barriers: ['unsure'] }),
      entry('2026-10-12', { energy: 1, barriers: null }),
    ];
    const c = compareFactor(many, 'barriers', 'meetings')[0]!;
    expect(c.withFactor).toEqual({ n: 5, mean: 4 });
    expect(c.withoutFactor).toEqual({ n: 5, mean: 2 });
    expect(c.enough).toBe(true);
    expect(fmtDiff(c.difference)).toBe('+2.0');
  });

  it('baseline counts entries marked Workday and stops at ten', () => {
    const list = Array.from({ length: 14 }, (_, i) => entry(`2026-11-${String(i + 2).padStart(2, '0')}`, { dayType: i % 7 < 5 ? 'workday' : 'day_off', energy: 3 }));
    const b = baseline(list, '2026-11-02', '2026-11-30');
    expect(b.workdayEntries).toBe(10);
    expect(b.complete).toBe(true);
    expect(b.end).toBe('2026-11-13');
    const partial = baseline(list.slice(0, 3), '2026-11-02', '2026-11-05');
    expect(partial.days.map((d) => d.entry !== null)).toEqual([true, true, true, false]);
    expect(partial.complete).toBe(false);
  });
});

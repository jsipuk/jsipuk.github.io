import { describe, expect, it } from 'vitest';
import {
  buildAssessmentJson,
  buildBackup,
  buildCsv,
  buildMarkdown,
  csvCell,
  parseBackup,
  planImport,
  resolveMerge,
  SELF_REPORT_STATEMENT,
  type AssessmentOptions,
} from '../src/lib/exports';
import { ValidationError } from '../src/lib/reflection';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { entry } from './fixtures';

const SECRET = 'SYNTHETIC-PRIVATE-NOTE-123';
const entries = [
  entry('2026-11-02', { energy: 2, dayType: 'workday', helpful: ['interest', 'other'], helpfulOther: 'tea', note: SECRET }),
  entry('2026-11-03', { focus: 4, barriers: [], engagedText: 'puzzle work' }),
];
const opts: AssessmentOptions = {
  from: '2026-11-01',
  to: '2026-11-07',
  workdayOnly: false,
  includeText: false,
  includeDates: true,
  includeDailyRows: true,
  includeAggregates: true,
  timezone: 'Europe/London',
};

describe('backup round trip', () => {
  it('exports and re-imports identical entries', () => {
    const text = JSON.stringify(buildBackup(entries, DEFAULT_SETTINGS, null));
    const parsed = parseBackup(text);
    expect(parsed.reflections).toEqual(entries);
    const plan = planImport(entries, parsed.reflections);
    expect(plan).toMatchObject({ total: 2, newCount: 0, identicalCount: 2, conflictDates: [] });
    expect(resolveMerge(entries, parsed.reflections, 'use-imported')).toEqual([]);
  });

  it('drafts are only included when asked', () => {
    expect('drafts' in buildBackup(entries, DEFAULT_SETTINGS, null)).toBe(false);
    expect(buildBackup(entries, DEFAULT_SETTINGS, []).drafts).toEqual([]);
  });

  it('detects conflicts and resolves them by the chosen rule', () => {
    const local = [entry('2026-11-02', { energy: 1 }, '2026-11-02T18:00:00.000Z')];
    const incoming = [entry('2026-11-02', { energy: 5 }, '2026-11-02T17:00:00.000Z'), entry('2026-11-04', { energy: 3 })];
    const plan = planImport(local, incoming);
    expect(plan.conflictDates).toEqual(['2026-11-02']);
    expect(plan.newCount).toBe(1);
    expect(resolveMerge(local, incoming, 'keep-existing').map((r) => r.reflectionDate)).toEqual(['2026-11-04']);
    expect(resolveMerge(local, incoming, 'use-imported').map((r) => r.reflectionDate)).toEqual(['2026-11-02', '2026-11-04']);
    // Local is newer, so "newest" keeps local.
    expect(resolveMerge(local, incoming, 'newest').map((r) => r.reflectionDate)).toEqual(['2026-11-04']);
  });

  it.each([
    ['not JSON', '{nope'],
    ['wrong format', JSON.stringify({ format: 'other' })],
    ['assessment file', JSON.stringify({ format: 'reflect-assessment' })],
    ['array', '[]'],
    ['future version', JSON.stringify({ format: 'reflect-backup', formatVersion: 2, schemaVersion: 1, reflections: [] })],
    ['script in rating', JSON.stringify({ format: 'reflect-backup', formatVersion: 1, schemaVersion: 1, reflections: [{ ...entries[0], energy: '<script>alert(1)</script>' }] })],
    ['duplicate dates', JSON.stringify({ format: 'reflect-backup', formatVersion: 1, schemaVersion: 1, reflections: [entries[0], entries[0]] })],
    ['proto pollution', `{"format":"reflect-backup","formatVersion":1,"schemaVersion":1,"reflections":[{"__proto__":{"admin":true}}]}`],
    ['too large', 'x'.repeat(5 * 1024 * 1024 + 1)],
  ])('rejects %s', (_n, text) => {
    expect(() => parseBackup(text)).toThrow(ValidationError);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe('CSV', () => {
  it('neutralises formulas and quotes correctly', () => {
    expect(csvCell('=HYPERLINK("http://x")')).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(3)).toBe('3');
    expect(csvCell([])).toBe('[]');
    expect(csvCell(['a', 'b'])).toBe('"[""a"",""b""]"');
    expect(csvCell('Café — ünïcode')).toBe('Café — ünïcode');
  });

  it('has a BOM, header and one row per entry with nulls empty', () => {
    const csv = buildCsv(entries);
    expect(csv.startsWith('﻿reflectionDate,')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[2]!.startsWith('2026-11-03,,,4,')).toBe(true);
  });
});

describe('assessment exports', () => {
  it('markdown excludes typed text by default and carries the statement', () => {
    const md = buildMarkdown(entries, opts);
    expect(md).toContain(SELF_REPORT_STATEMENT);
    expect(md).not.toContain(SECRET);
    expect(md).not.toContain('tea');
    expect(md).not.toContain('puzzle');
    expect(md).toContain('| Energy (1 very low, 5 very high) | 1 | 1 | 2.0 |');
  });

  it('markdown includes notes only when chosen, escaped', () => {
    const md = buildMarkdown([entry('2026-11-02', { note: 'a | b <b>x</b>' })], { ...opts, includeText: true });
    expect(md).toContain('a \\| b \\<b\\>x\\</b\\>');
  });

  it('assessment JSON excludes free text, ids and timestamps by default', () => {
    const json = JSON.stringify(buildAssessmentJson(entries, opts));
    expect(json).not.toContain(SECRET);
    expect(json).not.toContain('tea');
    expect(json).not.toContain(entries[0]!.id);
    expect(json).not.toContain('createdAt');
    expect(json).not.toContain('T17:30');
    expect(json).toContain(SELF_REPORT_STATEMENT);
  });

  it('assessment JSON can omit dates and include text deliberately', () => {
    const a = buildAssessmentJson(entries, { ...opts, includeDates: false, includeText: true }) as { rows: Record<string, unknown>[] };
    expect(a.rows[0]).toMatchObject({ dayIndex: 2, note: SECRET });
    expect(JSON.stringify(a)).not.toContain('2026-11-02');
  });
});

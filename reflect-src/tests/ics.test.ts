import { describe, expect, it } from 'vitest';
import { buildIcs, firstOccurrence, foldLine, icsEscape } from '../src/lib/ics';

const base = {
  title: 'Reflect – 30-second check-in',
  time: '17:25',
  days: [0, 1, 2, 3, 4],
  timezone: 'Europe/London',
  url: 'https://reflect.example/',
  uid: 'test-uid@reflect',
  now: new Date('2026-11-28T10:00:00Z'),
};

describe('ics', () => {
  it('builds a weekday 17:25 London event with DST rules', () => {
    const ics = buildIcs({ ...base, today: '2026-11-28' }); // Saturday
    expect(ics).toContain('DTSTART;TZID=Europe/London:20261130T172500'); // next Monday
    expect(ics).toContain('RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=MO,TU,WE,TH,FR');
    expect(ics).toContain('TZID:Europe/London');
    expect(ics).toContain('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU');
    expect(ics).toContain('RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU');
    expect(ics).toContain('DTSTAMP:20261128T100000Z');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('picks the first matching day', () => {
    expect(firstOccurrence('2026-12-02', [0, 1, 2, 3, 4])).toBe('2026-12-02');
    expect(firstOccurrence('2026-12-05', [0])).toBe('2026-12-07');
  });

  it('folds long lines without breaking multi-byte characters', () => {
    const line = 'SUMMARY:' + '–'.repeat(60);
    const folded = foldLine(line);
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });

  it('escapes text values', () => {
    expect(icsEscape('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne');
  });

  it('refuses an empty day list', () => {
    expect(() => buildIcs({ ...base, today: '2026-11-28', days: [] })).toThrow();
  });
});

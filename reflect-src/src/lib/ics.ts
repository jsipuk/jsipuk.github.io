/* A recurring calendar event as a reminder alternative. The person imports it
   themselves; Reflect never schedules anything. */
import { addDays, weekdayIndex } from './dates';

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

const LONDON_VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/London',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0000',
  'TZOFFSETTO:+0100',
  'TZNAME:BST',
  'DTSTART:19700329T010000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0000',
  'TZNAME:GMT',
  'DTSTART:19701025T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Fold to 75 octets per line (RFC 5545 3.1) without splitting UTF-8 characters. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let curBytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (curBytes + b > limit) {
      out.push(cur);
      cur = '';
      curBytes = 0;
    }
    cur += ch;
    curBytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

/** First date on or after `today` whose weekday is in `days` (0 = Monday). */
export function firstOccurrence(today: string, days: number[]): string {
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (days.includes(weekdayIndex(d))) return d;
  }
  return today;
}

export interface IcsOptions {
  title: string;
  time: string; // HH:MM
  days: number[]; // 0 = Monday
  timezone: string;
  url: string;
  today: string;
  uid: string;
  now?: Date;
}

export function buildIcs(o: IcsOptions): string {
  if (o.days.length === 0) throw new Error('Choose at least one day.');
  const start = firstOccurrence(o.today, o.days);
  const [hh, mm] = o.time.split(':');
  const dtstart = `${start.replace(/-/g, '')}T${hh}${mm}00`;
  const stamp = (o.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const byday = [...o.days].sort().map((d) => BYDAY[d]).join(',');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Reflect//Reminder 1.0//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(o.timezone === 'Europe/London' ? LONDON_VTIMEZONE : []),
    'BEGIN:VEVENT',
    `UID:${o.uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${o.timezone}:${dtstart}`,
    'DURATION:PT5M',
    `RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=${byday}`,
    `SUMMARY:${icsEscape(o.title)}`,
    `URL:${o.url}`,
    `DESCRIPTION:${icsEscape(`Open Reflect from your Home Screen: ${o.url}`)}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(o.title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

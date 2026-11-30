import { isValidDate, isValidTimezone } from './dates';
import {
  CHOICES,
  DAY_TYPES,
  FOCUS_PERIODS,
  INTENDED_DELAY,
  KNOWN_QUESTIONNAIRE_VERSIONS,
  MEETING_LOADS,
  NOTE_MAX,
  OTHER_ID,
  QUESTIONNAIRE_VERSION,
  SCHEMA_VERSION,
  TEXT_SHORT_MAX,
  UNSURE_ID,
  allowedIds,
  type ChoiceDef,
  type DayType,
  type FocusPeriod,
  type IntendedDelay,
  type MeetingLoad,
} from './schema';

export type Rating = 1 | 2 | 3 | 4 | 5 | null;
export type Choices = string[] | null;

/** The answer fields: what a person fills in. */
export interface Answers {
  energy: Rating;
  focus: Rating;
  achievement: Rating;
  helpful: Choices;
  barriers: Choices;
  helpfulOther: string | null;
  barriersOther: string | null;
  engagedTaskTypes: Choices;
  deferredTaskTypes: Choices;
  engagedText: string | null;
  deferredText: string | null;
  intendedDelay: IntendedDelay | null;
  delayReasons: Choices;
  initiationDifficulty: Rating;
  stoppingDifficulty: Rating;
  dayType: DayType | null;
  meetingLoad: MeetingLoad | null;
  bestFocusPeriod: FocusPeriod | null;
  note: string | null;
}

export interface Reflection extends Answers {
  schemaVersion: typeof SCHEMA_VERSION;
  questionnaireVersion: string;
  id: string;
  reflectionDate: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export const RATING_KEYS = ['energy', 'focus', 'achievement', 'initiationDifficulty', 'stoppingDifficulty'] as const;
export const CHOICE_KEYS = ['helpful', 'barriers', 'engagedTaskTypes', 'deferredTaskTypes', 'delayReasons'] as const;
export const SHORT_TEXT_KEYS = ['helpfulOther', 'barriersOther', 'engagedText', 'deferredText'] as const;
export const FREE_TEXT_KEYS = [...SHORT_TEXT_KEYS, 'note'] as const;

export function emptyAnswers(): Answers {
  return {
    energy: null,
    focus: null,
    achievement: null,
    helpful: null,
    barriers: null,
    helpfulOther: null,
    barriersOther: null,
    engagedTaskTypes: null,
    deferredTaskTypes: null,
    engagedText: null,
    deferredText: null,
    intendedDelay: null,
    delayReasons: null,
    initiationDifficulty: null,
    stoppingDifficulty: null,
    dayType: null,
    meetingLoad: null,
    bestFocusPeriod: null,
    note: null,
  };
}

export function pickAnswers(r: Answers): Answers {
  const out = emptyAnswers();
  for (const k of Object.keys(out) as (keyof Answers)[]) {
    (out as unknown as Record<string, unknown>)[k] = r[k] ?? null;
  }
  return out;
}

function blank(s: string | null): boolean {
  return s === null || s.trim() === '';
}

/** At least one explicit answer, including "Not sure", "Nothing significant" or a day type. */
export function hasMeaningfulAnswer(a: Answers): boolean {
  if (RATING_KEYS.some((k) => a[k] !== null)) return true;
  if (CHOICE_KEYS.some((k) => a[k] !== null)) return true;
  if (FREE_TEXT_KEYS.some((k) => !blank(a[k]))) return true;
  return a.intendedDelay !== null || a.dayType !== null || a.meetingLoad !== null || a.bestFocusPeriod !== null;
}

/**
 * Toggle a chip. "none" (stored as []) and "unsure" (['unsure']) are mutually
 * exclusive with everything else. Removing the last choice returns null (unanswered).
 */
export function toggleChoice(current: Choices, id: string): Choices {
  if (id === 'none') return current !== null && current.length === 0 ? null : [];
  if (id === UNSURE_ID) return current?.length === 1 && current[0] === UNSURE_ID ? null : [UNSURE_ID];
  const base = (current ?? []).filter((x) => x !== UNSURE_ID);
  const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  return next.length === 0 ? null : next;
}

export function isNoneSelected(v: Choices): boolean {
  return v !== null && v.length === 0;
}

function cleanText(s: string | null, max: number): string | null {
  if (s === null) return null;
  const t = s.replace(/\r\n?/g, '\n').trim();
  if (t === '') return null;
  return Array.from(t).slice(0, max).join('');
}

/** Normalise answers before saving: trim text, drop hidden dependent fields. */
export function normaliseAnswers(a: Answers): Answers {
  const out = pickAnswers(a);
  out.helpfulOther = out.helpful?.includes(OTHER_ID) ? cleanText(out.helpfulOther, TEXT_SHORT_MAX) : null;
  out.barriersOther = out.barriers?.includes(OTHER_ID) ? cleanText(out.barriersOther, TEXT_SHORT_MAX) : null;
  out.engagedText = cleanText(out.engagedText, TEXT_SHORT_MAX);
  out.deferredText = cleanText(out.deferredText, TEXT_SHORT_MAX);
  out.note = cleanText(out.note, NOTE_MAX);
  if (out.intendedDelay !== 'yes') out.delayReasons = null;
  for (const k of CHOICE_KEYS) {
    const v = out[k];
    if (v) out[k] = Array.from(new Set(v));
  }
  return out;
}

export function newId(): string {
  const c: Crypto = globalThis.crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function buildReflection(
  answers: Answers,
  reflectionDate: string,
  timezone: string,
  existing: Reflection | null,
  now: Date = new Date(),
): Reflection {
  const iso = now.toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    questionnaireVersion: QUESTIONNAIRE_VERSION,
    id: existing?.id ?? newId(),
    reflectionDate,
    // Keep the timezone an entry was first recorded in, so past dates stay stable.
    timezone: existing?.timezone ?? timezone,
    createdAt: existing?.createdAt ?? iso,
    updatedAt: iso,
    ...normaliseAnswers(answers),
  };
}

/* ---------- Runtime validation (used for imports and on read) ---------- */

export class ValidationError extends Error {}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ID_RE = /^[A-Za-z0-9-]{8,64}$/;

function isRating(v: unknown): v is Rating {
  return v === null || (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5);
}

function checkText(v: unknown, max: number, field: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') throw new ValidationError(`${field} must be text or empty.`);
  if (Array.from(v).length > max) throw new ValidationError(`${field} is longer than ${max} characters.`);
  return v;
}

function checkChoices(v: unknown, def: ChoiceDef): Choices {
  if (v === null || v === undefined) return null;
  if (!Array.isArray(v)) throw new ValidationError(`${def.key} must be a list or empty.`);
  if (v.length > 40) throw new ValidationError(`${def.key} has too many items.`);
  const allowed = allowedIds(def);
  const seen = new Set<string>();
  for (const item of v) {
    if (typeof item !== 'string' || !allowed.has(item)) throw new ValidationError(`${def.key} contains an unknown choice.`);
    if (seen.has(item)) throw new ValidationError(`${def.key} contains a duplicate.`);
    seen.add(item);
  }
  if (seen.has(UNSURE_ID) && v.length > 1) throw new ValidationError(`${def.key} mixes "Not sure" with other choices.`);
  if (v.length === 0 && def.noneLabel === null) throw new ValidationError(`${def.key} cannot be an empty list.`);
  return v as string[];
}

function checkEnum<T extends string>(v: unknown, list: readonly { id: T }[], field: string): T | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' || !list.some((o) => o.id === v)) throw new ValidationError(`${field} has an unknown value.`);
  return v as T;
}

/** Validate an unknown value as a Reflection. Returns a clean copy with only known keys. */
export function validateReflection(raw: unknown): Reflection {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ValidationError('Entry is not an object.');
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== SCHEMA_VERSION) throw new ValidationError('Unsupported entry schema version.');
  if (typeof r.questionnaireVersion !== 'string' || !(KNOWN_QUESTIONNAIRE_VERSIONS as readonly string[]).includes(r.questionnaireVersion)) {
    throw new ValidationError('Unknown questionnaire version.');
  }
  if (typeof r.id !== 'string' || !ID_RE.test(r.id)) throw new ValidationError('Entry id is invalid.');
  if (!isValidDate(r.reflectionDate)) throw new ValidationError('Reflection date is invalid.');
  if (typeof r.timezone !== 'string' || r.timezone.length > 64 || !isValidTimezone(r.timezone)) throw new ValidationError('Timezone is invalid.');
  for (const k of ['createdAt', 'updatedAt'] as const) {
    const v = r[k];
    if (typeof v !== 'string' || !ISO_INSTANT.test(v) || Number.isNaN(Date.parse(v))) throw new ValidationError(`${k} is not a UTC timestamp.`);
  }
  for (const k of RATING_KEYS) if (!isRating(r[k] ?? null)) throw new ValidationError(`${k} must be 1–5 or empty.`);

  const out: Reflection = {
    schemaVersion: SCHEMA_VERSION,
    questionnaireVersion: r.questionnaireVersion,
    id: r.id,
    reflectionDate: r.reflectionDate as string,
    timezone: r.timezone,
    createdAt: r.createdAt as string,
    updatedAt: r.updatedAt as string,
    energy: (r.energy ?? null) as Rating,
    focus: (r.focus ?? null) as Rating,
    achievement: (r.achievement ?? null) as Rating,
    initiationDifficulty: (r.initiationDifficulty ?? null) as Rating,
    stoppingDifficulty: (r.stoppingDifficulty ?? null) as Rating,
    helpful: checkChoices(r.helpful, CHOICES.helpful),
    barriers: checkChoices(r.barriers, CHOICES.barriers),
    engagedTaskTypes: checkChoices(r.engagedTaskTypes, CHOICES.engagedTaskTypes),
    deferredTaskTypes: checkChoices(r.deferredTaskTypes, CHOICES.deferredTaskTypes),
    delayReasons: checkChoices(r.delayReasons, CHOICES.delayReasons),
    helpfulOther: checkText(r.helpfulOther, TEXT_SHORT_MAX, 'helpfulOther'),
    barriersOther: checkText(r.barriersOther, TEXT_SHORT_MAX, 'barriersOther'),
    engagedText: checkText(r.engagedText, TEXT_SHORT_MAX, 'engagedText'),
    deferredText: checkText(r.deferredText, TEXT_SHORT_MAX, 'deferredText'),
    note: checkText(r.note, NOTE_MAX, 'note'),
    intendedDelay: checkEnum(r.intendedDelay, INTENDED_DELAY, 'intendedDelay'),
    dayType: checkEnum(r.dayType, DAY_TYPES, 'dayType'),
    meetingLoad: checkEnum(r.meetingLoad, MEETING_LOADS, 'meetingLoad'),
    bestFocusPeriod: checkEnum(r.bestFocusPeriod, FOCUS_PERIODS, 'bestFocusPeriod'),
  };
  if (Date.parse(out.updatedAt) < Date.parse(out.createdAt)) throw new ValidationError('updatedAt is before createdAt.');
  return out;
}

/** Validate a draft's answer payload (lenient on text length so nothing typed is lost). */
export function validateAnswers(raw: unknown): Answers {
  if (typeof raw !== 'object' || raw === null) throw new ValidationError('Draft is not an object.');
  const r = raw as Record<string, unknown>;
  const a = emptyAnswers();
  for (const k of RATING_KEYS) a[k] = isRating(r[k] ?? null) ? ((r[k] ?? null) as Rating) : null;
  for (const k of CHOICE_KEYS) {
    try {
      a[k] = checkChoices(r[k], CHOICES[k]);
    } catch {
      a[k] = null;
    }
  }
  for (const k of FREE_TEXT_KEYS) a[k] = typeof r[k] === 'string' ? (r[k] as string) : null;
  a.intendedDelay = INTENDED_DELAY.some((o) => o.id === r.intendedDelay) ? (r.intendedDelay as IntendedDelay) : null;
  a.dayType = DAY_TYPES.some((o) => o.id === r.dayType) ? (r.dayType as DayType) : null;
  a.meetingLoad = MEETING_LOADS.some((o) => o.id === r.meetingLoad) ? (r.meetingLoad as MeetingLoad) : null;
  a.bestFocusPeriod = FOCUS_PERIODS.some((o) => o.id === r.bestFocusPeriod) ? (r.bestFocusPeriod as FocusPeriod) : null;
  return a;
}

export function answersEqual(a: Answers, b: Answers): boolean {
  return JSON.stringify(pickAnswers(a)) === JSON.stringify(pickAnswers(b));
}

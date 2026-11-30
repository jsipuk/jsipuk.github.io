import { diffDays, formatLong, isBackfilled, isValidDate } from './dates';
import { coverage, factorStats, ratingStats, type Filter } from './insights';
import { FREE_TEXT_KEYS, validateReflection, ValidationError, type Reflection } from './reflection';
import {
  CHOICES,
  DAY_TYPES,
  FOCUS_PERIODS,
  INTENDED_DELAY,
  MEETING_LOADS,
  QUESTIONNAIRE_VERSION,
  RATINGS,
  SCHEMA_VERSION,
  choiceLabel,
  labelOf,
  type ChoiceDef,
} from './schema';
import { sanitiseSettings, type Settings } from './settings';
import type { Draft } from './db';

export const SELF_REPORT_STATEMENT = 'Self-reported observations, not verified work activity or clinical evidence.';
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ENTRIES = 20_000;

/* ---------------- Full backup ---------------- */

export interface Backup {
  format: 'reflect-backup';
  formatVersion: 1;
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  notice: string;
  settings: Settings;
  reflections: Reflection[];
  drafts?: Draft[];
}

export function buildBackup(entries: Reflection[], settings: Settings, drafts: Draft[] | null, now = new Date()): Backup {
  const b: Backup = {
    format: 'reflect-backup',
    formatVersion: 1,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    notice: 'Plain text. Contains your personal reflections. Store it somewhere private.',
    settings,
    reflections: entries,
  };
  if (drafts) b.drafts = drafts;
  return b;
}

export interface ParsedBackup {
  reflections: Reflection[];
  settings: Settings | null;
  draftsIgnored: number;
}

/** Parse and fully validate a backup. Throws ValidationError with a content-free message. */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_IMPORT_BYTES) throw new ValidationError('The file is larger than 5 MB, which is too big for a Reflect backup.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ValidationError('The file is not valid JSON.');
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new ValidationError('This is not a Reflect backup.');
  const d = data as Record<string, unknown>;
  if (d.format === 'reflect-assessment') throw new ValidationError('This is an assessment export, not a backup. Only backups can be imported.');
  if (d.format !== 'reflect-backup') throw new ValidationError('This is not a Reflect backup.');
  if (d.formatVersion !== 1 || d.schemaVersion !== SCHEMA_VERSION) throw new ValidationError('This backup was made by a different version of Reflect.');
  if (!Array.isArray(d.reflections)) throw new ValidationError('The backup has no list of reflections.');
  if (d.reflections.length > MAX_IMPORT_ENTRIES) throw new ValidationError('The backup has too many entries.');
  const seen = new Set<string>();
  const reflections = d.reflections.map((r, i) => {
    try {
      const v = validateReflection(r);
      if (seen.has(v.reflectionDate)) throw new ValidationError('two entries share a date');
      seen.add(v.reflectionDate);
      return v;
    } catch (e) {
      const why = e instanceof Error ? e.message : 'invalid';
      throw new ValidationError(`Entry ${i + 1} is not valid (${why}). Nothing was imported.`);
    }
  });
  const settings = d.settings === undefined ? null : sanitiseSettings(d.settings);
  return { reflections, settings, draftsIgnored: Array.isArray(d.drafts) ? d.drafts.length : 0 };
}

export type ConflictChoice = 'keep-existing' | 'use-imported' | 'newest';

export interface ImportPlan {
  total: number;
  from: string | null;
  to: string | null;
  newCount: number;
  identicalCount: number;
  conflictDates: string[];
}

function canonical(r: Reflection): string {
  const rec = r as unknown as Record<string, unknown>;
  return JSON.stringify(Object.keys(rec).sort().map((k) => [k, rec[k]]));
}

function sameContent(a: Reflection, b: Reflection): boolean {
  return canonical(a) === canonical(b);
}

export function planImport(existing: Reflection[], incoming: Reflection[]): ImportPlan {
  const byDate = new Map(existing.map((e) => [e.reflectionDate, e] as const));
  let newCount = 0;
  let identicalCount = 0;
  const conflictDates: string[] = [];
  for (const r of incoming) {
    const cur = byDate.get(r.reflectionDate);
    if (!cur) newCount++;
    else if (sameContent(cur, r)) identicalCount++;
    else conflictDates.push(r.reflectionDate);
  }
  const dates = incoming.map((r) => r.reflectionDate).sort();
  return { total: incoming.length, from: dates[0] ?? null, to: dates.at(-1) ?? null, newCount, identicalCount, conflictDates: conflictDates.sort() };
}

/** Entries to write for a merge. Existing entries are never changed unless the chosen rule says so. */
export function resolveMerge(existing: Reflection[], incoming: Reflection[], choice: ConflictChoice): Reflection[] {
  const byDate = new Map(existing.map((e) => [e.reflectionDate, e] as const));
  const out: Reflection[] = [];
  for (const r of incoming) {
    const cur = byDate.get(r.reflectionDate);
    if (!cur) out.push(r);
    else if (sameContent(cur, r)) continue;
    else if (choice === 'use-imported') out.push(r);
    else if (choice === 'newest' && Date.parse(r.updatedAt) > Date.parse(cur.updatedAt)) out.push(r);
  }
  return out;
}

/* ---------------- CSV ---------------- */

const CSV_COLUMNS = [
  'reflectionDate',
  'dayType',
  'energy',
  'focus',
  'achievement',
  'helpful',
  'helpfulOther',
  'barriers',
  'barriersOther',
  'engagedTaskTypes',
  'engagedText',
  'deferredTaskTypes',
  'deferredText',
  'intendedDelay',
  'delayReasons',
  'initiationDifficulty',
  'stoppingDifficulty',
  'meetingLoad',
  'bestFocusPeriod',
  'note',
  'timezone',
  'createdAt',
  'updatedAt',
  'questionnaireVersion',
] as const;

/** Neutralise spreadsheet formulas and quote as needed (RFC 4180). */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = Array.isArray(value) ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s) || /^\s|\s$/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv(entries: Reflection[]): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const e of entries) lines.push(CSV_COLUMNS.map((c) => csvCell(e[c])).join(','));
  // BOM so spreadsheet apps read UTF-8 correctly; CRLF per RFC 4180.
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/* ---------------- Assessment exports ---------------- */

export interface AssessmentOptions {
  from: string;
  to: string;
  workdayOnly: boolean;
  includeText: boolean;
  includeDates: boolean;
  includeDailyRows: boolean;
  includeAggregates: boolean;
  timezone: string;
}

function selectRange(entries: Reflection[], o: AssessmentOptions): Reflection[] {
  return entries.filter((e) => e.reflectionDate >= o.from && e.reflectionDate <= o.to && (!o.workdayOnly || e.dayType === 'workday'));
}

function mdEscape(s: string): string {
  return s
    .replace(/\r?\n/g, ' ')
    .replace(/([\\`*_[\]{}<>|#])/g, '\\$1')
    .trim();
}

function listLabels(key: ChoiceDef['key'], v: string[] | null): string {
  if (v === null) return '–';
  if (v.length === 0) return CHOICES[key].noneLabel ?? 'None';
  return v.map((id) => choiceLabel(key, id)).join(', ');
}

function factorTable(entries: Reflection[], key: ChoiceDef['key']): string[] {
  const s = factorStats(entries, key);
  const lines = [
    `Answered: ${s.answered} of ${entries.length} reflections. Not sure: ${s.unsure}. Unanswered: ${s.unanswered}.` +
      (CHOICES[key].noneLabel ? ` "${CHOICES[key].noneLabel}": ${s.none}.` : ''),
    '',
  ];
  if (s.items.length === 0) {
    lines.push('No specific choices recorded.');
    return lines;
  }
  lines.push('| Choice | Count | Of answered |', '|---|---:|---:|');
  for (const it of s.items) lines.push(`| ${mdEscape(it.label)} | ${it.count} | ${it.count} / ${s.answered} |`);
  return lines;
}

export function buildMarkdown(entries: Reflection[], o: AssessmentOptions): string {
  const rows = selectRange(entries, o);
  const f: Filter = { from: o.from, to: o.to, workdayOnly: o.workdayOnly };
  const cov = coverage(entries, f);
  const out: string[] = [];
  out.push('# Reflect: self-report summary', '');
  out.push(`> ${SELF_REPORT_STATEMENT}`, '');
  if (o.includeDates) out.push(`- Range: ${formatLong(o.from)} to ${formatLong(o.to)} (${cov.daysInRange} calendar days)`);
  else out.push(`- Range: ${cov.daysInRange} calendar days (dates omitted)`);
  out.push(`- Timezone used for dates: ${o.timezone}`);
  out.push(`- Filter: ${o.workdayOnly ? 'only reflections marked "Workday"' : 'all day types'}`);
  out.push(`- Questionnaire version: ${QUESTIONNAIRE_VERSION}`, '');

  out.push('## Coverage', '');
  out.push(`- Reflections included: ${rows.length}`);
  out.push(`- Calendar days in range with no reflection: ${cov.daysWithoutEntry} (not counted as anything)`);
  out.push(
    `- Day type across all reflections in range: workday ${cov.dayTypes.workday}, day off ${cov.dayTypes.day_off}, leave ${cov.dayTypes.leave}, mixed ${cov.dayTypes.mixed}, not specified ${cov.dayTypes.unspecified}`,
  );
  out.push(`- Reflections written on a later day than the day they describe: ${rows.filter((r) => isBackfilled(r.reflectionDate, r.createdAt, r.timezone)).length}`, '');

  out.push('## Ratings (1 to 5)', '');
  out.push('| Measure | Answered | Unanswered | Mean | 1 | 2 | 3 | 4 | 5 |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const key of ['energy', 'focus', 'achievement', 'initiationDifficulty', 'stoppingDifficulty'] as const) {
    const s = ratingStats(rows, key);
    const a = RATINGS[key].anchors;
    out.push(
      `| ${RATINGS[key].prompt} (1 ${a[0].toLowerCase()}, 5 ${a[2].toLowerCase()}) | ${s.answered} | ${s.unanswered} | ${s.mean === null ? '–' : s.mean.toFixed(1)} | ${s.counts.join(' | ')} |`,
    );
  }
  out.push('');
  out.push('## What helped', '', ...factorTable(rows, 'helpful'), '');
  out.push('## What got in the way', '', ...factorTable(rows, 'barriers'), '');
  out.push('## What drew them in', '', ...factorTable(rows, 'engagedTaskTypes'), '');
  out.push('## What was put off', '', ...factorTable(rows, 'deferredTaskTypes'), '');
  const delay = { yes: 0, no: 0, unsure: 0, unanswered: 0 };
  for (const r of rows) delay[r.intendedDelay ?? 'unanswered']++;
  out.push('## Put off something intended', '');
  out.push(`Yes ${delay.yes}, no ${delay.no}, not sure ${delay.unsure}, unanswered ${delay.unanswered}. This is not labelled as procrastination.`, '');
  out.push('Reasons given when "yes":', '', ...factorTable(rows.filter((r) => r.intendedDelay === 'yes'), 'delayReasons'), '');

  if (o.includeDailyRows) {
    out.push('## Daily rows', '');
    const head = ['Day', 'Day type', 'Energy', 'Focus', 'Achievement', 'Helped', 'Got in the way'];
    if (o.includeText) head.push('Note');
    out.push(`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`);
    for (const r of rows) {
      const day = o.includeDates ? r.reflectionDate : `Day ${diffDays(o.from, r.reflectionDate) + 1}`;
      const cells = [
        day,
        labelOf(DAY_TYPES, r.dayType) || '–',
        r.energy ?? '–',
        r.focus ?? '–',
        r.achievement ?? '–',
        mdEscape(listLabels('helpful', r.helpful)),
        mdEscape(listLabels('barriers', r.barriers)),
      ];
      if (o.includeText) cells.push(r.note ? mdEscape(r.note) : '–');
      out.push(`| ${cells.join(' | ')} |`);
    }
    out.push('');
  }

  if (o.includeText) {
    const withText = rows.filter((r) => FREE_TEXT_KEYS.some((k) => r[k]));
    out.push('## Typed text (included by choice)', '');
    if (withText.length === 0) out.push('None recorded.');
    for (const r of withText) {
      const day = o.includeDates ? r.reflectionDate : `Day ${diffDays(o.from, r.reflectionDate) + 1}`;
      const parts: string[] = [];
      if (r.helpfulOther) parts.push(`helped (other): ${mdEscape(r.helpfulOther)}`);
      if (r.barriersOther) parts.push(`got in the way (other): ${mdEscape(r.barriersOther)}`);
      if (r.engagedText) parts.push(`drew in: ${mdEscape(r.engagedText)}`);
      if (r.deferredText) parts.push(`put off: ${mdEscape(r.deferredText)}`);
      if (r.note) parts.push(`note: ${mdEscape(r.note)}`);
      out.push(`- ${day}: ${parts.join('; ')}`);
    }
    out.push('');
  }

  out.push('## Uncertainties and limits', '');
  out.push('- Self-ratings reflect how the day felt, recorded at the end of the day. They are not measures of output.');
  out.push('- Unanswered questions and days without a reflection are left out, not counted as zero.');
  out.push('- Factors often occur together, and mixed days blur patterns. Counts describe what was reported; they do not show causes.');
  out.push('- Small numbers of reflections can shift easily. Treat any pattern here as exploratory.');
  out.push('- No diagnosis, score or recommendation is made or implied.');
  return out.join('\n') + '\n';
}

export function buildAssessmentJson(entries: Reflection[], o: AssessmentOptions, now = new Date()): unknown {
  const rows = selectRange(entries, o);
  const f: Filter = { from: o.from, to: o.to, workdayOnly: o.workdayOnly };
  const cov = coverage(entries, f);
  const fieldDefinitions = {
    energy: { type: 'rating 1-5 or null', anchors: RATINGS.energy.anchors },
    focus: { type: 'rating 1-5 or null', anchors: RATINGS.focus.anchors },
    achievement: { type: 'rating 1-5 or null', anchors: RATINGS.achievement.anchors },
    initiationDifficulty: { type: 'rating 1-5 or null', anchors: RATINGS.initiationDifficulty.anchors },
    stoppingDifficulty: { type: 'rating 1-5 or null', anchors: RATINGS.stoppingDifficulty.anchors },
    helpful: choiceDef('helpful'),
    barriers: choiceDef('barriers'),
    engagedTaskTypes: choiceDef('engagedTaskTypes'),
    deferredTaskTypes: choiceDef('deferredTaskTypes'),
    delayReasons: choiceDef('delayReasons'),
    intendedDelay: { type: 'one of, or null', options: INTENDED_DELAY },
    dayType: { type: 'one of, or null (not specified)', options: DAY_TYPES },
    meetingLoad: { type: 'one of, or null', options: MEETING_LOADS },
    bestFocusPeriod: { type: 'one of, or null', options: FOCUS_PERIODS },
    recordedLater: { type: 'boolean: written on a later day than the day it describes' },
  };
  const outRows = rows.map((r) => {
    const row: Record<string, unknown> = o.includeDates ? { date: r.reflectionDate } : { dayIndex: diffDays(o.from, r.reflectionDate) + 1 };
    Object.assign(row, {
      dayType: r.dayType,
      energy: r.energy,
      focus: r.focus,
      achievement: r.achievement,
      helpful: r.helpful,
      barriers: r.barriers,
      engagedTaskTypes: r.engagedTaskTypes,
      deferredTaskTypes: r.deferredTaskTypes,
      intendedDelay: r.intendedDelay,
      delayReasons: r.delayReasons,
      initiationDifficulty: r.initiationDifficulty,
      stoppingDifficulty: r.stoppingDifficulty,
      meetingLoad: r.meetingLoad,
      bestFocusPeriod: r.bestFocusPeriod,
      recordedLater: isBackfilled(r.reflectionDate, r.createdAt, r.timezone),
    });
    if (o.includeText) {
      for (const k of FREE_TEXT_KEYS) row[k] = r[k];
    }
    return row;
  });
  const result: Record<string, unknown> = {
    format: 'reflect-assessment',
    formatVersion: 1,
    questionnaireVersion: QUESTIONNAIRE_VERSION,
    statement: SELF_REPORT_STATEMENT,
    generatedOn: now.toISOString().slice(0, 10),
    range: o.includeDates ? { from: o.from, to: o.to, calendarDays: cov.daysInRange } : { calendarDays: cov.daysInRange },
    timezone: o.timezone,
    filter: o.workdayOnly ? 'workday-only' : 'all',
    datesIncluded: o.includeDates,
    freeTextIncluded: o.includeText,
    coverage: { reflections: rows.length, daysWithoutReflection: cov.daysWithoutEntry, dayTypes: cov.dayTypes },
    fieldDefinitions,
    notes: [
      'null means the question was not answered. [] means an explicit "nothing". ["unsure"] means "Not sure".',
      'Days without a reflection are absent from rows, not zero.',
    ],
    rows: o.includeDailyRows ? outRows : [],
  };
  if (o.includeAggregates) {
    result.aggregates = {
      ratings: Object.fromEntries(
        (['energy', 'focus', 'achievement', 'initiationDifficulty', 'stoppingDifficulty'] as const).map((k) => {
          const s = ratingStats(rows, k);
          return [k, { answered: s.answered, unanswered: s.unanswered, mean: s.mean === null ? null : Math.round(s.mean * 10) / 10, distribution: s.counts }];
        }),
      ),
      helpful: factorStats(rows, 'helpful'),
      barriers: factorStats(rows, 'barriers'),
    };
  }
  return result;
}

function choiceDef(key: ChoiceDef['key']) {
  const d = CHOICES[key];
  return {
    type: 'list of ids, [] for explicit none, ["unsure"] for not sure, or null',
    options: [...d.core, ...d.extra],
    none: d.noneLabel,
  };
}

export function validateRange(from: string, to: string): string | null {
  if (!isValidDate(from) || !isValidDate(to)) return 'Choose both dates.';
  if (from > to) return 'The start date is after the end date.';
  if (diffDays(from, to) > 3660) return 'Choose a range of ten years or less.';
  return null;
}

export function fileStamp(date: string): string {
  return date.replace(/[^0-9-]/g, '');
}

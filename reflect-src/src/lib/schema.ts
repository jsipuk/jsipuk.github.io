/* Questionnaire definition, version 1.0.
   Stable machine IDs are stored; labels are for display only.
   Keep this file unchanged during the 10-working-day baseline. Any change to
   prompts or options must bump QUESTIONNAIRE_VERSION so comparisons stay honest. */

export const SCHEMA_VERSION = 1 as const;
export const QUESTIONNAIRE_VERSION = '1.0' as const;
export const KNOWN_QUESTIONNAIRE_VERSIONS = ['1.0'] as const;

export const TEXT_SHORT_MAX = 200;
export const NOTE_MAX = 1000;

export interface Option {
  id: string;
  label: string;
}

export interface RatingDef {
  key: 'energy' | 'focus' | 'achievement' | 'initiationDifficulty' | 'stoppingDifficulty';
  prompt: string;
  anchors: [string, string, string]; // labels for 1, 3, 5
}

export const RATINGS: Record<RatingDef['key'], RatingDef> = {
  energy: { key: 'energy', prompt: 'Energy', anchors: ['Very low', 'Average', 'Very high'] },
  focus: { key: 'focus', prompt: 'Focus', anchors: ['Very difficult', 'Variable', 'Very easy'] },
  achievement: { key: 'achievement', prompt: 'Sense of achievement', anchors: ['Very little', 'Some', 'Very strong'] },
  initiationDifficulty: { key: 'initiationDifficulty', prompt: 'Getting started', anchors: ['Very easy', 'Moderate', 'Very difficult'] },
  stoppingDifficulty: { key: 'stoppingDifficulty', prompt: 'Stopping or switching', anchors: ['Very easy', 'Moderate', 'Very difficult'] },
};

export const CORE_RATINGS = ['energy', 'focus', 'achievement'] as const;
export type CoreRating = (typeof CORE_RATINGS)[number];

export function ratingLabel(key: RatingDef['key'], value: number): string {
  const a = RATINGS[key].anchors;
  if (value === 1) return `1 · ${a[0]}`;
  if (value === 3) return `3 · ${a[1]}`;
  if (value === 5) return `5 · ${a[2]}`;
  return `${value} of 5`;
}

/* Special choices. "none" is stored as an empty array []; "unsure" as ['unsure']. */
export const NONE_ID = 'none';
export const UNSURE_ID = 'unsure';
export const OTHER_ID = 'other';

export interface ChoiceDef {
  key: 'helpful' | 'barriers' | 'engagedTaskTypes' | 'deferredTaskTypes' | 'delayReasons';
  prompt: string;
  core: Option[];
  extra: Option[];
  /** Label for the explicit "none" choice, if offered. */
  noneLabel: string | null;
  unsureLabel: string;
  otherTextKey: 'helpfulOther' | 'barriersOther' | null;
}

const TASK_TYPES: Option[] = [
  { id: 'problem_solving', label: 'Problem-solving' },
  { id: 'customer_interaction', label: 'Customer interaction' },
  { id: 'research_learning', label: 'Research or learning' },
  { id: 'creative_building', label: 'Creative or building' },
  { id: 'planning', label: 'Planning' },
  { id: 'admin', label: 'Admin' },
  { id: 'routine_maintenance', label: 'Routine maintenance' },
  { id: 'meetings', label: 'Meetings' },
  { id: 'other', label: 'Other' },
];

export const CHOICES: Record<ChoiceDef['key'], ChoiceDef> = {
  helpful: {
    key: 'helpful',
    prompt: 'What helped you today?',
    core: [
      { id: 'interest', label: 'Interest' },
      { id: 'urgency', label: 'Urgency' },
      { id: 'clear_goals', label: 'Clear goals' },
      { id: 'autonomy', label: 'Autonomy' },
      { id: 'quiet_time', label: 'Quiet time' },
      { id: 'collaboration', label: 'Collaboration' },
      { id: 'accountability', label: 'Accountability' },
      { id: 'novelty', label: 'Novelty' },
    ],
    extra: [
      { id: 'clear_next_step', label: 'Clear next step' },
      { id: 'routine', label: 'Routine' },
      { id: 'external_deadline', label: 'External deadline' },
      { id: 'support', label: 'Support' },
      { id: 'protected_time', label: 'Protected time' },
      { id: 'enough_rest', label: 'Enough rest' },
      { id: 'other', label: 'Other' },
    ],
    noneLabel: 'Nothing significant',
    unsureLabel: 'Not sure',
    otherTextKey: 'helpfulOther',
  },
  barriers: {
    key: 'barriers',
    prompt: 'What got in your way?',
    core: [
      { id: 'distractions', label: 'Distractions' },
      { id: 'meetings', label: 'Meetings' },
      { id: 'boredom', label: 'Boredom' },
      { id: 'overthinking', label: 'Overthinking' },
      { id: 'low_energy', label: 'Low energy' },
      { id: 'unclear_priorities', label: 'Unclear priorities' },
      { id: 'avoidance', label: 'Avoidance' },
      { id: 'interruptions', label: 'Interruptions' },
      { id: 'overload', label: 'Overload' },
    ],
    extra: [
      { id: 'ambiguity', label: 'Ambiguity' },
      { id: 'dependencies', label: 'Dependencies' },
      { id: 'competing_deadlines', label: 'Competing deadlines' },
      { id: 'routine_admin', label: 'Routine admin' },
      { id: 'difficulty_starting', label: 'Difficulty starting' },
      { id: 'difficulty_switching', label: 'Difficulty switching' },
      { id: 'difficulty_stopping', label: 'Difficulty stopping' },
      { id: 'frustration', label: 'Frustration' },
      { id: 'other', label: 'Other' },
    ],
    noneLabel: 'Nothing significant',
    unsureLabel: 'Not sure',
    otherTextKey: 'barriersOther',
  },
  engagedTaskTypes: {
    key: 'engagedTaskTypes',
    prompt: 'What drew you in?',
    core: TASK_TYPES,
    extra: [],
    noneLabel: null,
    unsureLabel: 'Not sure',
    otherTextKey: null,
  },
  deferredTaskTypes: {
    key: 'deferredTaskTypes',
    prompt: 'What did you put off?',
    core: TASK_TYPES,
    extra: [],
    noneLabel: 'Nothing',
    unsureLabel: 'Not sure',
    otherTextKey: null,
  },
  delayReasons: {
    key: 'delayReasons',
    prompt: 'Any reasons? (optional)',
    core: [
      { id: 'waiting_for_someone', label: 'Waiting for someone' },
      { id: 'other_priorities', label: 'Other priorities' },
      { id: 'unclear_next_step', label: 'Unclear next step' },
      { id: 'low_interest', label: 'Low interest' },
      { id: 'overwhelmed', label: 'Overwhelmed' },
      { id: 'low_energy', label: 'Low energy' },
      { id: 'difficult_complex', label: 'Difficult or complex' },
      { id: 'deliberate_scheduling', label: 'Deliberate scheduling' },
      { id: 'distractions', label: 'Distractions' },
      { id: 'other', label: 'Other' },
    ],
    extra: [],
    noneLabel: null,
    unsureLabel: 'Not sure',
    otherTextKey: null,
  },
};

export function allowedIds(def: ChoiceDef): Set<string> {
  return new Set([...def.core, ...def.extra].map((o) => o.id).concat(UNSURE_ID));
}

export function choiceLabel(key: ChoiceDef['key'], id: string): string {
  const def = CHOICES[key];
  if (id === UNSURE_ID) return def.unsureLabel;
  return [...def.core, ...def.extra].find((o) => o.id === id)?.label ?? id;
}

export interface SingleDef<T extends string> {
  key: string;
  prompt: string;
  options: { id: T; label: string }[];
}

export const DAY_TYPES = [
  { id: 'workday', label: 'Workday' },
  { id: 'day_off', label: 'Day off' },
  { id: 'leave', label: 'Leave' },
  { id: 'mixed', label: 'Mixed' },
] as const;
export type DayType = (typeof DAY_TYPES)[number]['id'];

export const MEETING_LOADS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'unsure', label: 'Not sure' },
] as const;
export type MeetingLoad = (typeof MEETING_LOADS)[number]['id'];

export const FOCUS_PERIODS = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'no_clear_pattern', label: 'No clear pattern' },
  { id: 'unsure', label: 'Not sure' },
] as const;
export type FocusPeriod = (typeof FOCUS_PERIODS)[number]['id'];

export const INTENDED_DELAY = [
  { id: 'yes', label: 'Yes' },
  { id: 'no', label: 'No' },
  { id: 'unsure', label: 'Not sure' },
] as const;
export type IntendedDelay = (typeof INTENDED_DELAY)[number]['id'];

export function labelOf(list: readonly { id: string; label: string }[], id: string | null): string {
  if (id === null) return '';
  return list.find((o) => o.id === id)?.label ?? id;
}

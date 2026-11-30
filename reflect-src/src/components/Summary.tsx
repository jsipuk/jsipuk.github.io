import { formatInstant, isBackfilled } from '../lib/dates';
import type { Choices, Reflection } from '../lib/reflection';
import { CHOICES, DAY_TYPES, FOCUS_PERIODS, INTENDED_DELAY, MEETING_LOADS, choiceLabel, labelOf, ratingLabel, type ChoiceDef } from '../lib/schema';

function choices(key: ChoiceDef['key'], v: Choices): string {
  if (v === null) return '';
  if (v.length === 0) return CHOICES[key].noneLabel ?? 'None';
  return v.map((id) => choiceLabel(key, id)).join(', ');
}

export function Summary({ entry }: { entry: Reflection }) {
  const rows: [string, string][] = [];
  if (entry.dayType) rows.push(['Day type', labelOf(DAY_TYPES, entry.dayType)]);
  if (entry.energy !== null) rows.push(['Energy', ratingLabel('energy', entry.energy)]);
  if (entry.focus !== null) rows.push(['Focus', ratingLabel('focus', entry.focus)]);
  if (entry.achievement !== null) rows.push(['Sense of achievement', ratingLabel('achievement', entry.achievement)]);
  if (entry.helpful !== null) rows.push(['Helped', choices('helpful', entry.helpful) + (entry.helpfulOther ? ` (${entry.helpfulOther})` : '')]);
  if (entry.barriers !== null) rows.push(['Got in the way', choices('barriers', entry.barriers) + (entry.barriersOther ? ` (${entry.barriersOther})` : '')]);
  if (entry.engagedTaskTypes !== null || entry.engagedText) rows.push(['Drew you in', [choices('engagedTaskTypes', entry.engagedTaskTypes), entry.engagedText].filter(Boolean).join(' · ')]);
  if (entry.deferredTaskTypes !== null || entry.deferredText) rows.push(['Put off', [choices('deferredTaskTypes', entry.deferredTaskTypes), entry.deferredText].filter(Boolean).join(' · ')]);
  if (entry.intendedDelay) rows.push(['Put off something intended', labelOf(INTENDED_DELAY, entry.intendedDelay) + (entry.delayReasons ? ` (${choices('delayReasons', entry.delayReasons)})` : '')]);
  if (entry.initiationDifficulty !== null) rows.push(['Getting started', ratingLabel('initiationDifficulty', entry.initiationDifficulty)]);
  if (entry.stoppingDifficulty !== null) rows.push(['Stopping or switching', ratingLabel('stoppingDifficulty', entry.stoppingDifficulty)]);
  if (entry.meetingLoad) rows.push(['Meeting load', labelOf(MEETING_LOADS, entry.meetingLoad)]);
  if (entry.bestFocusPeriod) rows.push(['Best focus', labelOf(FOCUS_PERIODS, entry.bestFocusPeriod)]);
  if (entry.note) rows.push(['Worth remembering', entry.note]);
  const backfilled = isBackfilled(entry.reflectionDate, entry.createdAt, entry.timezone);
  return (
    <div className="summary">
      <dl>
        {rows.map(([k, v]) => (
          <div key={k} className="summary-row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="meta">
        {backfilled ? `Written later, on ${formatInstant(entry.createdAt, entry.timezone)}` : `Written ${formatInstant(entry.createdAt, entry.timezone)}`}
        {entry.updatedAt !== entry.createdAt && ` · last changed ${formatInstant(entry.updatedAt, entry.timezone)}`}
      </p>
    </div>
  );
}

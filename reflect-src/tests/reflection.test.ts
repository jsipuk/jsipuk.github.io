import { describe, expect, it } from 'vitest';
import {
  buildReflection,
  emptyAnswers,
  hasMeaningfulAnswer,
  normaliseAnswers,
  toggleChoice,
  validateReflection,
  ValidationError,
} from '../src/lib/reflection';
import { entry } from './fixtures';

describe('answers', () => {
  it('starts with every field unanswered (null), never a midpoint', () => {
    const a = emptyAnswers();
    expect(Object.values(a).every((v) => v === null)).toBe(true);
    expect(hasMeaningfulAnswer(a)).toBe(false);
  });

  it('counts explicit answers, including Not sure and a day type', () => {
    expect(hasMeaningfulAnswer({ ...emptyAnswers(), energy: 1 })).toBe(true);
    expect(hasMeaningfulAnswer({ ...emptyAnswers(), barriers: [] })).toBe(true);
    expect(hasMeaningfulAnswer({ ...emptyAnswers(), helpful: ['unsure'] })).toBe(true);
    expect(hasMeaningfulAnswer({ ...emptyAnswers(), dayType: 'workday' })).toBe(true);
    expect(hasMeaningfulAnswer({ ...emptyAnswers(), note: '   ' })).toBe(false);
  });
});

describe('toggleChoice', () => {
  it('adds and removes, returning null when nothing is left', () => {
    let v = toggleChoice(null, 'interest');
    expect(v).toEqual(['interest']);
    v = toggleChoice(v, 'urgency');
    expect(v).toEqual(['interest', 'urgency']);
    v = toggleChoice(v, 'interest');
    v = toggleChoice(v, 'urgency');
    expect(v).toBeNull();
  });

  it('makes "Nothing significant" and "Not sure" exclusive', () => {
    expect(toggleChoice(['interest'], 'none')).toEqual([]);
    expect(toggleChoice([], 'interest')).toEqual(['interest']);
    expect(toggleChoice(['interest'], 'unsure')).toEqual(['unsure']);
    expect(toggleChoice(['unsure'], 'interest')).toEqual(['interest']);
    expect(toggleChoice([], 'unsure')).toEqual(['unsure']);
    expect(toggleChoice(['unsure'], 'none')).toEqual([]);
    // Tapping again clears.
    expect(toggleChoice([], 'none')).toBeNull();
    expect(toggleChoice(['unsure'], 'unsure')).toBeNull();
  });
});

describe('normalise and build', () => {
  it('trims text, drops Other text when Other is not chosen, and drops delay reasons unless yes', () => {
    const n = normaliseAnswers({
      ...emptyAnswers(),
      helpful: ['interest'],
      helpfulOther: 'should go',
      barriers: ['other'],
      barriersOther: '  kept  ',
      intendedDelay: 'no',
      delayReasons: ['low_energy'],
      note: '   ',
    });
    expect(n.helpfulOther).toBeNull();
    expect(n.barriersOther).toBe('kept');
    expect(n.delayReasons).toBeNull();
    expect(n.note).toBeNull();
  });

  it('preserves id and createdAt when updating', () => {
    const first = entry('2026-11-30', { energy: 2 });
    const later = buildReflection({ ...emptyAnswers(), energy: 4 }, '2026-11-30', 'Asia/Tokyo', first, new Date('2026-12-01T08:00:00Z'));
    expect(later.id).toBe(first.id);
    expect(later.createdAt).toBe(first.createdAt);
    expect(later.timezone).toBe('Europe/London');
    expect(later.updatedAt).toBe('2026-12-01T08:00:00.000Z');
    expect(later.energy).toBe(4);
  });
});

describe('validateReflection', () => {
  it('accepts a valid entry and strips unknown keys', () => {
    const r = { ...entry('2026-11-30', { focus: 3 }), extra: 'x', __proto__: { polluted: true } };
    const v = validateReflection(r);
    expect(v.focus).toBe(3);
    expect('extra' in v).toBe(false);
  });

  it.each([
    ['rating 0', { energy: 0 }],
    ['rating 6', { energy: 6 }],
    ['rating as text', { energy: '3' }],
    ['unknown chip', { helpful: ['bribery'] }],
    ['unsure mixed', { helpful: ['unsure', 'interest'] }],
    ['duplicate chip', { barriers: ['meetings', 'meetings'] }],
    ['bad date', { reflectionDate: '2026-02-30' }],
    ['bad timezone', { timezone: 'Mars/Olympus' }],
    ['bad timestamp', { createdAt: 'yesterday' }],
    ['long note', { note: 'x'.repeat(1001) }],
    ['html object', { note: { html: '<script>' } }],
    ['unknown day type', { dayType: 'weekend' }],
    ['future schema', { schemaVersion: 2 }],
    ['empty engaged list', { engagedTaskTypes: [] }],
  ])('rejects %s', (_name, patch) => {
    expect(() => validateReflection({ ...entry('2026-11-30'), ...patch })).toThrow(ValidationError);
  });
});

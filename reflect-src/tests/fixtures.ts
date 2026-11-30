/* Synthetic records only. No personal or workplace data. */
import { buildReflection, emptyAnswers, type Answers, type Reflection } from '../src/lib/reflection';

export function entry(date: string, a: Partial<Answers> = {}, createdAt = `${date}T17:30:00.000Z`): Reflection {
  const r = buildReflection({ ...emptyAnswers(), ...a }, date, 'Europe/London', null, new Date(createdAt));
  return r;
}

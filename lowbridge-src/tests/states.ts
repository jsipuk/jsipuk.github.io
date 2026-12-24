// Progress at any story step, reached by the real rules, for browser runs and pictures.
import { BEATS } from '../src/rules/content.ts';
import type { BeatId, PersonId } from '../src/rules/content.ts';
import type { Progress, Result } from '../src/rules/progress.ts';
import { acceptQ01, chooseCloseCrew, completeStep, deliverBattery, initialProgress, liftShutter, takeCall } from '../src/rules/progress.ts';
import type { SaveEnvelope } from '../src/rules/save.ts';
import { SCHEMA_VERSION } from '../src/rules/save.ts';

const ok = (r: Result): Progress => {
  if (!r.ok) throw new Error(r.reason);
  return r.progress;
};

/** `step` counts from 0; -1 means the call is waiting but not yet taken. Null plays to the end. */
export function progressAt(who: PersonId, beat: BeatId | null, step = 0): Progress {
  let p = ok(deliverBattery(ok(acceptQ01(initialProgress())), who));
  p = ok(liftShutter({ ...p, roster: ['wickwing', 'clatterjack'], team: ['wickwing', 'clatterjack'], items: [], flags: [...p.flags, 'counteroffer_heard', 'machine_noticed'] }));
  while (p.shift.lead) {
    if (p.shift.lead === beat && step < 0) return p;
    p = ok(takeCall(p));
    const now = p.shift.active!.beat;
    while (p.shift.active && p.shift.active.step < BEATS[now].steps.length) {
      if (now === beat && p.shift.active.step === step) return p;
      const kind = BEATS[now].steps[p.shift.active.step].kind;
      p = ok(completeStep(p, kind === 'puzzle' ? [p.shift.branchSymbol!, 'three_rings'] : []));
    }
    if (now === 'SHIFT_01_CLOSE') p = ok(chooseCloseCrew(p, who));
  }
  return p;
}

interface Where {
  loc?: 'foot' | 'van';
  player?: { x: number; y: number };
  van?: { x: number; y: number; heading?: number };
}

export const saveAt = (progress: Progress, o: Where = {}): SaveEnvelope => ({
  schemaVersion: SCHEMA_VERSION,
  revision: 500,
  savedAt: '',
  slot: 'seeded',
  progress,
  checkpoint: {
    locomotion: o.loc ?? 'foot',
    player: { x: 90, y: 604, facing: 0, ...o.player },
    van: { x: 60, y: 680, heading: 0, ...o.van },
    express: { x: 344, y: 536, heading: 0, borrowed: false },
    pursuit: false,
  },
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RawInput } from '../src/rules/controls.ts';
import { NO_INPUT } from '../src/rules/controls.ts';
import { ALL_GATES, DOORS, DROPS, DROP_REACH, medalFor, parFor, roundFor, shareText } from '../src/rules/daily.ts';
import { Surface, TILE, buildRiverside, isBlocked, surfaceAt } from '../src/rules/map.ts';
import { angleDiff } from '../src/rules/math.ts';
import { BOOST, UNSTICK, stepBoost } from '../src/rules/missions.ts';
import { acceptQ01, finishDaily, initialProgress } from '../src/rules/progress.ts';
import { nextWaypoint, roadDistance } from '../src/rules/route.ts';
import type { Session } from '../src/rules/session.ts';
import { availableAction, boostFitted, canStartDaily, choose, dailyLeft, endDaily, objective, settled, startDaily, stepSession } from '../src/rules/session.ts';
import { STEP, harness, run } from './helpers.ts';

const map = buildRiverside();
const DAYS = Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10));

test('every door is on a pavement a parcel can reach from the road', () => {
  for (const d of DOORS) {
    assert.equal(surfaceAt(map, d.at.x, d.at.y), Surface.Pavement, d.id);
    assert.equal(isBlocked(map, d.at, true), false, d.id);
    let gap = Infinity;
    for (let y = -4; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        const p = { x: d.at.x + x * TILE, y: d.at.y + y * TILE };
        if (surfaceAt(map, p.x, p.y) === Surface.Road) gap = Math.min(gap, Math.hypot(p.x - d.at.x, p.y - d.at.y));
      }
    }
    assert.ok(gap < DROP_REACH, `${d.id} is ${gap} from a road`);
  }
});

test('the same date gives the same round; a year of rounds is varied and fair', () => {
  assert.deepEqual(roundFor('2026-12-25'), roundFor('2026-12-25'));
  const seen = new Set<string>();
  const used = new Map<string, number>();
  for (const day of DAYS) {
    const doors = roundFor(day);
    assert.equal(new Set(doors.map((d) => d.id)).size, DROPS);
    seen.add(doors.map((d) => d.id).sort().join());
    for (const d of doors) used.set(d.id, (used.get(d.id) ?? 0) + 1);
    const par = parFor(map, doors);
    assert.ok(Number.isFinite(par.distance) && par.gold < par.silver);
    assert.ok(par.distance > 1000 && par.distance < 5200, `${day}: ${par.distance}`);
  }
  assert.ok(seen.size > 330, `${seen.size} different rounds`);
  assert.equal(used.size, DOORS.length, 'every door turns up');
});

/** A tidy driver: nearest door next, boost on the straights. `skill` is top speed without boost. */
export function driveRound(s: Session, opts: { top: number; boost: boolean }): void {
  let stuck = 0;
  let reversing = 0;
  let to = { x: 0, y: 0 };
  let aim = to;
  let tick = 0;
  let count = 0;
  for (let t = 0; t < 200 && s.daily && !s.daily.finished; t += STEP) {
    const v = s.van;
    const left = dailyLeft(s.daily);
    if (!left.length) break;
    if (left.length !== count || tick++ % 30 === 0) {
      count = left.length;
      to = left.map((d) => ({ d, far: roadDistance(s.map, v, d.at, ALL_GATES) })).sort((a, b) => a.far - b.far)[0].d.at;
    }
    if (tick % 3 === 0 || aim.x === 0) aim = nextWaypoint(s.map, v, to, ALL_GATES, 40);
    const ang = Math.atan2(aim.y - v.y, aim.x - v.x);
    const turn = Math.abs(angleDiff(ang, v.heading));
    const near = Math.hypot(aim.x - v.x, aim.y - v.y);
    const limit = turn > 0.5 ? 45 : near < 70 ? Math.min(62, opts.top) : opts.top;
    let raw = { ...NO_INPUT, padX: Math.cos(ang), padY: Math.sin(ang), goButton: v.speed < limit ? 1 : 0, brake: v.speed > limit + 20, boost: opts.boost && turn < 0.15 && near > 170 };
    stuck = Math.abs(v.speed) < 3 && raw.goButton ? stuck + STEP : 0;
    if (stuck > 0.5) {
      reversing = 0.7;
      stuck = 0;
    }
    if (reversing > 0) {
      reversing -= STEP;
      raw = { ...raw, goButton: 0, brake: true, boost: false };
    }
    stepSession(s, raw, STEP);
  }
}

test('medals: a careful newcomer gets silver or better on most days; the boost makes gold far easier', async () => {
  const tally = { careful: { gold: 0, silver: 0, bronze: 0 }, quick: { gold: 0, silver: 0, bronze: 0 } };
  const days = DAYS.filter((_, i) => i % 12 === 0);
  for (const day of days) {
    for (const who of ['careful', 'quick'] as const) {
      const { s } = harness();
      assert.ok(startDaily(s, day));
      driveRound(s, who === 'careful' ? { top: 72, boost: false } : { top: 110, boost: true });
      assert.ok(s.daily!.finished, `${who} finished ${day}`);
      tally[who][medalFor(s.daily!.par, s.daily!.time + s.daily!.knocks)]++;
      await settled(s);
    }
  }
  const n = days.length;
  assert.ok(tally.careful.bronze < n * 0.4, JSON.stringify(tally));
  // These drivers follow the arrow perfectly, so they do better than people. Since the arrow stopped dithering
  // the careful one reaches gold on about half the days. What has to hold is that the boost makes it far easier.
  assert.ok(tally.quick.gold >= tally.careful.gold + n * 0.3, JSON.stringify(tally));
  assert.ok(tally.quick.gold > n * 0.45, JSON.stringify(tally));
});

test('a round: count in, drops, a result to file and share, and back to the depot', async () => {
  const { s, store } = harness();
  s.pursuit = null;
  assert.equal(canStartDaily(s), null, 'open to a brand new player');
  assert.ok(startDaily(s, '2026-12-24'));
  assert.ok(boostFitted(s));
  run(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 2);
  assert.equal(s.van.x, s.map.vanStart.x, 'nobody jumps the start');
  assert.equal(s.daily!.time, 0);
  assert.equal(availableAction(s).kind, null, 'no getting out half way');
  driveRound(s, { top: 100, boost: true });
  await settled(s);
  run(s, NO_INPUT, 2);
  assert.equal(s.prompts[0]?.kind, 'daily_result');
  assert.equal(s.outbox.filter((e) => e.type === 'drop').length, DROPS);
  const best = (await store.load())!.progress.daily.best['2026-12-24'];
  assert.ok(best.time > 20);
  assert.ok(isBlocked(s.map, s.express, true) || s.express.x < 0, 'the express car is out of the way');
  await choose(s, 'share');
  assert.equal(s.prompts.length, 1, 'the card stays up while you share it');
  await choose(s, 'daily_again');
  assert.ok(s.outbox.some((e) => e.type === 'daily_wanted'));
  assert.ok(startDaily(s, '2026-12-24'));
  endDaily(s);
  assert.equal(s.locomotion, 'foot');
  assert.equal(s.progress.story.stage, 'offered', 'the story hasn’t moved');
});

test('the result card never waits for a save, even one that never comes back', () => {
  // 24 December, on the owner's phone: eight drops, then a dead van and no card.
  const { s } = harness();
  s.commit = () => new Promise(() => {});
  assert.ok(startDaily(s, '2026-12-24'));
  driveRound(s, { top: 100, boost: true });
  run(s, NO_INPUT, 1);
  assert.equal(s.prompts[0]?.kind, 'daily_result');
  assert.ok(s.daily!.best!.time > 20, 'and the challenge text has its time');
  assert.equal(s.outbox.filter((e) => e.type === 'daily_done').length, 1);
});

for (const [preset, hands] of [['pad', 'thumb'], ['pad', 'keys'], ['steer', 'thumb'], ['hybrid', 'thumb']] as const) {
  test(`following the arrow, a slow-handed driver finishes the round: ${preset}, ${hands}`, () => {
    // Thumb moves arrive a fifth of a second late, and in steps. The days include some that One thumb couldn't finish at first.
    for (const day of ['2026-12-01', '2026-12-11', '2026-12-17', '2026-12-26']) {
      const { s } = harness();
      s.preset = preset;
      assert.ok(startDaily(s, day));
      const late: RawInput[] = [];
      let raw = NO_INPUT;
      for (let i = 0; i < 180 / STEP && !s.daily!.finished; i++) {
        const v = s.van;
        const aim = i % 6 === 0 ? objective(s).target : null;
        if (aim) {
          const way = Math.atan2(aim.y - v.y, aim.x - v.x);
          const off = angleDiff(way, v.heading);
          const go = v.speed < (Math.abs(off) > 0.5 || Math.hypot(aim.x - v.x, aim.y - v.y) < 60 ? 60 : 100) ? 1 : 0;
          // Arrow keys are all or nothing, in eight directions; a thumb can ease off and point anywhere.
          const keys = hands === 'keys';
          const push = preset !== 'pad' || go ? 1 : keys ? 0 : 0.35;
          const point = keys ? (Math.round(way / (Math.PI / 4)) * Math.PI) / 4 : way;
          late.push(
            preset === 'steer'
              ? { ...NO_INPUT, padX: Math.abs(off) < 0.16 ? 0 : Math.max(-1, Math.min(1, off / 0.7)), goButton: go }
              : { ...NO_INPUT, padX: Math.cos(point) * push, padY: Math.sin(point) * push, goButton: preset === 'pad' ? 0 : go },
          );
          if (late.length > 2) raw = late.shift()!;
        }
        stepSession(s, raw, STEP);
      }
      assert.ok(s.daily!.finished, `${day}: ${dailyLeft(s.daily!).length} left`);
    }
  });
}

test('One thumb: pulling back with the tail against a wall pulls out forwards instead of pressing there', () => {
  const jams = [[639, 309, 0, -2.32], [584, 292, -2.53, 0.44]];
  const pushed = ([x, y, heading, push]: number[]) => {
    const { s } = harness();
    s.preset = 'pad';
    s.locomotion = 'van';
    Object.assign(s.van, { x, y, heading, speed: 0, contact: false });
    run(s, { ...NO_INPUT, padX: Math.cos(push), padY: Math.sin(push) }, 5);
    const went = (s.van.x - x) * Math.cos(push) + (s.van.y - y) * Math.sin(push);
    return went;
  };
  for (const pose of jams) assert.ok(pushed(pose) > 40, `from ${pose}: moved ${pushed(pose).toFixed(0)} the way it was pushed`);
  // Both really are jams: with the rescue switched off, the van just stands there.
  const { after } = UNSTICK;
  UNSTICK.after = 1e9;
  try {
    for (const pose of jams) assert.ok(Math.abs(pushed(pose)) < 5);
  } finally {
    UNSTICK.after = after;
  }
});

/** Hold the thumb still from many places round the tight corners. Returns the longest the van stood there being asked to turn. */
function longestStandstill(poses: number): number {
  let seed = 41;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = (x: number, y: number, heading: number) => {
    const { s } = harness();
    s.preset = 'pad';
    s.locomotion = 'van';
    Object.assign(s.van, { x, y, heading, speed: 0, contact: false });
    return s;
  };
  const push = (a: number) => ({ ...NO_INPUT, padX: Math.cos(a), padY: Math.sin(a) });
  // A pose that can move both ways isn't already inside something.
  const free = (x: number, y: number, h: number) =>
    [{ ...NO_INPUT, brake: true }, push(h)].every((raw) => {
      const s = start(x, y, h);
      run(s, raw, 0.1);
      return Math.hypot(s.van.x - x, s.van.y - y) > 0.05;
    });
  let worst = 0;
  for (const [cx, cy] of [[960, 250], [640, 285], [565, 300]]) {
    for (let n = 0; n < poses; ) {
      const [x, y, h, a] = [cx + (rnd() - 0.5) * 110, cy + (rnd() - 0.5) * 80, (rnd() - 0.5) * 6.28, (rnd() - 0.5) * 6.28];
      if (!free(x, y, h)) continue;
      n++;
      const s = start(x, y, h);
      let idle = 0;
      for (let t = 0; t < 4; t += STEP) {
        stepSession(s, push(a), STEP);
        idle = Math.abs(s.van.speed) < 2 && Math.abs(angleDiff(a, s.van.heading)) > UNSTICK.slight ? idle + STEP : 0;
        worst = Math.max(worst, idle);
      }
    }
  }
  return worst;
}

test('One thumb: wherever the van is, holding a direction never leaves it standing there', () => {
  const worst = longestStandstill(12);
  assert.ok(worst < 1.2, `stood for ${worst.toFixed(1)} s`);
});

test('the Brake/Reverse button is only ever that, with a wall behind', () => {
  const { s } = harness();
  s.preset = 'pad';
  s.locomotion = 'van';
  Object.assign(s.van, { x: 639, y: 309, heading: 0, speed: 0 });
  run(s, { ...NO_INPUT, padX: -1, brake: true }, 3);
  assert.ok(s.van.x <= 640, `crept forward to ${s.van.x}`);
});

test('the battery and story calls come first; only a better time replaces a best', () => {
  const { s } = harness();
  const p = acceptQ01(s.progress);
  assert.ok(p.ok);
  if (p.ok) s.progress = p.progress;
  assert.match(canStartDaily(s)!, /battery/);
  let q = initialProgress();
  const add = (date: string, time: number, medal: 'gold' | 'silver') => {
    const r = finishDaily(q, date, { time, knocks: 0, medal });
    assert.ok(r.ok);
    if (r.ok) q = r.progress;
  };
  add('2026-12-24', 60, 'silver');
  add('2026-12-24', 70, 'silver');
  assert.equal(q.daily.best['2026-12-24'].time, 60);
  add('2026-12-24', 50, 'gold');
  add('2026-12-24', 49, 'gold');
  assert.equal(q.daily.golds, 1, 'one gold a day');
  assert.equal(q.daily.runs, 4);
  for (const d of DAYS.slice(1, 80)) add(d, 60, 'silver');
  assert.equal(Object.keys(q.daily.best).length, 60);
  assert.equal(shareText('2026-12-24', { time: 72.46, knocks: 0, medal: 'gold' }).split('\n')[1], `🥇 1:12.4  ${'📦'.repeat(DROPS)}  not a scratch`);
});

test('boost burns while held, needs a little in the tank to start, and refills when let go', () => {
  const b = { charge: 1, on: false };
  let t = 0;
  for (; t < 5; t += STEP) {
    stepBoost(b, true, true, STEP);
    if (!b.on) break;
  }
  assert.ok(Math.abs(t - 1 / BOOST.burn) < 0.1, `${t}`);
  stepBoost(b, true, true, STEP);
  assert.equal(b.on, false, 'no stuttering on empty');
  for (let i = 0; i < 60 * 9; i++) stepBoost(b, false, true, STEP);
  assert.equal(b.charge, 1);
  stepBoost(b, true, false, STEP);
  assert.equal(b.on, false, 'not fitted');
});

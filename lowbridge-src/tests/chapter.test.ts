// Shifts two and three, played by the scripted courier: every new kind of job,
// both branches, relaunches in the middle, and the ways they can go wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEATS, FLOOD_LAMPS, PLACES } from '../src/rules/content.ts';
import type { PersonId } from '../src/rules/content.ts';
import { intentOf } from '../src/rules/contest.ts';
import type { Intent, Move } from '../src/rules/contest.ts';
import { NO_INPUT } from '../src/rules/controls.ts';
import { TAIL, createTail, stepTail, waterEdge } from '../src/rules/missions.ts';
import { acceptQ01, chooseCloseCrew, completeStep, deliverBattery, hasFlag, initialProgress, returnSummary, setTeam, takeCall } from '../src/rules/progress.ts';
import type { Progress, Result } from '../src/rules/progress.ts';
import { createMemoryStore, validateEnvelope } from '../src/rules/save.ts';
import type { Session } from '../src/rules/session.ts';
import {
  availableAction,
  choose,
  contestLeave,
  contestMove,
  contestRetry,
  currentStep,
  echoHeard,
  echoLeave,
  echoTap,
  objective,
  openBoard,
  rainLevel,
  settled,
  shopChoose,
  stepPin,
  stepSession,
} from '../src/rules/session.ts';
import type { Harness } from './helpers.ts';
import { STEP, act, driveTo, harness, relaunch, run, travelTo, walkTo } from './helpers.ts';

const ok = (r: Result): Progress => {
  assert.ok(r.ok, r.ok ? '' : r.reason);
  return r.progress;
};

/** Progress at the end of shift one, by rules alone. */
export function afterShiftOne(who: PersonId, crab = true): Progress {
  let p = ok(deliverBattery(ok(acceptQ01(initialProgress())), who));
  if (crab) p = { ...p, roster: ['wickwing', 'clatterjack'], team: ['wickwing', 'clatterjack'], items: [] };
  while (p.shift.lead && p.shift.lead !== 'Q05') {
    p = ok(takeCall(p));
    const beat = p.shift.active!.beat;
    while (p.shift.active && p.shift.active.step < BEATS[beat].steps.length) {
      const step = BEATS[beat].steps[p.shift.active.step];
      p = ok(completeStep(p, step.kind === 'puzzle' ? [p.shift.branchSymbol!, 'three_rings'] : []));
    }
    if (beat === 'SHIFT_01_CLOSE') p = ok(chooseCloseCrew(p, who));
  }
  return p;
}

async function start(who: PersonId, crab = true): Promise<Harness> {
  const h = harness(createMemoryStore());
  h.s.progress = afterShiftOne(who, crab);
  await h.saves.write(h.s.progress, null);
  return h;
}

async function take(s: Session): Promise<void> {
  openBoard(s);
  await choose(s, 'take');
  await settled(s);
  assert.equal(s.prompts[0]?.kind, 'line');
  await choose(s, 'ok');
}
/** Clear whatever cards are up, answering plainly. */
async function clear(s: Session): Promise<string[]> {
  const kinds: string[] = [];
  for (let i = 0; i < 12 && s.mode === 'prompt'; i++) {
    kinds.push(s.prompts[0].kind);
    await choose(s, s.prompts[0].choices[0].id === 'park' ? 'nothing' : s.prompts[0].choices[0].id);
    await settled(s);
  }
  return kinds;
}

const ANSWERS: Record<Intent, Move> = { strike: 'brace', brace: 'brace', windup: 'strike', slam: 'brace', open: 'strike' };
export async function beatAda(s: Session): Promise<void> {
  for (let i = 0; i < 40 && s.contest && !s.contest.state.over; i++) await contestMove(s, ANSWERS[intentOf(s.contest.state)]);
}

async function tailCoin(s: Session): Promise<void> {
  for (let t = 0; t < 60 && currentStep(s)?.kind === 'tail'; t += STEP) {
    const c = s.tail;
    const to = c ?? currentStep(s)!.at;
    const d = Math.hypot(to.x - s.player.x, to.y - s.player.y);
    const a = Math.atan2(to.y - s.player.y, to.x - s.player.x);
    stepSession(s, d > 40 ? { ...NO_INPUT, padX: Math.cos(a), padY: Math.sin(a) } : NO_INPUT, STEP);
  }
  await settled(s);
}

async function playEmptyTill(s: Session): Promise<void> {
  await take(s);
  assert.equal(s.progress.shift.active?.beat, 'Q05');
  await travelTo(s, { x: 920, y: 58 }, { park: { x: 900, y: 92 } });
  await act(s);
  await clear(s);
  assert.equal(currentStep(s)?.kind, 'tail');
  assert.equal(stepPin(s), null, 'the coin has no pin');
  await tailCoin(s);
  assert.equal(currentStep(s)?.id, 'service_door');
  await walkTo(s, { x: PLACES.stairTop.x - 10, y: PLACES.stairTop.y - 4 });
  assert.equal(availableAction(s).kind, 'step');
  await act(s);
  assert.ok(hasFlag(s.progress, 'service_stair_open'));
  await walkTo(s, { x: 661.5, y: 172 });
  await walkTo(s, { x: 661.5, y: 202 });
  await act(s);
  await clear(s);
}

test('Empty till: tail the coin, open the stair, walk through it; then the call comes from whoever went without', async () => {
  for (const [who, next] of [['mo_vale', 'Q06M'], ['nell_price', 'Q06F']] as const) {
    const { s } = await start(who);
    await playEmptyTill(s);
    assert.equal(s.progress.shift.lead, next);
    assert.ok(s.progress.journal.includes('coins_ring'));
  }
});

test('the stair opens without the crab too', async () => {
  const { s } = await start('mo_vale', false);
  await take(s);
  s.progress = ok(completeStep(ok(completeStep(s.progress))));
  s.player.x = PLACES.stairTop.x - 10;
  s.player.y = PLACES.stairTop.y - 4;
  s.locomotion = 'foot';
  assert.match(availableAction(s).verb, /Wickwing/);
  await act(s);
  assert.ok(hasFlag(s.progress, 'service_stair_open'));
});

test('the coin runs when crowded, waits for nobody, and starts again when lost', async () => {
  const t = createTail([{ x: 0, y: 0 }, { x: 400, y: 0 }]);
  for (let i = 0; i < 180; i++) stepTail(t, { x: t.x - 60, y: 0 }, STEP);
  const calm = t.x;
  for (let i = 0; i < 60; i++) stepTail(t, { x: t.x - 5, y: 0 }, STEP);
  assert.ok(t.x - calm > TAIL.speed * 1.5, 'it bolts');
  const { s } = await start('nell_price');
  await take(s);
  s.progress = ok(completeStep(s.progress));
  s.player.x = 100;
  s.player.y = 604;
  run(s, NO_INPUT, 5);
  assert.ok(s.outbox.some((e) => e.type === 'tail_lost'));
  assert.equal(currentStep(s)?.kind, 'tail', 'nothing is failed for good');
});

test('Fair’s fair: a careful drive squares things with the other crew; careless knocks send you back for another', async () => {
  const { s } = await start('mo_vale');
  s.progress = { ...s.progress, shift: { ...s.progress.shift, lead: 'Q06M' } };
  await take(s);
  await travelTo(s, PLACES.switchboard, { park: { x: 132, y: 600 } });
  await act(s);
  assert.ok(s.progress.cargo.includes('glass'));
  // Ram the depot wall three times.
  s.locomotion = 'van';
  for (let i = 0; i < 3; i++) {
    Object.assign(s.van, { x: 150, y: 620, heading: Math.PI, speed: 90, steer: 0, contact: false });
    run(s, { ...NO_INPUT, goButton: 1 }, 1.2);
  }
  await settled(s);
  assert.ok(!s.progress.cargo.includes('glass'));
  assert.equal(currentStep(s)?.id, 'load_glass');
  assert.equal(s.progress.crews.market, -1);
  // Again, properly.
  Object.assign(s.van, { x: 150, y: 620, heading: -Math.PI / 2, speed: 0 });
  await act(s);
  await travelTo(s, PLACES.switchboard);
  await act(s);
  assert.equal(s.glass, 3);
  await travelTo(s, { x: 920, y: 58 }, { park: { x: 900, y: 92 } });
  assert.ok(s.glass > 0);
  await act(s);
  assert.equal(s.progress.crews.market, 0);
  assert.equal(s.progress.crews.ferry, 1, 'the first friend stays one');
  assert.ok(hasFlag(s.progress, 'market_lit') && hasFlag(s.progress, 'ferry_running'), 'both ends of the quay are lit');
  assert.equal(s.progress.shift.lead, 'Q07');
});

test('The answering: wrong rings are forgiven, right ones win you a Reedling', async () => {
  const { s, store } = await start('nell_price');
  s.progress = { ...s.progress, shift: { ...s.progress.shift, lead: 'Q07' } };
  await take(s);
  s.player.x = PLACES.slipway.x;
  s.player.y = PLACES.slipway.y + 8;
  await act(s);
  assert.equal(s.mode, 'echo');
  await echoTap(s, 0);
  assert.deepEqual(s.echo!.given, [], 'no answering over the top of it');
  echoHeard(s);
  await echoTap(s, 2);
  assert.equal(s.echo!.misses, 1);
  for (let round = 0; round < 3; round++) {
    echoHeard(s);
    for (const r of [...s.echo!.rings]) await echoTap(s, r);
  }
  assert.equal(s.echo!.state, 'done');
  assert.ok(s.progress.roster.includes('reedling'));
  assert.ok(!s.progress.team.includes('reedling'), 'a full team sends the newcomer to the depot');
  echoLeave(s);
  const kinds = await clear(s);
  assert.ok(kinds.includes('beat_done'));
  assert.ok(hasFlag(s.progress, 'van_tuned') && hasFlag(s.progress, 'shift_2_complete'));
  // Swap it in, and the choice is saved.
  s.progress = ok(setTeam(s.progress, ['reedling', 'wickwing']));
  assert.equal(setTeam(s.progress, ['wickwing', 'clatterjack', 'reedling']).ok, false);
  assert.equal(setTeam(s.progress, []).ok, false);
  const saved = (await store.load())!;
  assert.ok(validateEnvelope(saved).ok);
  await shopChoose(s, 'hat', 'reed_cap');
});

test('Porter’s rules: lose, try again at once, win, and the tunnel is open for good', async () => {
  const { s, store } = await start('mo_vale', false);
  s.progress = { ...s.progress, shift: { ...s.progress.shift, lead: 'Q08' } };
  await take(s);
  s.player.x = 880;
  s.player.y = 160;
  await act(s);
  await clear(s);
  await act(s);
  assert.equal(s.mode, 'contest');
  assert.deepEqual(s.contest!.state.team.map((t) => t.id), ['wickwing'], 'the starter alone');
  while (!s.contest!.state.over) await contestMove(s, 'strike');
  assert.equal(s.contest!.state.over, 'lost');
  assert.equal(s.progress.contests.ada, undefined);
  contestRetry(s);
  await beatAda(s);
  assert.equal(s.contest!.state.over, 'won');
  assert.ok(hasFlag((await store.load())!.progress, 'riverside_mark'), 'saved before the win is shown');
  contestLeave(s);
  await clear(s);
  assert.ok(hasFlag(s.progress, 'goods_tunnel_open'));
  // A rematch is only for fun.
  assert.match(availableAction(s).verb, /Rematch/);
  await act(s);
  await beatAda(s);
  contestLeave(s);
  assert.equal(s.progress.contests.ada, 2);
  assert.equal(s.mode, 'world');
});

test('Goods in: no pin and no arrow, only a signal that grows as you get nearer', async () => {
  const { s } = await start('mo_vale');
  s.progress = { ...s.progress, flags: [...s.progress.flags, 'goods_tunnel_open'], shift: { ...s.progress.shift, lead: 'Q09' } };
  await take(s);
  assert.equal(stepPin(s), null);
  run(s, NO_INPUT, 0.1);
  const far = s.signal;
  assert.equal(objective(s).target, null);
  s.locomotion = 'van';
  Object.assign(s.van, { x: 984, y: 200, heading: Math.PI / 2, speed: 0 });
  run(s, NO_INPUT, 0.1);
  assert.ok(s.signal > far + 0.4);
  assert.match(objective(s).text, /▮▮▮▮/);
  assert.equal(availableAction(s).kind === 'step', false);
  await driveTo(s, PLACES.culvertTunnel, { stop: 20 });
  assert.equal(availableAction(s).kind, 'step', 'from the driving seat');
  await act(s);
  Object.assign(s, { locomotion: 'foot' });
  Object.assign(s.player, { x: 745, y: 330 });
  await act(s);
  s.locomotion = 'van';
  Object.assign(s.van, { x: 540, y: 690, heading: 0, speed: 0 });
  await act(s);
  await clear(s);
  assert.equal(s.progress.shift.lead, 'Q10');
});

async function floodRun(s: Session, idle = 0): Promise<void> {
  if (idle) run(s, NO_INPUT, idle);
  if (s.locomotion === 'foot') {
    await walkTo(s, { x: s.van.x, y: s.van.y - 20 }, 20);
    await act(s);
  }
  const stops: Record<string, { x: number; y: number }> = { quay: { x: 470, y: 80 }, market: { x: 870, y: 80 }, ring: { x: 1008, y: 340 }, lane: { x: 300, y: 684 } };
  for (const id of ['quay', 'market', 'ring', 'lane']) {
    if (!s.tide || s.tide.lit.includes(id as never) || s.mode !== 'world') continue;
    await driveTo(s, stops[id], { stop: 22, maxSeconds: 60 });
  }
}

test('High water: four lamps, any order, and the chapter ends', async () => {
  const { s, store } = await start('nell_price');
  s.progress = { ...s.progress, flags: [...s.progress.flags, 'yard_shutter_open', 'goods_tunnel_open', 'van_tuned'], shift: { ...s.progress.shift, lead: 'Q10' } };
  await take(s);
  Object.assign(s.player, { x: 100, y: 600 });
  await act(s);
  run(s, NO_INPUT, 0.05);
  assert.ok(s.tide);
  assert.ok(rainLevel(s) > 1);
  assert.equal(s.van.x, s.map.vanStart.x, 'Gaz has brought the van round');
  await floodRun(s);
  assert.equal(s.tide?.lit.length ?? FLOOD_LAMPS.length, FLOOD_LAMPS.length);
  await settled(s);
  assert.ok(hasFlag(s.progress, 'riverside_complete'));
  const kinds = await clear(s);
  assert.deepEqual(kinds, ['finale', 'line', 'line', 'chapter_end']);
  assert.equal(s.mode, 'world');
  assert.ok(rainLevel(s) < 0.5, 'the rain eases');
  const saved = validateEnvelope(await store.load());
  assert.ok(saved.ok);
  assert.match(returnSummary(s.progress).next, /Chapter one complete/);
  openBoard(s);
  assert.ok(!s.prompts[0].choices.some((c) => c.id === 'take'));
});

test('High water: too slow is a soaking, not a failure, and lit lamps stay lit', async () => {
  const { s, store } = await start('mo_vale');
  s.progress = { ...s.progress, flags: [...s.progress.flags, 'yard_shutter_open', 'goods_tunnel_open'], shift: { ...s.progress.shift, lead: 'Q10' } };
  await take(s);
  Object.assign(s.player, { x: 100, y: 600 });
  await act(s);
  s.locomotion = 'van';
  await driveTo(s, { x: 300, y: 684 }, { stop: 22 });
  assert.deepEqual(s.tide!.lit, ['lane']);
  assert.ok(waterEdge(s.tide!.level) < 60);
  run(s, NO_INPUT, 140);
  assert.ok(s.outbox.some((e) => e.type === 'flooded'));
  assert.equal(s.prompts[0].kind, 'caught');
  await choose(s, 'ok');
  assert.deepEqual(s.tide!.lit, ['lane']);
  await floodRun(s);
  await settled(s);
  assert.ok(hasFlag(s.progress, 'riverside_complete'));
  // Closing the page in the middle loses nothing but the lamps.
  const again = await relaunch(store);
  assert.ok(hasFlag(again.s.progress, 'riverside_complete'));
});

test('a save from November, finished with shift one, is offered shift two', () => {
  const old = afterShiftOne('nell_price') as unknown as Record<string, unknown>;
  delete old.contests;
  delete old.daily;
  (old.shift as { lead: unknown }).lead = null;
  const v = validateEnvelope({ schemaVersion: 3, revision: 9, savedAt: '', progress: old, checkpoint: null });
  assert.ok(v.ok);
  assert.equal(v.ok && v.envelope.progress.shift.lead, 'Q05');
  assert.equal(v.ok && v.migratedFrom, 3);
});

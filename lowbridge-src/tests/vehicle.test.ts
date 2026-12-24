import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_INPUT } from '../src/rules/controls.ts';
import { harness, run as runFor } from './helpers.ts';
import type { VehicleState, VehicleWorld } from '../src/rules/vehicle.ts';
import { NO_CONTROLS, VAN, stepVehicle } from '../src/rules/vehicle.ts';

const STEP = 1 / 60;
const open: VehicleWorld = { blocked: () => false, onPavement: () => false, nearPoi: false };
const van = (over: Partial<VehicleState> = {}): VehicleState => ({
  x: 0, y: 0, heading: 0, speed: 0, steer: 0, contact: false, ...over,
});
const run = (v: VehicleState, seconds: number, c = NO_CONTROLS, world = open) => {
  let bumps = 0;
  for (let t = 0; t < seconds; t += STEP) if (stepVehicle(VAN, v, c, STEP, world).bump > 0) bumps++;
  return bumps;
};

test('throttle reaches top speed and releasing rolls to a stop', () => {
  const v = van();
  run(v, 2, { throttle: 1, steer: 0, brake: false });
  assert.equal(v.speed, VAN.maxForward);
  const x = v.x;
  run(v, 3);
  assert.equal(v.speed, 0);
  const rolled = v.x - x;
  assert.ok(rolled > 35 && rolled < 90, `coasted ${rolled.toFixed(0)}px`);
});

test('brake stops quickly, then the same control reverses', () => {
  const v = van({ speed: VAN.maxForward });
  const x = v.x;
  let t = 0;
  while (v.speed > 0) {
    stepVehicle(VAN, v, { throttle: 0, steer: 0, brake: true }, STEP, open);
    t += STEP;
  }
  assert.ok(v.x - x < 30, `stopping distance ${(v.x - x).toFixed(1)}px`);
  assert.ok(t < 0.4);
  run(v, 1, { throttle: 0, steer: 0, brake: true });
  assert.equal(v.speed, -VAN.maxReverse);
});

test('a stationary van does not turn on the spot', () => {
  const v = van();
  run(v, 1, { throttle: 0, steer: 1, brake: false });
  assert.equal(v.heading, 0);
});

test('turning circle widens with speed', () => {
  const slow = van({ speed: 40, steer: 1 });
  const fast = van({ speed: 150, steer: 1 });
  stepVehicle(VAN, slow, { throttle: 40 / 150, steer: 1, brake: false }, STEP, open);
  stepVehicle(VAN, fast, { throttle: 1, steer: 1, brake: false }, STEP, open);
  const radius = (v: VehicleState) => v.speed / (v.heading / STEP);
  assert.ok(radius(fast) > radius(slow) * 1.5);
});

test('hitting a wall stops the van and counts one bump', () => {
  const wall: VehicleWorld = { ...open, blocked: (p) => p.x > 100 };
  const v = van();
  const bumps = run(v, 3, { throttle: 1, steer: 0, brake: false }, wall);
  assert.equal(bumps, 1);
  assert.ok(v.x + VAN.halfLength <= 100);
  assert.ok(Math.abs(v.speed) < 20);
});

test('the pavement slows the van to a crawl', () => {
  const kerb: VehicleWorld = { ...open, onPavement: () => true };
  const v = van({ speed: VAN.maxForward });
  run(v, 1, { throttle: 1, steer: 0, brake: false }, kerb);
  assert.equal(v.speed, VAN.pavementMax);
});

// Steering A backs up when the pad is pulled behind the van, so this promise is steering C's.
test('facing the wrong way, asked to go the other: the van turns itself round, on every wide road', () => {
  const T = 16;
  let tried = 0;
  for (const road of harness().s.map.roads) {
    const r = road.rect;
    if (r.w * T < 260 || r.w < r.h) continue;
    for (let x = r.x * T + 40; x < (r.x + r.w) * T - 190; x += 60) {
      const { s } = harness();
      s.locomotion = 'van';
      Object.assign(s.van, { x, y: (r.y + r.h / 2) * T + 12, heading: Math.PI, speed: 0 });
      runFor(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 7);
      const off = Math.abs(Math.atan2(Math.sin(s.van.heading), Math.cos(s.van.heading)));
      assert.ok(off < 0.35, `${road.id} from ${x}: still ${off.toFixed(2)} rad off, at ${s.van.x.toFixed(0)},${s.van.y.toFixed(0)}`);
      tried++;
    }
  }
  assert.ok(tried > 25, `only ${tried} starts tried`);
});

test('driving straight at a wall still just stops there, and Reverse always wins', () => {
  const { s } = harness();
  s.locomotion = 'van';
  Object.assign(s.van, { x: 150, y: 620, heading: Math.PI, speed: 0 });
  runFor(s, { ...NO_INPUT, padX: -1, goButton: 1 }, 4);
  const x = s.van.x;
  runFor(s, { ...NO_INPUT, padX: -1, goButton: 1 }, 2);
  assert.ok(Math.abs(s.van.x - x) < 1.5, 'no bouncing off the wall');
  runFor(s, { ...NO_INPUT, brake: true }, 1);
  assert.ok(s.van.x > x + 10);
});

test('a shoulder clipped on a lamp post slides past; a square hit stops the van, then it edges round', () => {
  const { s } = harness();
  s.locomotion = 'van';
  // The lamp at (200, 422) just catches the van's left shoulder.
  Object.assign(s.van, { x: 160, y: 432, heading: 0, speed: 50 });
  runFor(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 2);
  assert.ok(s.van.x > 235, `ended at ${s.van.x.toFixed(0)}`);
  Object.assign(s.van, { x: 160, y: 423.5, heading: 0, speed: 50 });
  let bumps = 0;
  s.outbox.length = 0;
  runFor(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 0.7);
  bumps += s.outbox.filter((e) => e.type === 'bump').length;
  assert.ok(s.van.x < 200, 'head on is head on');
  assert.equal(bumps, 1, 'and it counts as a bump');
  runFor(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 2);
  assert.ok(s.van.x > 235, `still behind the lamp at ${s.van.x.toFixed(0)}`);
  // The end of the quay terrace: ten pixels from clear.
  Object.assign(s.van, { x: 272, y: 32, heading: 0, speed: 0 });
  runFor(s, { ...NO_INPUT, padX: 1, goButton: 1 }, 3);
  assert.ok(s.van.x > 330, `still behind the terrace at ${s.van.x.toFixed(0)},${s.van.y.toFixed(0)}`);
});

test('on foot, a post or a door edge is something you slip round', async () => {
  const { s } = harness();
  s.progress = { ...s.progress, flags: [...s.progress.flags, 'service_stair_open'] };
  // Straight down the service stair from anywhere across its width, bollard and all.
  for (let x = 652; x <= 692; x += 2) {
    Object.assign(s.player, { x, y: 164 });
    runFor(s, { ...NO_INPUT, padY: 1 }, 1.6);
    assert.ok(s.player.y > 200, `from ${x}: stopped at ${s.player.x.toFixed(1)},${s.player.y.toFixed(1)}`);
  }
  // A lamp post, dead centre.
  Object.assign(s.player, { x: 180, y: 422 });
  runFor(s, { ...NO_INPUT, padX: 1 }, 1.2);
  assert.ok(s.player.x > 215, `at ${s.player.x.toFixed(1)}`);
  // A plain wall is still a wall.
  Object.assign(s.player, { x: 72, y: 604 });
  runFor(s, { ...NO_INPUT, padX: -1 }, 1);
  const at = { ...s.player };
  runFor(s, { ...NO_INPUT, padX: -1 }, 1);
  assert.ok(Math.hypot(s.player.x - at.x, s.player.y - at.y) < 0.5, 'no sliding along a wall');
});

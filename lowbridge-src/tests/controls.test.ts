import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PRESET, NO_INPUT, askedTurn, padVector, vehicleControls } from '../src/rules/controls.ts';
import { cleanSettings } from '../src/settings.ts';
import { NO_CONTROLS, VAN, stepVehicle } from '../src/rules/vehicle.ts';

const NORTH = -Math.PI / 2;

test('pad pushed straight ahead drives straight', () => {
  const c = vehicleControls({ ...NO_INPUT, padY: -1 }, 'pad', NORTH);
  assert.equal(c.throttle, 1);
  assert.ok(Math.abs(c.steer) < 1e-9);
  assert.equal(c.brake, false);
});

test('pad pushed right while facing north steers clockwise', () => {
  const c = vehicleControls({ ...NO_INPUT, padX: 1 }, 'pad', NORTH);
  assert.equal(c.steer, 1);
  assert.ok(c.throttle > 0 && c.throttle < 1, 'eases off for a sharp turn');
});

test('pad dead zone springs to a stop', () => {
  assert.deepEqual(padVector({ ...NO_INPUT, padX: 0.1, padY: 0.1 }), { x: 0, y: 0 });
  const c = vehicleControls({ ...NO_INPUT, padX: 0.1 }, 'pad', NORTH);
  assert.equal(c.throttle, 0);
  assert.equal(c.steer, 0);
});

test('pad with brake aims the rear of the van', () => {
  // Facing north, rear points south. Pushing east should swing the rear east:
  // reversing with positive steer turns the nose anticlockwise.
  const c = vehicleControls({ ...NO_INPUT, padX: 1, brake: true }, 'pad', NORTH);
  assert.equal(c.brake, true);
  assert.equal(c.throttle, 0);
  assert.equal(c.steer, 1);
});

test('no input produces no movement in any preset', () => {
  for (const preset of ['steer', 'pad', 'hybrid'] as const) {
    const c = vehicleControls(NO_INPUT, preset, 0);
    assert.equal(c.throttle, 0);
    assert.equal(c.steer, 0);
    assert.equal(c.brake, false);
  }
});

test('pad pulled back from a standstill reverses', () => {
  const c = vehicleControls({ ...NO_INPUT, padY: 1 }, 'pad', NORTH, 0);
  assert.equal(c.brake, true, 'brake/reverse engaged');
  assert.equal(c.throttle, 0);
  assert.ok(Math.abs(c.steer) < 1e-9, 'straight back');
});

test('pad pulled back while driving forwards brakes in a straight line first', () => {
  const c = vehicleControls({ ...NO_INPUT, padY: 1, padX: 0.3 }, 'pad', NORTH, 120);
  assert.deepEqual(c, { throttle: 0, steer: 0, brake: true });
});

test('pad to the side drives forwards from a standstill, but keeps reversing once moving back', () => {
  const side = { ...NO_INPUT, padX: 1, padY: 0.25 }; // about 104° off a north-facing van
  assert.equal(vehicleControls(side, 'pad', NORTH, 0).brake, false, 'standstill: drive forwards');
  assert.equal(vehicleControls(side, 'pad', NORTH, -30).brake, true, 'already reversing: stay in reverse');
});

test('steering C: the pad only points, Go drives', () => {
  const ahead = vehicleControls({ ...NO_INPUT, padY: -1 }, 'hybrid', NORTH, 0);
  assert.equal(ahead.throttle, 0, 'no Go, no throttle');
  const right = vehicleControls({ ...NO_INPUT, padX: 1 }, 'hybrid', NORTH, 60);
  assert.deepEqual(right, { throttle: 0, steer: 1, brake: false }, 'steers while rolling');
  const go = vehicleControls({ ...NO_INPUT, goButton: 1 }, 'hybrid', NORTH, 0);
  assert.deepEqual(go, { throttle: 1, steer: 0, brake: false }, 'Go alone drives straight');
  const half = vehicleControls({ ...NO_INPUT, padY: -0.5, goButton: 1 }, 'hybrid', NORTH, 0);
  assert.equal(half.throttle, 1, 'a small push still drives at full Go');
});

test('steering C: Go only drives forwards; pointing behind swings round', () => {
  const behind = vehicleControls({ ...NO_INPUT, padY: 1, padX: 0.1, goButton: 1 }, 'hybrid', NORTH, 0);
  assert.equal(behind.brake, false, 'never reverses on Go');
  assert.ok(behind.throttle > 0 && behind.throttle < 1, 'eases off to turn round');
  assert.equal(Math.abs(behind.steer), 1);
  const pointOnly = vehicleControls({ ...NO_INPUT, padY: -1 }, 'hybrid', NORTH, 0);
  assert.equal(pointOnly.throttle, 0, 'pointing is not Go');
});

test('steering C: Brake/Reverse backs up straight, and the pad still sets where the front points', () => {
  const straight = vehicleControls({ ...NO_INPUT, brake: true }, 'hybrid', NORTH, 0);
  assert.deepEqual(straight, { throttle: 0, steer: 0, brake: true });
  // Reversing, facing north, pad points north-east: nose turns right, so steer is negative while going back.
  const turn = vehicleControls({ ...NO_INPUT, brake: true, padX: 0.7, padY: -0.7 }, 'hybrid', NORTH, -30);
  assert.equal(turn.brake, true);
  assert.ok(turn.steer < 0);
});

// ------------------------------------------------------------------ steering D

const OPEN = { blocked: () => false, onPavement: () => false, nearPoi: false };
const van = (heading: number, speed = 0) => ({ x: 0, y: 0, heading, speed, steer: 0, contact: false });

test('one thumb is the default, on the right-hand side, until someone chooses otherwise', () => {
  assert.equal(DEFAULT_PRESET, 'pad');
  assert.deepEqual([cleanSettings(null).preset, cleanSettings(null).side], ['pad', 'right']);
  assert.deepEqual([cleanSettings({ preset: 'steer', side: 'left' }).preset, cleanSettings({ side: 'left' }).side], ['steer', 'left']);
  assert.equal(cleanSettings({ side: 'middle', preset: 'wheel' }).side, 'right');
});

test('steering D: left is the van’s left whichever way it faces', () => {
  for (const heading of [0, Math.PI / 2, Math.PI, NORTH, 0.7, -2.2]) {
    const left = vehicleControls({ ...NO_INPUT, padX: -1, goButton: 1 }, 'steer', heading, 60);
    const right = vehicleControls({ ...NO_INPUT, padX: 1, goButton: 1 }, 'steer', heading, 60);
    assert.equal(left.steer, -1);
    assert.equal(right.steer, 1);
    // Up and down on the pad change nothing.
    assert.deepEqual(vehicleControls({ ...NO_INPUT, padX: -1, padY: 1, goButton: 1 }, 'steer', heading, 60), left);
    const v = van(heading, 60);
    for (let i = 0; i < 30; i++) stepVehicle(VAN, v, left, 1 / 60, OPEN);
    assert.ok(v.heading < heading - 0.3, 'and the van really does turn left');
  }
});

test('steering D: a small slide steers gently; the pad alone never drives', () => {
  const small = vehicleControls({ ...NO_INPUT, padX: 0.4, goButton: 1 }, 'steer', NORTH, 60);
  assert.ok(small.steer > 0.05 && small.steer < 0.35, String(small.steer));
  assert.equal(vehicleControls({ ...NO_INPUT, padX: 1, padY: -1 }, 'steer', NORTH).throttle, 0);
  assert.equal(vehicleControls({ ...NO_INPUT, padX: 0.1, goButton: 1 }, 'steer', NORTH, 0).steer, 0, 'dead zone');
});

test('steering D: let go and it straightens up along the street, but only when nearly there', () => {
  const v = van(NORTH + 0.4, 90);
  for (let i = 0; i < 90; i++) stepVehicle(VAN, v, vehicleControls({ ...NO_INPUT, goButton: 1 }, 'steer', v.heading, v.speed), 1 / 60, OPEN);
  assert.ok(Math.abs(v.heading - NORTH) < 0.03, `ended ${v.heading - NORTH} off`);
  assert.equal(vehicleControls({ ...NO_INPUT, goButton: 1 }, 'steer', NORTH + 0.7, 90).steer, 0, 'crossing a yard on the diagonal is left alone');
  assert.equal(vehicleControls(NO_INPUT, 'steer', NORTH + 0.3, 0).steer, 0, 'parked: hands off');
});

test('steering D: Brake/Reverse and the keyboard pedals', () => {
  assert.deepEqual(vehicleControls({ ...NO_INPUT, brake: true, goButton: 1 }, 'steer', NORTH, 0), { throttle: 0, steer: 0, brake: true });
  // Reversing with the wheel to the left swings the tail left, as in any car: the nose goes right.
  const v = van(NORTH);
  for (let i = 0; i < 60; i++) stepVehicle(VAN, v, vehicleControls({ ...NO_INPUT, brake: true, padX: -1 }, 'steer', v.heading, v.speed), 1 / 60, OPEN);
  assert.ok(v.heading > NORTH && v.x < 0);
  const up = vehicleControls({ ...NO_INPUT, padX: -0.7, padY: -0.7, keyUp: true }, 'steer', NORTH, 0);
  assert.ok(up.throttle > 0 && up.steer < 0);
  assert.equal(vehicleControls({ ...NO_INPUT, padY: 1, keyDown: true }, 'steer', NORTH, 0).brake, true);
  assert.deepEqual(NO_CONTROLS, { throttle: 0, steer: 0, brake: false });
});

test('asking for a turn: a side in steering D, a screen direction in the others', () => {
  assert.equal(askedTurn({ ...NO_INPUT, padX: -1 }, 'steer', 2)! < 0, true);
  assert.equal(askedTurn({ ...NO_INPUT, padY: 1 }, 'steer', 2), null);
  assert.ok(Math.abs(askedTurn({ ...NO_INPUT, padX: 1 }, 'hybrid', NORTH)! - Math.PI / 2) < 1e-9);
  assert.equal(askedTurn(NO_INPUT, 'pad', 0), null);
});

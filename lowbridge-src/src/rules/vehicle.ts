// Vehicle and walker movement. Both steering presets feed the same
// VehicleControls into the same physics, so a preset only changes how
// thumbs and keys become throttle, brake and steer.

import type { Vec } from './math.ts';
import { boxOutline, clamp } from './math.ts';

export interface VehicleSpec {
  id: string;
  halfLength: number;
  halfWidth: number;
  /** px per second */
  maxForward: number;
  maxReverse: number;
  pavementMax: number;
  /** px per second squared */
  accel: number;
  reverseAccel: number;
  brakeDecel: number;
  coastDecel: number;
  /** Stronger rolling drag near points of interest, so the van settles where you mean to stop. */
  poiCoastDecel: number;
  /** Turning radius in px grows with speed: minRadius + radiusPerSpeed * |speed|. */
  minRadius: number;
  radiusPerSpeed: number;
  maxYawRate: number;
  /** How fast the wheels follow the steering input, in full-lock units per second. */
  steerRate: number;
  /** Highest speed at which the driver can get out. */
  exitSpeed: number;
}

export const VAN: VehicleSpec = {
  id: 'courier_van',
  halfLength: 15,
  halfWidth: 8.5,
  // Slowed from 150 after phone tests: "maybe drive a bit slower".
  maxForward: 110,
  maxReverse: 45,
  pavementMax: 60,
  accel: 150,
  reverseAccel: 150,
  brakeDecel: 460,
  coastDecel: 115,
  poiCoastDecel: 240,
  minRadius: 24,
  radiusPerSpeed: 0.26,
  maxYawRate: 3,
  steerRate: 7,
  exitSpeed: 14,
};

/** The express car: quicker, with a wider turning circle. Taking it brings the patrol. */
export const EXPRESS: VehicleSpec = {
  ...VAN,
  id: 'express_car',
  halfLength: 13,
  halfWidth: 7.5,
  maxForward: 165,
  maxReverse: 50,
  pavementMax: 70,
  accel: 230,
  minRadius: 34,
  radiusPerSpeed: 0.34,
};

/** The patrol car: faster than the van, slower than the express car. */
export const PATROL: VehicleSpec = {
  ...VAN,
  id: 'patrol_car',
  halfLength: 14,
  halfWidth: 8,
  maxForward: 120,
  maxReverse: 60,
  pavementMax: 80,
  accel: 190,
  minRadius: 26,
  radiusPerSpeed: 0.24,
};

export interface VehicleState {
  x: number;
  y: number;
  heading: number;
  /** Signed speed along the heading. Negative is reversing. */
  speed: number;
  /** Current wheel angle, -1..1. Positive turns clockwise on screen. */
  steer: number;
  /** True while touching an obstacle; used so one hit counts as one bump. */
  contact: boolean;
  /** Seconds spent pushing at something that won't move. */
  pinned?: number;
}

export interface VehicleControls {
  throttle: number;
  steer: number;
  brake: boolean;
}

export const NO_CONTROLS: VehicleControls = { throttle: 0, steer: 0, brake: false };

export interface VehicleWorld {
  blocked(p: Vec): boolean;
  onPavement(p: Vec): boolean;
  nearPoi: boolean;
}

export interface VehicleStepResult {
  /** Impact speed in px/s when this step starts a collision, otherwise 0. */
  bump: number;
}

const STOP_EPS = 4;
/** px per second sideways when a shoulder slips past something it only just caught. */
const SLIP_SPEED = 80;
const SLIP = [0.8, 1.6, 2.6, 3.6, 4.6, 5.5];
/** Keep pushing at a post or a corner this long and the van edges round it, more slowly. Walls are too wide for this. */
const SQUEEZE_AFTER = 0.25;
const SQUEEZE_SPEED = 45;
const SQUEEZE = [6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 13];

export function stepVehicle(
  spec: VehicleSpec,
  v: VehicleState,
  c: VehicleControls,
  dt: number,
  world: VehicleWorld,
): VehicleStepResult {
  const cap = world.onPavement(v) ? spec.pavementMax : spec.maxForward;
  const coast = world.nearPoi ? spec.poiCoastDecel : spec.coastDecel;
  const throttle = clamp(c.throttle, 0, 1);
  let speed = v.speed;

  if (c.brake) {
    if (speed > STOP_EPS) speed = Math.max(0, speed - spec.brakeDecel * dt);
    else speed = Math.max(-spec.maxReverse, speed - spec.reverseAccel * dt);
  } else if (throttle > 0.01) {
    if (speed < -STOP_EPS) {
      speed = Math.min(0, speed + spec.brakeDecel * dt);
    } else {
      const target = cap * throttle;
      speed = speed < target ? Math.min(target, speed + spec.accel * dt) : Math.max(target, speed - coast * dt);
    }
  } else if (speed > 0) {
    speed = Math.max(0, speed - coast * dt);
  } else if (speed < 0) {
    speed = Math.min(0, speed + coast * dt);
  }
  // Mounting the pavement drags the van down to a crawl.
  if (speed > cap) speed = Math.max(cap, speed - 300 * dt);

  const steerTarget = clamp(c.steer, -1, 1);
  const steer = v.steer + clamp(steerTarget - v.steer, -spec.steerRate * dt, spec.steerRate * dt);
  const radius = spec.minRadius + spec.radiusPerSpeed * Math.abs(speed);
  const yaw = clamp((speed / radius) * steer, -spec.maxYawRate, spec.maxYawRate);

  const nh = v.heading + yaw * dt;
  const nx = v.x + Math.cos(nh) * speed * dt;
  const ny = v.y + Math.sin(nh) * speed * dt;
  const hits = (x: number, y: number, h: number) =>
    boxOutline(x, y, h, spec.halfLength, spec.halfWidth).some((p) => world.blocked(p));

  v.steer = steer;
  let bump = 0;
  if (!hits(nx, ny, nh)) {
    v.x = nx;
    v.y = ny;
    v.heading = nh;
    v.speed = speed;
    v.contact = false;
    // Giving ground for a moment isn't getting free.
    if (Math.abs(speed) > 20 || throttle <= 0.01 || c.brake) v.pinned = 0;
    return { bump };
  }

  // A shoulder caught on a lamp post or the corner of a wall: ease sideways past it, over a few steps.
  const side = { x: -Math.sin(nh), y: Math.cos(nh) };
  const pushing = throttle > 0.01 && !c.brake;
  v.pinned = pushing ? (v.pinned ?? 0) + dt : 0;
  const squeeze = v.pinned > SQUEEZE_AFTER;
  const ahead = speed < 0 ? -3 : 3;
  for (const off of (squeeze ? [...SLIP, ...SQUEEZE] : SLIP).flatMap((o) => [o, -o])) {
    if (hits(nx + side.x * off, ny + side.y * off, nh)) continue;
    // Clear a little further on too, or this is only the curve of the post.
    if (hits(nx + side.x * off + ahead * Math.cos(nh), ny + side.y * off + ahead * Math.sin(nh), nh)) continue;
    const most = (squeeze ? SQUEEZE_SPEED : SLIP_SPEED) * dt;
    const step = clamp(off, -most, most);
    const from = step === off ? { x: nx, y: ny } : { x: v.x, y: v.y };
    // Posts are round, so moving across one while touching it means giving a little ground.
    const back = (squeeze && step !== off ? [0, 0.4, 1, 2] : [0]).find(
      (b) => !hits(from.x + side.x * step - Math.cos(nh) * b, from.y + side.y * step - Math.sin(nh) * b, nh),
    );
    if (back === undefined) continue;
    const x = from.x + side.x * step - Math.cos(nh) * back;
    const y = from.y + side.y * step - Math.sin(nh) * back;
    v.x = x;
    v.y = y;
    v.heading = nh;
    v.speed = speed * 0.94;
    v.contact = true;
    return { bump };
  }

  // Blocked: try to slide along the obstacle before giving up.
  const intended = Math.abs(speed * dt);
  const candidates: [number, number, number][] = [
    [nx, v.y, nh],
    [v.x, ny, nh],
    [nx, v.y, v.heading],
    [v.x, ny, v.heading],
    [v.x, v.y, nh],
  ];
  let moved = 0;
  let found = false;
  for (const [x, y, h] of candidates) {
    if (!hits(x, y, h)) {
      moved = Math.hypot(x - v.x, y - v.y);
      v.x = x;
      v.y = y;
      v.heading = h;
      found = true;
      break;
    }
  }
  const hard = !found || moved < intended * 0.35;
  if (hard) {
    if (!v.contact && Math.abs(speed) > 30) bump = Math.abs(speed);
    // A light bounce reads as a bump without throwing the van around.
    speed = Math.abs(speed) > 30 ? -Math.sign(speed) * Math.min(Math.abs(speed) * 0.2, 18) : 0;
  } else {
    if (!v.contact && Math.abs(speed) > 70) bump = Math.abs(speed) * 0.5;
    speed *= 0.9;
  }
  v.speed = speed;
  v.contact = true;
  return { bump };
}

// ---------------------------------------------------------------- on foot

export const WALKER = { radius: 5, speed: 72 };

export interface WalkerState {
  x: number;
  y: number;
  facing: number;
}

function circleBlocked(x: number, y: number, r: number, blocked: (p: Vec) => boolean): boolean {
  if (blocked({ x, y })) return true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (blocked({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r })) return true;
  }
  return false;
}

/** Screen-relative walking with wall sliding. `move` has magnitude 0..1. */
export function stepWalker(w: WalkerState, move: Vec, dt: number, blocked: (p: Vec) => boolean): void {
  const mag = Math.hypot(move.x, move.y);
  if (mag < 0.001) return;
  const scale = Math.min(mag, 1) / mag;
  const dx = move.x * scale * WALKER.speed * dt;
  const dy = move.y * scale * WALKER.speed * dt;
  w.facing = Math.atan2(move.y, move.x);
  const from = { x: w.x, y: w.y };
  if (!circleBlocked(w.x + dx, w.y, WALKER.radius, blocked)) w.x += dx;
  if (!circleBlocked(w.x, w.y + dy, WALKER.radius, blocked)) w.y += dy;
  const want = Math.hypot(dx, dy);
  if (Math.hypot(w.x - from.x, w.y - from.y) > want * 0.3) return;
  // Stopped by a post or the edge of a doorway: slip round it if there's a gap within a step or two.
  const f = { x: dx / want, y: dy / want };
  const free = (off: number, ahead: number) =>
    !circleBlocked(from.x + f.x * ahead - f.y * off, from.y + f.y * ahead + f.x * off, WALKER.radius, blocked);
  for (let off = 0.5; off <= 11; off += 0.5) {
    for (const o of [off, -off]) {
      if (!free(o, 1.5) || !free(o, 4)) continue;
      const step = clamp(o, -want, want);
      // Posts are round: give a little ground to get across one.
      const back = [0, -0.4, -1].find((b) => free(step, b));
      if (back === undefined) continue;
      w.x = from.x + f.x * back - f.y * step;
      w.y = from.y + f.y * back + f.x * step;
      return;
    }
  }
}

export const walkerFits = (p: Vec, blocked: (p: Vec) => boolean): boolean =>
  !circleBlocked(p.x, p.y, WALKER.radius, blocked);

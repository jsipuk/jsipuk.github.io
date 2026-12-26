// The moving parts of the later jobs: a coin to tail, a signal to home in on,
// a river to beat, and the van's boost. Plain state and fixed steps, no drawing.

import { FLOOD_LAMPS } from './content.ts';
import type { FloodLampId } from './content.ts';
import type { Vec } from './math.ts';

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

// -------------------------------------------------------------------- tail

export interface Tail {
  path: Vec[];
  leg: number;
  x: number;
  y: number;
  /** Seconds you have been too far behind. */
  lost: number;
  /** Seconds of fright left: it runs when crowded. */
  bolt: number;
  /** Waits for you to notice it before the first move. */
  wait: number;
}

export const TAIL = { speed: 54, bolt: 104, near: 17, far: 145, patience: 3 };

export function createTail(path: Vec[]): Tail {
  return { path, leg: 1, x: path[0].x, y: path[0].y, lost: 0, bolt: 0, wait: 1.6 };
}

export function stepTail(t: Tail, you: Vec, dt: number): 'rolling' | 'lost' | 'arrived' {
  const gap = dist(t, you);
  if (gap > TAIL.far) {
    t.lost += dt;
    if (t.lost > TAIL.patience) return 'lost';
  } else t.lost = Math.max(0, t.lost - dt * 2);
  if (t.wait > 0) {
    t.wait -= dt;
    return 'rolling';
  }
  if (gap < TAIL.near) t.bolt = 0.8;
  t.bolt = Math.max(0, t.bolt - dt);
  let left = (t.bolt > 0 ? TAIL.bolt : TAIL.speed) * dt;
  while (left > 0 && t.leg < t.path.length) {
    const to = t.path[t.leg];
    const d = dist(t, to);
    if (d <= left) {
      t.x = to.x;
      t.y = to.y;
      t.leg += 1;
      left -= d;
    } else {
      t.x += ((to.x - t.x) / d) * left;
      t.y += ((to.y - t.y) / d) * left;
      left = 0;
    }
  }
  return t.leg >= t.path.length ? 'arrived' : 'rolling';
}

// ------------------------------------------------------------------ signal

/** How strongly a hidden place rings from here: 0 silent, 1 on top of it. */
export const signalAt = (you: Vec, at: Vec): number => Math.max(0, Math.min(1, 1 - dist(you, at) / 520)) ** 1.3;

export const signalBars = (level: number): string => {
  const n = Math.round(level * 6);
  return '▮'.repeat(n) + '▯'.repeat(6 - n);
};

// -------------------------------------------------------------------- tide

export interface Tide {
  /** 0 in its bed, 1 over the market. */
  level: number;
  lit: FloodLampId[];
  time: number;
}

export const TIDE = { seconds: 105, perLamp: 0.1, reach: 50, slow: 45, retryLevel: 0.2 };

export const createTide = (lit: FloodLampId[] = [], level = 0): Tide => ({ level, lit: [...lit], time: 0 });

/** How far south the water has come, in px. At rest it stays behind the quay wall. */
export const waterEdge = (level: number): number => 24 + level * 150;

export function stepTide(t: Tide, you: Vec, speed: number, dt: number): { lamp: FloodLampId | null; flooded: boolean } {
  t.time += dt;
  t.level = Math.min(1, t.level + dt / TIDE.seconds);
  let lamp: FloodLampId | null = null;
  if (Math.abs(speed) <= TIDE.slow) {
    const near = FLOOD_LAMPS.find((l) => !t.lit.includes(l.id) && dist(l.at, you) < TIDE.reach);
    if (near) {
      lamp = near.id;
      t.lit.push(near.id);
      t.level = Math.max(0, t.level - TIDE.perLamp);
    }
  }
  return { lamp, flooded: t.level >= 1 };
}

// ------------------------------------------------------------ three-point turn

/**
 * Help for a van that's up against something while the driver is asking to go another way.
 * Nose to a wall: it backs off, swinging round, then carries on. Tail to a wall in steering A,
 * where pulling back means "go that way": it pulls out forwards instead. Pushing straight at a
 * wall gets no help, and the Brake/Reverse button always overrides it.
 */
export interface Unstick {
  /** Seconds spent going nowhere. */
  held: number;
  /** Seconds of the way out left. */
  back: number;
  /** Which way out: true pulls forwards, because it's the tail that's against something. */
  forwards?: boolean;
}

/** What the driver is asking for: how far round from the nose, and whether that means reversing. */
export interface Asking {
  nose: number;
  backing: boolean;
}

/** `slight` to `angle`: nearly straight, but caught on a corner. That gets help too, after longer. */
export const UNSTICK = { after: 0.22, back: 0.8, angle: 0.35, slight: 0.15, slightAfter: 0.6 };

/** Returns how to drive out of it, or null to drive normally. */
export function stepUnstick(u: Unstick, ask: Asking | null, speed: number, contact: boolean, dt: number): { steer: number; forwards: boolean } | null {
  if (!ask || Math.abs(ask.nose) < UNSTICK.slight) {
    u.held = 0;
    u.back = 0;
    return null;
  }
  // Backing off swings the nose round with the wheel the other way; pulling forwards, with it.
  const out = () => {
    const steer = Math.max(-1, Math.min(1, ask.nose / 0.45));
    return { steer: u.forwards ? steer : -steer, forwards: u.forwards === true };
  };
  if (u.back > 0) {
    u.back -= dt;
    // That way is blocked as well: try the other from here.
    if (contact && Math.abs(speed) < 2 && u.back < UNSTICK.back - 0.25) u.back = 0;
    return u.back > 0 ? out() : null;
  }
  u.held = Math.abs(speed) < 5 && contact ? u.held + dt : 0;
  if (u.held < (Math.abs(ask.nose) < UNSTICK.angle ? UNSTICK.slightAfter : UNSTICK.after)) return null;
  u.held = 0;
  u.back = UNSTICK.back;
  u.forwards = ask.backing;
  return out();
}

// ------------------------------------------------------------------- boost

export interface Boost {
  /** 0 empty, 1 full. */
  charge: number;
  on: boolean;
}

export const BOOST = { top: 172, accel: 330, burn: 1 / 2.4, refill: 1 / 8, minimum: 0.12, pigeons: 0.25 };

/** Spend while held and there is something in the tank; refill whenever it is let go. */
export function stepBoost(b: Boost, held: boolean, usable: boolean, dt: number): void {
  const starting = held && usable && !b.on && b.charge > BOOST.minimum;
  b.on = held && usable && (b.on || starting) && b.charge > 0;
  b.charge = b.on ? Math.max(0, b.charge - BOOST.burn * dt) : Math.min(1, b.charge + BOOST.refill * dt);
  if (b.charge === 0) b.on = false;
}

// Turns raw thumb and key state into semantic movement for the current preset.
// Every preset drives the same van physics; only the mapping differs.
//
// Steering A, "pad" (the default since 26 December 2026, the owner's pick after
// trying all three on a phone): the van moves towards the thumb. Push ahead or to
// the side and it steers to face that way and drives, faster the further you push.
// Pull back (well behind where it faces) and it brakes, then reverses with its rear
// swinging towards the thumb. Let go and it rolls to a stop.
// Steering D, "steer": a steering wheel. Left and right turn the van to its own
// left and right, whichever way it faces on the screen. Go and Brake/Reverse are
// pedals. With the pad idle the van straightens up along the street, because
// every road is square to the screen.
// Steering C, "hybrid": the pad always says which way the front of the van should
// point, going forwards or backwards. Go only drives forwards; Brake/Reverse is
// the only way back, and reverses straight with the pad idle.
// Walking always uses the screen-relative pad.
//
// Steering B (left/right buttons, Go, Brake) was tried and retired on
// 22 November 2026: the owner preferred a pad on the left to big arrow buttons.
// D brings back what B did well (the owner's quickest lap, and no bumps) on a pad.

import type { Vec } from './math.ts';
import { angleDiff, clamp } from './math.ts';
import type { VehicleControls } from './vehicle.ts';

export type SteeringPreset = 'steer' | 'hybrid' | 'pad';

export const PRESETS: Record<SteeringPreset, { letter: string; name: string; summary: string }> = {
  pad: {
    letter: 'A',
    name: 'One thumb',
    summary: 'Push the way you want to go on the screen, and it drives there. Pull back to reverse. Let go to stop.',
  },
  steer: {
    letter: 'D',
    name: 'Wheel',
    summary: 'Left is always the van’s left, right is always its right, whichever way it’s facing. Hold Go to drive. Let the pad go and it straightens up.',
  },
  hybrid: {
    letter: 'C',
    name: 'Point',
    summary: 'Point the pad the way the van should face on the screen. Hold Go to drive.',
  },
};

export const DEFAULT_PRESET: SteeringPreset = 'pad';
export const isPreset = (v: unknown): v is SteeringPreset => typeof v === 'string' && Object.hasOwn(PRESETS, v);

/** Labels for presets that appear in older lap logs but are no longer offered. */
export const RETIRED_PRESETS: Record<string, string> = { wheel: 'B · Wheel and pedals (retired)' };

export interface RawInput {
  /** Screen-relative direction from the touch pad or direction keys, magnitude 0..1. */
  padX: number;
  padY: number;
  /** 0..1 from the Go button or Shift. */
  goButton: number;
  /** Brake/Reverse button or Space. */
  brake: boolean;
  /** Boost button, or B. Does nothing where the van has no boost. */
  boost?: boolean;
  /** Up and down on a keyboard: the pedals in steering D, where the pad has no up or down. */
  keyUp?: boolean;
  keyDown?: boolean;
}

export const NO_INPUT: RawInput = { padX: 0, padY: 0, goButton: 0, brake: false };

export const PAD_DEADZONE = 0.18;

/** Pad vector with the dead zone removed and the remainder rescaled to 0..1. */
export function padVector(raw: RawInput): Vec {
  const mag = Math.hypot(raw.padX, raw.padY);
  if (mag < PAD_DEADZONE) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - PAD_DEADZONE) / (1 - PAD_DEADZONE));
  return { x: (raw.padX / mag) * scaled, y: (raw.padY / mag) * scaled };
}

export const walkVector = (raw: RawInput): Vec => padVector(raw);

/** Angle error (radians) that gives full steering lock. */
const PAD_FULL_LOCK = 0.45;
/** Steering A: pull the pad further than this from the van's facing (about 115°) and it backs up. */
export const PAD_REVERSE_START = 2.0;
/** Steering A: once reversing, it stays in reverse until the thumb is back within about 80°. */
export const PAD_REVERSE_HOLD = 1.4;

export function vehicleControls(
  raw: RawInput,
  preset: SteeringPreset,
  heading: number,
  speed = 0,
): VehicleControls {
  if (preset === 'steer') return steerControls(raw, heading, speed);
  return preset === 'hybrid' ? hybridControls(raw, heading, speed) : padControls(raw, heading, speed);
}

/** Steering D: sideways pad travel, dead zone removed. Small slides steer gently, for lane changes. */
function wheel(raw: RawInput): number {
  const x = Math.min(1, Math.max(0, (Math.abs(raw.padX) - PAD_DEADZONE) / (1 - PAD_DEADZONE)));
  return Math.sign(raw.padX) * x ** 1.35;
}

/** Steering D: hands off, it lines up with the street if it's within about 25° of it. */
export const STRAIGHTEN = { within: 0.44, above: 12 };

function steerControls(raw: RawInput, heading: number, speed: number): VehicleControls {
  const brake = raw.brake || raw.keyDown === true;
  const go = !brake && (raw.goButton > 0 || raw.keyUp === true);
  let steer = wheel(raw);
  if (steer === 0 && speed > STRAIGHTEN.above) {
    const off = angleDiff(Math.round(heading / (Math.PI / 2)) * (Math.PI / 2), heading);
    if (Math.abs(off) < STRAIGHTEN.within) steer = clamp(off / PAD_FULL_LOCK, -0.7, 0.7);
  }
  // Easing off at full lock keeps a right angle inside one road's width.
  return { throttle: go ? 1 - 0.35 * Math.abs(wheel(raw)) : 0, steer, brake };
}

/**
 * How far round the driver is asking to go, from where the van faces, or null with the pad idle.
 * Used to turn the van round when it's nose to a wall.
 */
export function askedTurn(raw: RawInput, preset: SteeringPreset, heading: number): number | null {
  if (preset === 'steer') return Math.abs(raw.padX) > 0.4 ? Math.sign(raw.padX) * 1.2 : null;
  return Math.hypot(raw.padX, raw.padY) > 0.4 ? angleDiff(Math.atan2(raw.padY, raw.padX), heading) : null;
}

function hybridControls(raw: RawInput, heading: number, speed: number): VehicleControls {
  const pad = padVector(raw);
  const go = raw.goButton > 0;
  if (Math.hypot(pad.x, pad.y) === 0) return { throttle: go ? 1 : 0, steer: 0, brake: raw.brake };
  // Turn the front towards the thumb. Going backwards the same wheel angle turns
  // the nose the other way, so the steer flips to keep that promise.
  const nose = angleDiff(Math.atan2(pad.y, pad.x), heading);
  const backing = speed < -2 || (raw.brake && speed <= 4);
  const steer = clamp(((backing ? -1 : 1) * nose) / PAD_FULL_LOCK, -1, 1);
  if (raw.brake) return { throttle: 0, steer, brake: true };
  const off = Math.abs(nose);
  // Pointing behind with Go held swings the van round rather than reversing.
  const ease = off > 2.3 ? 0.55 : off > 1.2 ? 0.75 : 1;
  return { throttle: go ? ease : 0, steer, brake: false };
}

function padControls(raw: RawInput, heading: number, speed: number): VehicleControls {
  const pad = padVector(raw);
  const mag = Math.hypot(pad.x, pad.y);
  if (mag === 0) return { throttle: 0, steer: 0, brake: raw.brake };
  const target = Math.atan2(pad.y, pad.x);
  const diff = angleDiff(target, heading);
  const off = Math.abs(diff);
  const backwards = off > (speed < -2 ? PAD_REVERSE_HOLD : PAD_REVERSE_START);

  if (backwards || raw.brake) {
    // Still rolling forwards: brake first. Pulling back brakes in a straight line.
    if (speed > 4) return { throttle: 0, steer: backwards ? 0 : clamp(diff / PAD_FULL_LOCK, -1, 1), brake: true };
    // Stopped or reversing: back up, swinging the rear towards the thumb.
    const rear = angleDiff(target, heading + Math.PI);
    return { throttle: 0, steer: clamp(-rear / PAD_FULL_LOCK, -1, 1), brake: true };
  }

  // Ease off while swinging round so a sharp push turns rather than overshoots.
  const ease = off > 1.2 ? 0.75 : 1;
  return { throttle: mag * ease, steer: clamp(diff / PAD_FULL_LOCK, -1, 1), brake: false };
}

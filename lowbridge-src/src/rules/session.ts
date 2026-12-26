// The running world for Riverside Q01: walking, two vehicles, the patrol,
// interactions and prompts. Durable changes go through `transition`, which
// queues them, commits the next Progress through the injected `commit` and
// only then applies it and emits its events. No rendering or DOM here.

import type { CreatureId, FloodLampId, Line, PersonId, QuickId, SymbolId } from './content.ts';
import {
  ADA_LINES,
  BEATS,
  ECHO_ROUNDS,
  FINALE,
  FLOOD_LAMPS,
  CHIP_LINES,
  CLOSE_REPLY,
  SHOPS,
  WRONG_NUMBERS,
  CREATURES,
  LINES,
  LOST_SITES,
  NOTICE_MACHINE,
  PEOPLE,
  QUICK_JOBS,
  RESULT_TEXT,
  SYMBOLS,
  TICKET_CRAB,
} from './content.ts';
import type { ContestEvent, ContestState, Move } from './contest.ts';
import { RIVALS, playTurn, rivalId, startContest, tellTurn } from './contest.ts';
import type { RawInput, SteeringPreset } from './controls.ts';
import { askedTurn, NO_INPUT, vehicleControls, walkVector } from './controls.ts';
import type { Door, Par } from './daily.ts';
import { ALL_GATES, COUNT_IN, DROPS, DROP_REACH, KNOCK_PENALTY, MEDALS, clock, medalFor, parFor, roundFor, shortDate } from './daily.ts';
import type { Boost, Tail, Tide, Unstick } from './missions.ts';
import { BOOST, TIDE, createTail, createTide, signalAt, signalBars, stepBoost, stepTail, stepTide, stepUnstick, waterEdge } from './missions.ts';
import type { Vec } from './math.ts';
import { distanceToBox, forward, pointInRect, rightOf } from './math.ts';
import type { StreetMap } from './map.ts';
import { Surface, gapToRect, isBlocked, surfaceAt } from './map.ts';
import type { EncounterAction, GameEvent, Progress, Result, Stats, StylePart, DailyBest } from './progress.ts';
import type { Ambient, AmbientEvent } from './ambient.ts';
import { createAmbient, honk as honkAmbient, stepAmbient, talk as talkTo, talkTarget } from './ambient.ts';
import {
  addStats,
  setStyle,
  acceptQ01,
  advanceQuick,
  breakCargo,
  carryingBattery,
  chooseCloseCrew,
  completeStep,
  deliverBattery,
  dropQuick,
  encounterAct,
  finishDaily,
  handoverConsequence,
  hasFlag,
  hearCounteroffer,
  liftShutter,
  newlyUnlocked,
  noticeMachine,
  quickStep,
  setTeam,
  startEncounter,
  startQuick,
  stepVerb,
  takeCall,
  winPractice,
} from './progress.ts';
import type { Pursuit } from './pursuit.ts';
import { startPursuit, stepPursuit } from './pursuit.ts';
import type { OpenGates } from './route.ts';
import { nextWaypoint, roadDistance } from './route.ts';
import type { Checkpoint } from './save.ts';
import type { VehicleSpec, VehicleState, WalkerState } from './vehicle.ts';
import { EXPRESS, PATROL, VAN, WALKER, stepVehicle, stepWalker, walkerFits } from './vehicle.ts';

export type Mode = 'world' | 'prompt' | 'encounter' | 'shop' | 'contest' | 'echo' | 'paused';
export type Locomotion = 'foot' | 'van' | 'express';
export type CommitOutcome = 'ok' | 'conflict' | 'failed';
export type Commit = (progress: Progress, label: string) => Promise<CommitOutcome>;

export interface Choice {
  id: string;
  label: string;
}

export interface Prompt {
  kind:
    | 'line'
    | 'confirm'
    | 'result'
    | 'caught'
    | 'save_failed'
    | 'next_call'
    | 'board'
    | 'beat_done'
    | 'quick_result'
    | 'puzzle'
    | 'cutscene'
    | 'close_choice'
    | 'daily_result'
    | 'finale'
    | 'chapter_end';
  title?: string;
  text?: string;
  line?: Line;
  choices: Choice[];
  recipient?: PersonId;
}

export type WorldEvent =
  | GameEvent
  | { type: 'enter'; vehicle: 'van' | 'express' }
  | { type: 'exit' }
  | { type: 'bump'; strength: number; at: Vec }
  | { type: 'heat' }
  | { type: 'escaped' }
  | { type: 'caught' }
  | { type: 'parked' }
  | { type: 'save_failed'; label: string }
  | { type: 'checkpoint' }
  | AmbientEvent
  | { type: 'horn'; at: Vec }
  | { type: 'wrong_call' }
  | { type: 'chips' }
  | { type: 'chat'; id: string }
  | { type: 'shop'; shop: 'tailor' | 'paint' }
  | { type: 'boost' }
  /** Someone asked for the Daily Round; the page knows today's date. */
  | { type: 'daily_wanted' }
  | { type: 'tail_lost' }
  | { type: 'glass'; left: number; at: Vec }
  | { type: 'lamp'; id: FloodLampId; left: number }
  | { type: 'flooded' }
  | { type: 'daily_count'; left: number }
  | { type: 'daily_go'; date: string }
  | { type: 'drop'; id: string; at: Vec; from: Vec; left: number }
  | { type: 'contest_turn'; events: ContestEvent[] }
  | { type: 'contest_over'; result: 'won' | 'lost'; turns: number }
  | { type: 'echo_result'; right: boolean; round: number };

export interface EchoGame {
  round: number;
  /** The rings to give back this round: 0 low, 1 middle, 2 high. */
  rings: number[];
  given: number[];
  /** 'listen' while it rings, 'reply' while it waits for you. */
  state: 'listen' | 'reply' | 'done';
  text: string;
  misses: number;
  /** Goes up each time the rings should be played again. */
  play: number;
}

export interface ContestRun {
  state: ContestState;
  practice: boolean;
  text: string;
  events: ContestEvent[];
  /** Goes up every turn, so the picture knows to move. */
  beat: number;
}

export interface DailyRun {
  date: string;
  doors: Door[];
  done: string[];
  time: number;
  knocks: number;
  /** Seconds of countdown left. */
  count: number;
  par: Par;
  finished: boolean;
  /** The day's best once this round is in, for the card and the challenge text. Set at the last door, saved or not. */
  best: DailyBest | null;
}

export interface Session {
  map: StreetMap;
  mode: Mode;
  resumeMode: Exclude<Mode, 'paused'>;
  /** Seconds of active simulation. Pauses, prompts and the encounter do not count. */
  simTime: number;
  preset: SteeringPreset;
  locomotion: Locomotion;
  player: WalkerState;
  van: VehicleState;
  express: VehicleState & { borrowed: boolean };
  progress: Progress;
  pursuit: Pursuit | null;
  prompts: Prompt[];
  /** A prompt held back briefly so the street change can be seen first. */
  pending: { prompt: Prompt; at: number } | null;
  /** Captioned radio or street text that does not stop play. */
  caption: { speaker?: string; text: string; until: number } | null;
  encounter: { text: string; done: boolean } | null;
  saveFailed: { label: string; retry: () => Promise<boolean> } | null;
  parked: boolean;
  outbox: WorldEvent[];
  commit: Commit;
  busy: Set<string>;
  queue: Promise<unknown>;
  /** Simulation time of the handover, for the five-minute gate. */
  handoverAt: number | null;
  /** Last post clock (simulation seconds since the mail was collected) and whether heat touched it. */
  quickElapsed: number;
  quickPursuit: boolean;
  /** Symbols picked so far at the yard cabinet. */
  puzzle: SymbolId[] | null;
  /** Step "near" captions already shown this session. */
  nearShown: Set<string>;
  seq: number;
  /** People and pigeons around the courier. */
  ambient: Ambient;
  /** Free-play counts waiting to be saved together. */
  pendingStats: Partial<Stats>;
  pendingMet: string[];
  statsFlushAt: number;
  /** Wrong-number calls on the depot payphone during free roam. */
  call: { nextAt: number; until: number };
  hornReadyAt: number;
  /** Which shop is open, if any. */
  shop: 'tailor' | 'paint' | null;
  /** Set when you leave Body & Paint, so the button says "Get out" until the van leaves the bay. */
  bayUsed: boolean;
  contest: ContestRun | null;
  echo: EchoGame | null;
  tail: Tail | null;
  tide: Tide | null;
  daily: DailyRun | null;
  boost: Boost;
  unstick: Unstick;
  /** Which of several doors the job arrow is for, so it doesn't dither between two. */
  arrowDoor: string;
  /** Knocks a breakable load has left, and when it can next be knocked. */
  glass: number;
  glassReadyAt: number;
  /** How strongly the hidden place you're hunting rings from here, 0..1. */
  signal: number;
}

export interface Action {
  kind:
    | 'answer'
    | 'enter_van'
    | 'enter_express'
    | 'exit'
    | 'inspect'
    | 'lift'
    | 'give'
    | 'talk'
    | 'step'
    | 'quick'
    | 'talk_ped'
    | 'wrong_call'
    | 'chips'
    | 'tailor'
    | 'paint'
    | 'ada'
    | null;
  verb: string;
  enabled: boolean;
  reason?: string;
  person?: PersonId;
}

const ENTER_REACH = 14;
/** Seconds between a handover and its result card. */
export const RESULT_DELAY = 2;

// ------------------------------------------------------------------ setup

export function createSession(
  map: StreetMap,
  preset: SteeringPreset,
  progress: Progress,
  commit: Commit,
  checkpoint: Checkpoint | null = null,
): Session {
  const s: Session = {
    map,
    mode: 'world',
    resumeMode: 'world',
    simTime: 0,
    preset,
    locomotion: 'foot',
    player: { x: map.playerStart.x, y: map.playerStart.y, facing: -Math.PI / 2 },
    van: { ...map.vanStart, speed: 0, steer: 0, contact: false },
    express: { ...map.expressStart, speed: 0, steer: 0, contact: false, borrowed: false },
    progress,
    pursuit: null,
    prompts: [],
    pending: null,
    caption: null,
    encounter: null,
    saveFailed: null,
    parked: false,
    outbox: [],
    commit,
    busy: new Set(),
    queue: Promise.resolve(),
    handoverAt: null,
    quickElapsed: 0,
    quickPursuit: false,
    puzzle: null,
    nearShown: new Set(),
    seq: 0,
    ambient: createAmbient(),
    pendingStats: {},
    pendingMet: [],
    statsFlushAt: 0,
    call: { nextAt: 75, until: 0 },
    hornReadyAt: 0,
    shop: null,
    bayUsed: false,
    contest: null,
    echo: null,
    tail: null,
    tide: null,
    daily: null,
    boost: { charge: 1, on: false },
    unstick: { held: 0, back: 0 },
    arrowDoor: '',
    glass: 3,
    glassReadyAt: 0,
    signal: 0,
  };
  if (checkpoint) restoreCheckpoint(s, checkpoint);
  // A first night: say who the little light circling the courier is.
  if (!checkpoint && progress.story.stage === 'offered') {
    s.caption = { text: 'Wickwing, your lantern moth, circles your shoulder. Its glow brightens near anything that rings.', until: 9 };
  }
  return s;
}

export function checkpoint(s: Session): Checkpoint {
  const pose = (v: VehicleState) => ({ x: v.x, y: v.y, heading: v.heading });
  return {
    locomotion: s.locomotion,
    player: { x: s.player.x, y: s.player.y, facing: s.player.facing },
    van: pose(s.van),
    express: { ...pose(s.express), borrowed: s.express.borrowed },
    pursuit: s.pursuit !== null,
    quickElapsed: Number(s.quickElapsed.toFixed(2)),
    quickPursuit: s.quickPursuit,
  };
}

/** Restore positions if they are still valid; otherwise fall back to the depot. */
export function restoreCheckpoint(s: Session, cp: Checkpoint): void {
  const map = s.map;
  const okVehicle = (p: { x: number; y: number }) => !isBlocked(map, p, true) && surfaceAt(map, p.x, p.y) !== Surface.Void;
  if (okVehicle(cp.van)) Object.assign(s.van, cp.van, { speed: 0, steer: 0 });
  if (okVehicle(cp.express)) Object.assign(s.express, cp.express, { speed: 0, steer: 0 });
  s.express.borrowed = cp.express.borrowed;
  s.quickElapsed = cp.quickElapsed ?? 0;
  s.quickPursuit = cp.quickPursuit ?? false;
  if (cp.pursuit) {
    // Authored chase restart: in the express car at the lay-by, patrol on its way.
    Object.assign(s.express, map.expressStart, { speed: 0, steer: 0, borrowed: true });
    s.locomotion = 'express';
    s.pursuit = startPursuit(map);
    return;
  }
  s.locomotion = cp.locomotion;
  if (cp.locomotion === 'foot') {
    const p = { x: cp.player.x, y: cp.player.y };
    if (walkerFits(p, (q) => blockedForWalker(s, q))) Object.assign(s.player, cp.player);
  }
}

// -------------------------------------------------------------- obstacles

const GATE_FLAGS = ['yard_shutter_open', 'goods_tunnel_open', 'service_stair_open'] as const;
const gateSets = new Map<string, OpenGates>();
/** The opened gates in this save. Sets are shared, because collision asks thousands of times a second. */
export const gates = (p: Progress): OpenGates => {
  const open = GATE_FLAGS.filter((f) => hasFlag(p, f));
  const key = open.join();
  let set = gateSets.get(key);
  if (!set) gateSets.set(key, (set = new Set(open)));
  return set;
};

/** What is open right now. The Daily Round runs with every gate up, so it's the same for everyone. */
export const openGates = (s: Session): OpenGates => (s.daily ? ALL_GATES : gates(s.progress));

function inVehicleBox(p: Vec, v: VehicleState, spec: VehicleSpec): boolean {
  return distanceToBox(p, v.x, v.y, v.heading, spec.halfLength, spec.halfWidth) === 0;
}

function blockedForWalker(s: Session, p: Vec): boolean {
  if (isBlocked(s.map, p, openGates(s))) return true;
  if (inVehicleBox(p, s.van, VAN) || inVehicleBox(p, s.express, EXPRESS)) return true;
  return s.pursuit !== null && inVehicleBox(p, s.pursuit.car, PATROL);
}

function blockedForVehicle(s: Session, p: Vec, self: 'van' | 'express' | 'patrol'): boolean {
  if (isBlocked(s.map, p, openGates(s))) return true;
  if (self !== 'van' && inVehicleBox(p, s.van, VAN)) return true;
  if (self !== 'express' && inVehicleBox(p, s.express, EXPRESS)) return true;
  return self !== 'patrol' && s.pursuit !== null && inVehicleBox(p, s.pursuit.car, PATROL);
}

export function driving(s: Session): { spec: VehicleSpec; state: VehicleState } | null {
  if (s.locomotion === 'van') return { spec: VAN, state: s.van };
  if (s.locomotion === 'express') return { spec: EXPRESS, state: s.express };
  return null;
}

export function bodyPos(s: Session): Vec {
  const d = driving(s);
  return d ? { x: d.state.x, y: d.state.y } : { x: s.player.x, y: s.player.y };
}

// ------------------------------------------------------------ transitions

/**
 * Queue a durable change. It is computed against the latest progress when its
 * turn comes, committed, and only then applied with its events.
 */
export function transition(
  s: Session,
  label: string,
  fn: (p: Progress) => Result,
  after?: (events: GameEvent[]) => void,
): Promise<boolean> {
  if (s.busy.has(label)) return Promise.resolve(false);
  s.busy.add(label);
  const run = async (): Promise<boolean> => {
    try {
      const r = fn(s.progress);
      if (!r.ok) return false;
      const outcome = await s.commit(r.progress, label);
      if (outcome === 'conflict') return false; // The commit adopted a newer save from another tab.
      if (outcome === 'failed') {
        s.saveFailed = { label, retry: () => transition(s, label, fn, after) };
        s.outbox.push({ type: 'save_failed', label });
        return false;
      }
      const before = s.progress;
      s.progress = r.progress;
      s.saveFailed = null;
      s.outbox.push(...r.events);
      // Story moments unlock looks too (a crew friend, the Reedlings, shift one): announce them.
      if (!r.events.some((e) => e.type === 'unlocked')) {
        const items = newlyUnlocked(before, r.progress);
        if (items.length) s.outbox.push({ type: 'unlocked', items });
      }
      after?.(r.events);
      return true;
    } finally {
      s.busy.delete(label);
    }
  };
  const p = s.queue.then(run, run);
  s.queue = p.catch(() => undefined);
  return p;
}

/** Wait for queued transitions (tests and the "Park up" save). */
export const settled = (s: Session): Promise<unknown> => s.queue;

// ---------------------------------------------------------------- actions

function exitPoint(s: Session): Vec | null {
  const d = driving(s);
  if (!d) return null;
  const v = d.state;
  const f = forward(v.heading);
  const r = rightOf(v.heading);
  const side = d.spec.halfWidth + WALKER.radius + 2;
  const end = d.spec.halfLength + WALKER.radius + 2;
  const candidates: Vec[] = [];
  for (const reach of [side, side + 8]) {
    candidates.push({ x: v.x + r.x * reach, y: v.y + r.y * reach });
    candidates.push({ x: v.x - r.x * reach, y: v.y - r.y * reach });
  }
  candidates.push({ x: v.x - f.x * end, y: v.y - f.y * end }, { x: v.x + f.x * end, y: v.y + f.y * end });
  const fits = candidates.filter((p) => walkerFits(p, (q) => blockedForWalker(s, q)));
  const safe = fits.find((p) => {
    const surface = surfaceAt(s.map, p.x, p.y);
    return surface === Surface.Pavement || surface === Surface.Yard;
  });
  return safe ?? fits[0] ?? null;
}

export function availableAction(s: Session): Action {
  if (s.mode !== 'world') return { kind: null, verb: '', enabled: false };
  const d = driving(s);
  if (s.daily) return { kind: null, verb: '', enabled: false };
  if (d) {
    const job = currentStep(s);
    if (job?.drive && Math.hypot(d.state.x - job.at.x, d.state.y - job.at.y) < job.reach && !s.pursuit) {
      const slow = Math.abs(d.state.speed) <= d.spec.exitSpeed;
      return { kind: 'step', verb: job.verb, enabled: slow, reason: slow ? undefined : 'Stop here' };
    }
    const bay = SHOPS.paint;
    if (!s.bayUsed && s.locomotion === 'van' && Math.hypot(d.state.x - bay.at.x, d.state.y - bay.at.y) < bay.reach && Math.abs(d.state.speed) <= d.spec.exitSpeed) {
      // No hiding from the patrol in the paint shop.
      if (!s.pursuit) return { kind: 'paint', verb: 'Body & Paint', enabled: true };
    }
    if (Math.abs(d.state.speed) > d.spec.exitSpeed) return { kind: 'exit', verb: 'Get out', enabled: false, reason: 'Stop to get out' };
    if (!exitPoint(s)) return { kind: 'exit', verb: 'Get out', enabled: false, reason: 'No room to get out here' };
    return { kind: 'exit', verb: 'Get out', enabled: true };
  }

  const p = s.player;
  const prog = s.progress;
  const heat = s.pursuit !== null;
  const options: { gap: number; action: Action }[] = [];
  /** In reach when gap <= 0. A bias pushes an action behind others in reach without shrinking its own reach. */
  const add = (gap: number, action: Action, bias = 0) => {
    if (gap <= 0) options.push({ gap: gap + bias, action });
  };

  /** What you came to do beats getting back in a van parked beside it. */
  const JOB = -60;

  const phone = s.map.phone;
  if (prog.story.stage === 'offered') {
    add(Math.hypot(p.x - phone.x, p.y - phone.y) - phone.reach, { kind: 'answer', verb: 'Answer', enabled: true });
  } else if (wrongCallRinging(s)) {
    add(Math.hypot(p.x - phone.x, p.y - phone.y) - phone.reach, { kind: 'wrong_call', verb: 'Answer', enabled: true });
  }
  const shopGap = (at: Vec, reachPx: number) => Math.hypot(p.x - at.x, p.y - at.y) - reachPx;
  const busy = heat ? 'Lose the patrol first' : undefined;
  add(shopGap(SHOPS.tailor.at, SHOPS.tailor.reach), { kind: 'tailor', verb: 'Second Thread · clothes', enabled: !heat, reason: busy });
  add(shopGap(SHOPS.chips.at, SHOPS.chips.reach), { kind: 'chips', verb: 'Buy chips', enabled: !heat, reason: busy });
  const who = talkTarget(s.ambient, p);
  if (who) {
    // People wander past: the van, the phone and the job come first while they're in reach too.
    add(Math.hypot(p.x - who.x, p.y - who.y) - 20, { kind: 'talk_ped', verb: `Talk to ${who.name ?? 'a passer-by'}`, enabled: true }, 30);
  }
  add(distanceToBox(p, s.van.x, s.van.y, s.van.heading, VAN.halfLength, VAN.halfWidth) - ENTER_REACH, {
    kind: 'enter_van',
    verb: 'Get in the van',
    enabled: true,
  });
  add(distanceToBox(p, s.express.x, s.express.y, s.express.heading, EXPRESS.halfLength, EXPRESS.halfWidth) - ENTER_REACH, {
    kind: 'enter_express',
    verb: s.express.borrowed ? 'Get in the car' : 'Take the express car',
    enabled: true,
  });

  const m = s.map.machine;
  if (!prog.roster.includes('clatterjack')) {
    add(Math.hypot(p.x - m.x, p.y - m.y) - m.reach, {
      kind: 'inspect',
      verb: prog.encounter ? 'Back to the crab' : 'Look closer',
      enabled: !heat,
      reason: heat ? 'Lose the patrol first' : undefined,
    });
  }

  if (!hasFlag(prog, 'yard_shutter_open')) {
    const canLift = prog.team.includes('clatterjack');
    add(gapToRect(p, s.map.shutter.rect) - s.map.shutter.reach, {
      kind: 'lift',
      verb: canLift ? 'Lift shutter' : 'Shutter’s jammed',
      enabled: canLift && !heat,
      reason: !canLift ? 'Strong claws could lift it' : heat ? 'Lose the patrol first' : undefined,
    });
  }

  const step = currentStep(s);
  if (step && step.verb) {
    add(Math.hypot(p.x - step.at.x, p.y - step.at.y) - step.reach - 0.5, {
      kind: 'step',
      verb: stepVerb(prog, step),
      enabled: !heat,
      reason: heat ? 'Lose the patrol first' : undefined,
    }, heat ? 0 : JOB);
  }
  const qs = quickStep(prog);
  if (qs) {
    add(Math.hypot(p.x - qs.at.x, p.y - qs.at.y) - 24 - 0.5, { kind: 'quick', verb: qs.verb, enabled: true }, JOB);
  }

  const porter = s.map.porter;
  add(
    Math.hypot(p.x - porter.x, p.y - porter.y) - porter.reach,
    { kind: 'ada', verb: prog.contests.ada ? 'Rematch with Ada' : 'Talk to Ada', enabled: !heat, reason: busy },
    12,
  );

  for (const person of ['mo_vale', 'nell_price'] as const) {
    const at = s.map.people[person];
    const gap = Math.hypot(p.x - at.x, p.y - at.y) - at.reach;
    const short = PEOPLE[person].short;
    const canOffer = person === 'mo_vale' || hasFlag(prog, 'counteroffer_heard');
    if (carryingBattery(prog) && canOffer) {
      const blocked = heat ? 'Lose the patrol first' : s.saveFailed ? 'Progress hasn’t saved' : undefined;
      add(gap, { kind: 'give', verb: `Give battery to ${short}`, enabled: !blocked, reason: blocked, person }, blocked ? 0 : JOB);
    } else {
      add(gap, { kind: 'talk', verb: `Talk to ${short}`, enabled: true, person }, 12);
    }
  }

  options.sort((a, b) => a.gap - b.gap);
  return options[0]?.action ?? { kind: null, verb: '', enabled: false };
}

function prompt(s: Session, pr: Prompt): void {
  s.prompts.push(pr);
  if (s.mode === 'world') s.mode = 'prompt';
  else if (s.mode === 'paused' && s.resumeMode === 'world') s.resumeMode = 'prompt';
}

function closePrompt(s: Session): void {
  s.prompts.shift();
  if (s.prompts.length === 0 && s.mode === 'prompt') s.mode = 'world';
}

function talkLine(s: Session, person: PersonId): Line {
  const prog = s.progress;
  if (prog.story.stage === 'delivered') {
    if (hasFlag(prog, 'riverside_complete')) return person === 'mo_vale' ? LINES.moDry : LINES.nellDry;
    if (prog.recipient !== person && prog.shift.done.includes(person === 'mo_vale' ? 'Q06F' : 'Q06M')) {
      return person === 'mo_vale' ? LINES.moSquare : LINES.nellSquare;
    }
    if (prog.recipient === person) return person === 'mo_vale' ? LINES.moThanked : LINES.nellThanked;
    return person === 'mo_vale' ? LINES.moCold : LINES.nellCold;
  }
  return person === 'mo_vale' ? LINES.moWaiting : LINES.nellWaiting;
}

/** The active story step, if a beat is running and still has steps. */
export function currentStep(s: Session) {
  const a = s.progress.shift.active;
  if (!a) return null;
  return BEATS[a.beat].steps[a.step] ?? null;
}

const fmt = (sec: number | null) =>
  sec === null ? '—' : `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}.${String(Math.floor((sec % 1) * 10))}`;
export const formatTime = fmt;

/** The dispatch board: the story call, the quick jobs, and Park up. One job at a time. */
export function openBoard(s: Session): void {
  const p = s.progress;
  const sh = p.shift;
  const busy = sh.active !== null || p.quick.active !== null;
  const lines: string[] = [];
  const choices: Choice[] = [];
  if (p.story.stage !== 'delivered') {
    lines.push('Story: Q01 One good battery is still running.');
  } else if (sh.active) {
    lines.push(`Story: ${BEATS[sh.active.beat].name} in progress.`);
  } else if (sh.lead) {
    const b = BEATS[sh.lead];
    lines.push(`Story: ${b.name} is waiting · about ${b.minutes} min.`);
    if (!busy) choices.push({ id: 'take', label: `Take the call: ${b.name} · ${b.minutes} min` });
  } else if (hasFlag(p, 'riverside_complete')) {
    lines.push('Story: chapter one is complete. The goods road north opens in chapter two.');
  }
  if (p.story.stage === 'delivered') {
    const q = p.quick;
    if (q.active) {
      lines.push(`Quick job: ${QUICK_JOBS[q.active.job].name} in progress.`);
      choices.push({ id: 'drop', label: `Drop ${QUICK_JOBS[q.active.job].name}` });
    } else if (!sh.active) {
      choices.push({ id: 'quick:last_post', label: `Last post · ${QUICK_JOBS.last_post.minutes} min · best ${fmt(q.bests.quiet)}` });
      choices.push({
        id: 'quick:lost_property',
        label: `Lost property · ${QUICK_JOBS.lost_property.minutes} min · ${q.lostFound.length}/${LOST_SITES.length} found`,
      });
    }
    lines.push(`Last post bests: quiet ${fmt(q.bests.quiet)} · with a chase ${fmt(q.bests.pursuit)}.`);
  }
  if (canStartDaily(s) === null) choices.push({ id: 'daily', label: 'Daily Round · 1 min · same for everyone' });
  if (!hasFlag(p, 'riverside_complete')) lines.push('One job at a time. A story call waits while you do a quick job.');
  choices.push({ id: 'park', label: 'Park up' }, { id: 'close', label: 'Back to the street' });
  prompt(s, { kind: 'board', title: 'Dispatch', text: lines.join(' '), choices });
}

function beatDonePrompt(s: Session, beatId: keyof typeof BEATS): void {
  const beat = BEATS[beatId];
  const lead = s.progress.shift.lead;
  const choices: Choice[] = [{ id: 'park', label: 'Park up' }];
  if (lead) choices.push({ id: 'take', label: `Take the next call · ${BEATS[lead].minutes} min` });
  choices.push({ id: 'board', label: 'Dispatch board' });
  prompt(s, { kind: 'beat_done', title: beat.done.title, text: beat.done.text, choices });
}

async function doStep(s: Session): Promise<void> {
  const step = currentStep(s);
  if (!step) return;
  if (step.kind === 'echo') {
    s.echo = { round: 0, rings: ECHO_ROUNDS[0], given: [], state: 'listen', text: 'It rings, then waits. Ring it back.', misses: 0, play: 1 };
    s.mode = 'echo';
    return;
  }
  if (step.kind === 'contest') {
    beginContest(s, false);
    return;
  }
  if (step.kind === 'puzzle') {
    if (!s.progress.cargo.includes(step.requiresCargo ?? '')) {
      prompt(s, { kind: 'line', text: 'The cabinet is open but the relay socket is empty. Bring the relay from the depot.', choices: [{ id: 'ok', label: 'OK' }] });
      return;
    }
    s.puzzle = [];
    puzzlePrompt(s, 'Two symbols are scratched beside the relay socket: match the two from your journal.');
    return;
  }
  await transition(s, `step:${step.id}`, (p) => completeStep(p), (events) => afterStep(s, events));
}

function afterStep(s: Session, events: GameEvent[]): void {
  for (const e of events) {
    if (e.type === 'step_done') {
      if (e.line) prompt(s, { kind: 'line', line: e.line, choices: [{ id: 'ok', label: 'OK' }] });
      else if (e.caption) s.caption = { text: e.caption, until: s.simTime + 8 };
      if (e.step === 'watch') {
        prompt(s, {
          kind: 'cutscene',
          title: 'Three rings',
          text: 'The warning lamp blinks. Along the mud, a line of pocket-sized creatures answers it, one after another: three rings, then three more. You record it.',
          choices: [{ id: 'log', label: 'Log the sighting' }],
        });
      }
    }
    if (e.type === 'step_done' && e.step === 'throw_switch') {
      // Gaz has brought the van round, wherever you left it.
      Object.assign(s.van, s.map.vanStart, { speed: 0, steer: 0, contact: false });
      s.boost = { charge: 1, on: false };
      s.tide = createTide();
    }
    if (e.type === 'step_done' && e.step === 'load_glass') s.glass = 3;
    if (e.type === 'riverside_complete') {
      s.tide = null;
      finalePrompts(s);
    } else if (e.type === 'beat_done' && e.beat !== 'SHIFT_01_CLOSE' && e.beat !== 'Q10') beatDonePrompt(s, e.beat);
  }
}

function finalePrompts(s: Session): void {
  const ok = [{ id: 'ok', label: 'Go on' }];
  prompt(s, { kind: 'finale', title: FINALE.title, text: FINALE.text, choices: ok });
  prompt(s, { kind: 'line', line: FINALE.mo, choices: ok });
  prompt(s, { kind: 'line', line: FINALE.nell, choices: ok });
  prompt(s, {
    kind: 'chapter_end',
    title: 'Riverside: complete',
    text: FINALE.after,
    choices: [
      { id: 'close', label: 'Back to the street' },
      { id: 'share', label: 'Tell someone' },
      { id: 'park', label: 'Park up' },
    ],
  });
}

// --------------------------------------------------------------- contests

const NAMES: Record<string, string> = Object.fromEntries(Object.entries(CREATURES).map(([id, c]) => [id, c.name]));

function beginContest(s: Session, practice: boolean): void {
  const state = startContest('ada', s.progress.team);
  s.contest = { state, practice, text: RIVALS[rivalId(state)].cues[RIVALS[rivalId(state)].pattern[0]], events: [], beat: 0 };
  s.mode = 'contest';
}

/** One turn. The story win is saved before the win is shown. */
export async function contestMove(s: Session, move: Move): Promise<void> {
  const c = s.contest;
  if (s.mode !== 'contest' || !c || c.state.over || s.busy.has('contest')) return;
  const you = c.state.team[c.state.active].id;
  const rival = rivalId(c.state);
  const { state, events } = playTurn(c.state, move);
  const show = () => {
    c.state = state;
    c.events = events;
    c.text = tellTurn(events, you, rival, NAMES);
    c.beat += 1;
    s.outbox.push({ type: 'contest_turn', events });
    if (state.over) s.outbox.push({ type: 'contest_over', result: state.over, turns: state.turn });
  };
  if (state.over !== 'won') {
    show();
    return;
  }
  await transition(s, 'contest', (p) => (c.practice ? winPractice(p, 'ada') : completeStep(p)), (saved) => {
    show();
    if (!c.practice) wonStory.set(s, saved);
  });
}
/** What the story win unlocked, held until the contest screen closes. */
const wonStory = new WeakMap<Session, GameEvent[]>();

export function contestRetry(s: Session): void {
  if (s.mode === 'contest' && s.contest) beginContest(s, s.contest.practice);
}

export function contestLeave(s: Session): void {
  if (s.mode !== 'contest') return;
  s.contest = null;
  s.mode = 'world';
  const saved = wonStory.get(s);
  wonStory.delete(s);
  if (saved) afterStep(s, saved);
}

// ------------------------------------------------------------------- echo

/** The screen has finished playing the rings: your turn. */
export function echoHeard(s: Session): void {
  if (s.mode === 'echo' && s.echo?.state === 'listen') s.echo.state = 'reply';
}

export async function echoTap(s: Session, pad: number): Promise<void> {
  const e = s.echo;
  if (s.mode !== 'echo' || !e || e.state !== 'reply') return;
  const right = e.rings[e.given.length] === pad;
  e.given.push(pad);
  if (!right) {
    e.misses += 1;
    e.given = [];
    e.state = 'listen';
    e.play += 1;
    e.text = e.misses > 2 ? 'It rings slower this time, bless it.' : 'It tilts its head. Not quite. Listen again.';
    s.outbox.push({ type: 'echo_result', right: false, round: e.round });
    return;
  }
  if (e.given.length < e.rings.length) return;
  s.outbox.push({ type: 'echo_result', right: true, round: e.round });
  if (e.round + 1 < ECHO_ROUNDS.length) {
    e.round += 1;
    e.rings = ECHO_ROUNDS[e.round];
    e.given = [];
    e.state = 'listen';
    e.play += 1;
    e.text = e.round === 1 ? 'It shuffles closer. A longer one.' : 'It’s bouncing on the spot. One more.';
    return;
  }
  e.state = 'done';
  e.text = 'It holds the last note with you, and hops up onto your cuff.';
  const ok = await transition(s, 'echo', (p) => completeStep(p), (events) => echoWon.set(s, events));
  if (!ok) {
    e.state = 'listen';
    e.given = [];
    e.play += 1;
  }
}
const echoWon = new WeakMap<Session, GameEvent[]>();

export function echoAgain(s: Session): void {
  const e = s.echo;
  if (s.mode !== 'echo' || !e || e.state !== 'reply') return;
  e.given = [];
  e.state = 'listen';
  e.play += 1;
}

export function echoLeave(s: Session): void {
  if (s.mode !== 'echo') return;
  s.echo = null;
  s.mode = 'world';
  const saved = echoWon.get(s);
  echoWon.delete(s);
  if (saved) afterStep(s, saved);
}

// ------------------------------------------------------------ Daily Round

/** Why the Daily Round can't start now, or null if it can. */
export function canStartDaily(s: Session): string | null {
  const p = s.progress;
  if (s.daily && !s.daily.finished) return 'Already on a round.';
  if (s.pursuit) return 'Lose the patrol first.';
  if (p.story.stage === 'carrying') return 'Drop the battery off first. About 3 minutes.';
  if (p.shift.active) return `Finish ${BEATS[p.shift.active.beat].name} first.`;
  if (p.quick.active) return 'Finish or drop your quick job first.';
  return null;
}

export function startDaily(s: Session, date: string): boolean {
  if (canStartDaily(s) !== null) return false;
  s.prompts = [];
  s.pending = null;
  s.shop = null;
  s.caption = null;
  s.mode = 'world';
  s.locomotion = 'van';
  Object.assign(s.van, s.map.vanStart, { speed: 0, steer: 0, contact: false });
  // The express car is out on a run of its own: it would be parked across a doorstep.
  Object.assign(s.express, { x: -400, y: -400, speed: 0, steer: 0, contact: false, borrowed: false });
  s.boost = { charge: 1, on: false };
  const doors = roundFor(date);
  s.daily = { date, doors, done: [], time: 0, knocks: 0, count: COUNT_IN + 0.4, par: parFor(s.map, doors), finished: false, best: null };
  return true;
}

/** Leave a round, finished or not. The van goes back to the depot, because the gates close behind it. */
export function endDaily(s: Session): void {
  if (!s.daily) return;
  s.daily = null;
  s.locomotion = 'foot';
  s.caption = null;
  Object.assign(s.van, s.map.vanStart, { speed: 0, steer: 0, contact: false });
  Object.assign(s.player, s.map.playerStart, { facing: -Math.PI / 2 });
  Object.assign(s.express, s.map.expressStart, { speed: 0, steer: 0, contact: false, borrowed: false });
  s.outbox.push({ type: 'checkpoint' });
}

/** Nearest of several places by road. Re-planned a few times a second, not every frame. */
const nearestCache = new WeakMap<Session, { until: number; key: string; at: Vec; name: string }>();
function nearestByRoad(s: Session, places: readonly { id: string; name: string; at: Vec }[]): { at: Vec; name: string } {
  const key = places.map((p) => p.id).join();
  const hit = nearestCache.get(s);
  if (hit && hit.key === key && s.simTime < hit.until && s.simTime > hit.until - 1) return hit;
  const body = bodyPos(s);
  const open = openGates(s);
  let best = places[0];
  let far = Infinity;
  for (const p of places) {
    // Two doors much the same distance away: stay with the one it was pointing at.
    const d = roadDistance(s.map, body, p.at, open) - (p.id === s.arrowDoor ? 48 : 0);
    if (d < far) {
      far = d;
      best = p;
    }
  }
  s.arrowDoor = best.id;
  const found = { until: s.simTime + 0.35, key, at: best.at, name: best.name };
  nearestCache.set(s, found);
  return found;
}

export const dailyLeft = (r: DailyRun): Door[] => r.doors.filter((d) => !r.done.includes(d.id));

function stepDaily(s: Session, r: DailyRun, dt: number): void {
  if (r.finished) return;
  if (r.count > 0) {
    const before = Math.ceil(r.count);
    r.count -= dt;
    const now = Math.ceil(r.count);
    if (r.count <= 0) s.outbox.push({ type: 'daily_go', date: r.date });
    else if (now < before) s.outbox.push({ type: 'daily_count', left: now });
    return;
  }
  r.time += dt;
  for (const door of dailyLeft(r)) {
    if (Math.hypot(s.van.x - door.at.x, s.van.y - door.at.y) > DROP_REACH) continue;
    r.done.push(door.id);
    const left = DROPS - r.done.length;
    s.outbox.push({ type: 'drop', id: door.id, at: { ...door.at }, from: { x: s.van.x, y: s.van.y }, left });
    s.caption = { text: left ? `${door.name}. ${left} to go.` : `${door.name}. That’s the lot!`, until: s.simTime + 2.2 };
  }
  if (r.done.length < DROPS) return;
  r.finished = true;
  const time = r.time + r.knocks * KNOCK_PENALTY;
  const medal = medalFor(r.par, time);
  // The card goes up straight away: a phone that's slow to save must not leave the player in a dead van.
  const file = (p: Progress) => finishDaily(p, r.date, { time, knocks: r.knocks, medal });
  const filed = file(s.progress);
  const e = filed.ok ? filed.events.find((x) => x.type === 'daily_done') : undefined;
  if (!e || e.type !== 'daily_done') return;
  r.best = e.best;
  s.outbox.push(e);
  const knocks = e.knocks ? `, including ${e.knocks} knock${e.knocks > 1 ? 's' : ''} at +1 s each` : ', and not a scratch';
  const target = e.medal === 'gold' ? '' : ` ${e.medal === 'silver' ? 'Gold' : 'Silver'} is ${clock(e.medal === 'silver' ? r.par.gold : r.par.silver)}.`;
  s.pending = {
    at: s.simTime + 0.9,
    prompt: {
      kind: 'daily_result',
      title: `${MEDALS[e.medal].glyph} ${MEDALS[e.medal].name} · ${clock(e.time)}`,
      text: `Eight parcels, ${shortDate(e.date)}${knocks}. ${e.improved ? 'Your best today.' : `Your best today is ${clock(e.best.time)}.`}${target}`,
      choices: [
        { id: 'daily_again', label: 'Go again' },
        { id: 'share', label: 'Challenge a friend' },
        { id: 'daily_done', label: 'Done' },
      ],
    },
  };
  void transition(s, 'daily', (p) => {
    const saved = file(p);
    return saved.ok ? { ...saved, events: [] } : saved;
  });
}

/** Boost works in the van on the Daily Round, in the flood, and everywhere once Gaz has tuned it. */
export const boostFitted = (s: Session): boolean =>
  s.locomotion === 'van' && (s.daily !== null || s.tide !== null || hasFlag(s.progress, 'van_tuned'));

/** 0 dry, 1 steady rain, 2 a downpour. */
export function rainLevel(s: Session): number {
  if (s.tide) return 1.2 + s.tide.level * 0.8;
  if (s.daily) return 1;
  return hasFlag(s.progress, 'riverside_complete') ? 0.25 : 1;
}

function puzzlePrompt(s: Session, text: string): void {
  const picked = s.puzzle ?? [];
  const choices: Choice[] = (Object.keys(SYMBOLS) as SymbolId[])
    .filter((id) => !picked.includes(id))
    .map((id) => ({ id: `sym:${id}`, label: `${SYMBOLS[id].glyph} ${SYMBOLS[id].name}` }));
  choices.push({ id: 'cancel', label: 'Close the cabinet' });
  const chosen = picked.length ? ` Chosen: ${picked.map((id) => SYMBOLS[id].name).join(', ')}.` : '';
  prompt(s, { kind: 'puzzle', title: 'Yard cabinet', text: `${text}${chosen}`, choices });
}

function callPrompt(s: Session): void {
  const a = s.progress.shift.active;
  if (!a) return;
  const beat = BEATS[a.beat];
  prompt(s, { kind: 'line', line: beat.caller, text: `${beat.name} · about ${beat.minutes} min`, choices: [{ id: 'ok', label: 'On my way' }] });
}

async function startJob(s: Session, job: QuickId): Promise<void> {
  s.seq += 1;
  await transition(s, 'quick_start', (p) => startQuick(p, job, `${job}-${p.quick.runs + 1}-${s.seq}`), () => {
    s.quickElapsed = 0;
    s.quickPursuit = false;
    const qs = quickStep(s.progress);
    if (qs) s.caption = { text: qs.objective, until: s.simTime + 6 };
  });
}

// --------------------------------------------------------------- free play

export const wrongCallRinging = (s: Session): boolean => s.simTime < s.call.until;

/** The depot payphone rings for the story, or with a wrong number during free roam. */
export const phoneRinging = (s: Session): boolean => s.progress.story.stage === 'offered' || wrongCallRinging(s);

function note(s: Session, delta: Partial<Stats>, met: string[] = []): void {
  for (const [k, v] of Object.entries(delta) as [keyof Stats, number][]) s.pendingStats[k] = (s.pendingStats[k] ?? 0) + v;
  for (const m of met) if (!s.pendingMet.includes(m)) s.pendingMet.push(m);
}

/** Save free-play counts in one small commit. */
function flushStats(s: Session): void {
  if (!Object.keys(s.pendingStats).length && !s.pendingMet.length) return;
  if (s.busy.has('stats')) return;
  void transition(s, 'stats', (p) => {
    const delta = s.pendingStats;
    const met = s.pendingMet;
    s.pendingStats = {};
    s.pendingMet = [];
    return addStats(p, delta, met);
  });
}

/** The van's horn. Pigeons scatter and people grumble. */
export function horn(s: Session): void {
  const d = driving(s);
  if (!d || s.mode !== 'world' || s.simTime < s.hornReadyAt) return;
  s.hornReadyAt = s.simTime + 0.5;
  const at = { x: d.state.x, y: d.state.y };
  s.outbox.push({ type: 'horn', at });
  note(s, { honks: 1 });
  for (const e of honkAmbient(s.ambient, at)) handleAmbient(s, e);
}

function handleAmbient(s: Session, e: AmbientEvent): void {
  s.outbox.push(e);
  if (e.type === 'pigeons') {
    note(s, { pigeons: e.count });
    // Scattering a flock puts a bit back in the tank. Nobody knows why. Gaz has theories.
    s.boost.charge = Math.min(1, s.boost.charge + BOOST.pigeons);
  }
  if (e.type === 'ped_bump') note(s, { pedBumps: 1 });
  if (e.type === 'ped_bump' || e.type === 'ped_brush' || e.type === 'ped_horn') {
    if (!s.caption || !s.caption.speaker || s.caption.speaker === 'Passer-by' || s.caption.until < s.simTime + 2) {
      s.caption = { speaker: e.name ?? 'Passer-by', text: e.line, until: s.simTime + 3 };
    }
  }
}

/** Pick something in the open shop, or a jacket from the pause menu. */
export async function shopChoose(s: Session, part: StylePart, id: string): Promise<void> {
  if (s.mode !== 'shop' && s.mode !== 'paused') return;
  await transition(s, `style:${part}`, (p) => setStyle(p, part, id));
}

/** Choose who rides along, from the menu. */
export async function chooseTeam(s: Session, team: CreatureId[]): Promise<void> {
  if (s.mode !== 'paused') return;
  await transition(s, 'team', (p) => setTeam(p, team));
}

export function shopClose(s: Session): void {
  if (s.mode !== 'shop') return;
  if (s.shop === 'paint') s.bayUsed = true;
  s.shop = null;
  s.mode = 'world';
}

/** Do whatever the action button says. */
export async function interact(s: Session): Promise<void> {
  const a = availableAction(s);
  if (!a.enabled || !a.kind) return;
  switch (a.kind) {
    case 'answer':
      await transition(s, 'accept', acceptQ01, () =>
        prompt(s, { kind: 'line', line: LINES.moAccept, choices: [{ id: 'ok', label: 'Hang up' }] }),
      );
      return;
    case 'enter_van':
    case 'enter_express': {
      const which = a.kind === 'enter_van' ? 'van' : 'express';
      s.locomotion = which;
      const v = which === 'van' ? s.van : s.express;
      v.speed = 0;
      v.steer = 0;
      s.outbox.push({ type: 'enter', vehicle: which });
      if (which === 'express' && !s.express.borrowed) {
        // A new taking raises heat once. The battery comes with you.
        s.express.borrowed = true;
        s.pursuit = startPursuit(s.map, { x: s.express.x, y: s.express.y });
        s.caption = { text: 'Someone saw you take the express car. A patrol is coming.', until: s.simTime + 6 };
        s.outbox.push({ type: 'heat' });
      }
      s.outbox.push({ type: 'checkpoint' });
      return;
    }
    case 'exit': {
      const at = exitPoint(s);
      const d = driving(s);
      if (!at || !d) return;
      d.state.speed = 0;
      d.state.steer = 0;
      s.locomotion = 'foot';
      s.player.x = at.x;
      s.player.y = at.y;
      s.player.facing = Math.atan2(at.y - d.state.y, at.x - d.state.x);
      s.outbox.push({ type: 'exit' }, { type: 'checkpoint' });
      return;
    }
    case 'inspect':
      await transition(s, 'encounter', startEncounter, (events) => {
        const e = events.find((x) => x.type === 'encounter_turn');
        s.encounter = { text: e && e.type === 'encounter_turn' ? e.text : '', done: false };
        s.mode = 'encounter';
      });
      return;
    case 'lift':
      await transition(s, 'lift', liftShutter, () => {
        s.caption = { text: 'Clatterjack hooks the shutter and hauls it up. The yard’s open.', until: s.simTime + 6 };
      });
      return;
    case 'give': {
      const person = a.person!;
      prompt(s, {
        kind: 'confirm',
        title: `Give the battery to ${PEOPLE[person].short}?`,
        text: handoverConsequence(person),
        recipient: person,
        choices: [
          { id: 'give', label: `Give battery to ${PEOPLE[person].short}` },
          { id: 'cancel', label: 'Not yet' },
        ],
      });
      return;
    }
    case 'talk':
      prompt(s, { kind: 'line', line: talkLine(s, a.person!), choices: [{ id: 'ok', label: 'OK' }] });
      return;
    case 'step':
      await doStep(s);
      return;
    case 'talk_ped': {
      const who = talkTarget(s.ambient, s.player);
      if (!who) return;
      const text = talkTo(s.ambient, who);
      note(s, { chats: 1 }, [who.id]);
      s.outbox.push({ type: 'chat', id: who.id });
      prompt(s, { kind: 'line', line: { speaker: who.name ?? 'Passer-by', role: 'Riverside', text }, choices: [{ id: 'ok', label: 'OK' }] });
      return;
    }
    case 'wrong_call': {
      s.call.until = 0;
      note(s, { calls: 1 });
      s.outbox.push({ type: 'wrong_call' });
      const text = WRONG_NUMBERS[Math.floor(s.simTime * 7) % WRONG_NUMBERS.length];
      prompt(s, { kind: 'line', line: { speaker: 'Payphone', role: 'Wrong number', text }, choices: [{ id: 'ok', label: 'Hang up' }] });
      return;
    }
    case 'chips': {
      note(s, { chips: 1 });
      s.outbox.push({ type: 'chips' });
      s.caption = { speaker: 'The Fry Light', text: CHIP_LINES[Math.floor(s.simTime * 3) % CHIP_LINES.length], until: s.simTime + 6 };
      flushStats(s);
      return;
    }
    case 'ada':
      if (s.progress.contests.ada) beginContest(s, true);
      else prompt(s, { kind: 'line', line: ADA_LINES.before, choices: [{ id: 'ok', label: 'OK' }] });
      return;
    case 'tailor':
    case 'paint':
      s.shop = a.kind;
      s.mode = 'shop';
      s.outbox.push({ type: 'shop', shop: a.kind });
      return;
    case 'quick': {
      const job = s.progress.quick.active?.job;
      await transition(
        s,
        'quick_step',
        (p) => advanceQuick(p, s.quickElapsed, s.quickPursuit),
        (events) => {
          for (const e of events) {
            if (e.type === 'quick_step') {
              s.caption = { text: e.caption, until: s.simTime + 6 };
              s.quickElapsed = 0;
              s.quickPursuit = s.pursuit !== null;
            }
            if (e.type === 'quick_done') {
              const text =
                e.job === 'last_post'
                  ? `${fmt(e.time)} ${e.category === 'pursuit' ? 'with a chase' : 'quiet run'}. ${e.improved ? 'New best!' : `Best ${fmt(e.best)}.`}`
                  : e.newSite
                    ? `Handed in. ${s.progress.quick.lostFound.length} of ${LOST_SITES.length} lost things found.`
                    : 'Handed in. You’d already found that one before.';
              prompt(s, {
                kind: 'quick_result',
                title: QUICK_JOBS[e.job].name,
                text,
                choices: [
                  { id: 'park', label: 'Park up' },
                  { id: 'board', label: 'Dispatch board' },
                ],
              });
            }
          }
        },
      );
      void job;
      return;
    }
  }
}

/** Answer the prompt on screen. */
export async function choose(s: Session, choiceId: string): Promise<void> {
  const pr = s.prompts[0];
  if (!pr || s.mode !== 'prompt') return;
  if (pr.kind === 'confirm' && choiceId === 'give' && pr.recipient) {
    const recipient = pr.recipient;
    closePrompt(s);
    const ok = await transition(
      s,
      'deliver',
      (p) => deliverBattery(p, recipient),
      () => {
        s.handoverAt = s.simTime;
        const next = s.progress.story.nextJob!;
        // Let the ferry start or the stalls light before the card covers the street.
        s.caption = { text: `Battery handed to ${PEOPLE[recipient].short}.`, until: s.simTime + 2 };
        s.pending = { at: s.simTime + RESULT_DELAY, prompt: {
          kind: 'result',
          title: recipient === 'mo_vale' ? 'The ferry’s running' : 'The market’s lit',
          text: RESULT_TEXT[recipient],
          line: recipient === 'mo_vale' ? LINES.moNext : LINES.nellNext,
          choices: [
            { id: 'park', label: 'Park up' },
            { id: 'next', label: `Take the next call · ${BEATS[next].minutes} min` },
            { id: 'board', label: 'Dispatch board' },
          ],
        } };
      },
    );
    if (!ok && s.saveFailed) {
      prompt(s, {
        kind: 'save_failed',
        title: 'Progress hasn’t saved',
        text: 'The battery is still with you. Nothing has changed hands.',
        choices: [
          { id: 'retry', label: 'Try again' },
          { id: 'cancel', label: 'Not now' },
        ],
      });
    }
    return;
  }
  if (pr.kind === 'save_failed' && choiceId === 'retry') {
    closePrompt(s);
    const retry = s.saveFailed?.retry;
    if (retry) await retry();
    return;
  }
  if (choiceId === 'share') return; // The page shares it; the card stays up.
  if (choiceId === 'daily' || choiceId === 'daily_again') {
    s.outbox.push({ type: 'daily_wanted' });
    return;
  }
  if (choiceId === 'daily_done') {
    closePrompt(s);
    endDaily(s);
    return;
  }
  if (choiceId === 'park') {
    closePrompt(s);
    s.prompts = [];
    if (s.mode === 'prompt') s.mode = 'world';
    s.parked = true;
    s.outbox.push({ type: 'parked' }, { type: 'checkpoint' });
    return;
  }
  if (choiceId === 'take' || (pr.kind === 'result' && choiceId === 'next')) {
    closePrompt(s);
    await transition(s, 'take_call', takeCall, () => callPrompt(s));
    return;
  }
  if (choiceId === 'board') {
    closePrompt(s);
    openBoard(s);
    return;
  }
  if (choiceId.startsWith('quick:')) {
    closePrompt(s);
    await startJob(s, choiceId.slice(6) as QuickId);
    return;
  }
  if (choiceId === 'drop') {
    closePrompt(s);
    await transition(s, 'quick_drop', dropQuick, () => {
      s.caption = { text: 'Quick job dropped. Nothing gained, nothing lost.', until: s.simTime + 5 };
    });
    return;
  }
  if (pr.kind === 'puzzle') {
    closePrompt(s);
    if (choiceId === 'cancel') {
      s.puzzle = null;
      return;
    }
    const picked = [...(s.puzzle ?? []), choiceId.slice(4) as SymbolId];
    s.puzzle = picked;
    if (picked.length < 2) {
      puzzlePrompt(s, 'One more.');
      return;
    }
    const step = currentStep(s);
    const ok = await transition(s, 'step:cabinet', (p) => completeStep(p, picked), (events) => {
      s.puzzle = null;
      afterStep(s, events);
    });
    if (!ok && !s.saveFailed) {
      s.puzzle = [];
      puzzlePrompt(s, 'The relay buzzes and spits. Not those two. Check your journal and try again.');
    }
    void step;
    return;
  }
  if (pr.kind === 'cutscene') {
    closePrompt(s);
    prompt(s, {
      kind: 'close_choice',
      title: 'Who hears it first?',
      text: 'Both crews will want the recording. Radio one of them first.',
      choices: [
        { id: 'first:mo_vale', label: 'Radio Mo first' },
        { id: 'first:nell_price', label: 'Radio Nell first' },
      ],
    });
    return;
  }
  if (pr.kind === 'close_choice') {
    closePrompt(s);
    const first = choiceId.slice(6) as PersonId;
    await transition(s, 'close', (p) => chooseCloseCrew(p, first), () => {
      prompt(s, { kind: 'line', line: CLOSE_REPLY[first], choices: [{ id: 'ok', label: 'OK' }] });
      prompt(s, {
        kind: 'beat_done',
        title: 'Shift one complete',
        text: 'The sighting is logged and the line is ringing again. Nell’s on the radio, and she sounds rattled.',
        choices: [
          { id: 'park', label: 'Park up' },
          { id: 'take', label: `Take the next call · ${BEATS.Q05.minutes} min` },
          { id: 'board', label: 'Dispatch board' },
        ],
      });
    });
    return;
  }
  closePrompt(s);
}

/** Encounter buttons: Dim, Offer washer, Leave, or Continue after recruiting. */
export async function encounterChoose(s: Session, action: EncounterAction | 'leave' | 'continue'): Promise<void> {
  if (s.mode !== 'encounter' || !s.encounter) return;
  if (action === 'leave' || action === 'continue') {
    const recruited = s.encounter.done;
    s.encounter = null;
    s.mode = 'world';
    if (recruited) {
      s.caption = { text: 'Clatterjack rides in your pocket. Its claws could lift that yard shutter.', until: s.simTime + 7 };
    }
    return;
  }
  await transition(s, 'encounter_act', (p) => encounterAct(p, action), (events) => {
    for (const e of events) {
      if (e.type === 'encounter_turn' && s.encounter) s.encounter.text = e.text;
      if (e.type === 'recruited' && s.encounter) {
        s.encounter.text = TICKET_CRAB.reactions.recruit;
        s.encounter.done = true;
      }
    }
  });
}

// ------------------------------------------------------------------- time

export function pause(s: Session): void {
  if (s.mode === 'paused') return;
  s.resumeMode = s.mode;
  s.mode = 'paused';
}

export function resume(s: Session): void {
  if (s.mode !== 'paused') return;
  s.mode = s.resumeMode;
}

function capture(s: Session): void {
  // Back to the depot on foot; the van is recovered, the car goes back to its lay-by.
  s.pursuit = null;
  s.locomotion = 'foot';
  Object.assign(s.player, s.map.playerStart, { facing: -Math.PI / 2 });
  Object.assign(s.van, s.map.vanStart, { speed: 0, steer: 0, contact: false });
  Object.assign(s.express, s.map.expressStart, { speed: 0, steer: 0, contact: false, borrowed: false });
  s.outbox.push({ type: 'caught' }, { type: 'checkpoint' });
  const carrying = carryingBattery(s.progress);
  prompt(s, {
    kind: 'caught',
    title: 'Caught',
    text: carrying
      ? 'The patrol walks you back to the depot. The battery’s still in your bag, and the van’s waiting outside.'
      : 'The patrol walks you back to the depot. The van’s outside, ready to go.',
    choices: [{ id: 'ok', label: 'Back to work' }],
  });
}

function knockGlass(s: Session, at: Vec): void {
  s.glassReadyAt = s.simTime + 0.8;
  s.glass -= 1;
  s.outbox.push({ type: 'glass', left: s.glass, at });
  if (s.glass > 0) {
    s.caption = { text: s.glass === 2 ? 'Something tinkles in the back. Two knocks left.' : 'That was a proper crunch. One more and it’s gone.', until: s.simTime + 4 };
    return;
  }
  void transition(s, 'glass', breakCargo, () => {
    s.glass = 3;
    s.caption = { text: 'That’s all shards now. There’s another at the depot. Nobody need know.', until: s.simTime + 6 };
  });
}

/** Whatever the current step needs doing every moment: rolling coins, hidden rings, a rising river. */
function runMission(s: Session, step: ReturnType<typeof currentStep>, body: Vec, dt: number): void {
  s.signal = step?.kind === 'listen' ? signalAt(body, step.at) : 0;
  if (step?.kind !== 'tail') s.tail = null;
  else if (!s.busy.has('tail')) {
    s.tail ??= createTail(step.path!);
    const r = stepTail(s.tail, body, dt);
    if (r === 'lost') {
      s.tail = createTail(step.path!);
      s.outbox.push({ type: 'tail_lost' });
      s.caption = { speaker: 'Nell Price', text: 'Lost it? Never mind. I’ve painted another. Back to my stall.', until: s.simTime + 6 };
    } else if (r === 'arrived') {
      void transition(s, 'tail', (p) => completeStep(p), (events) => {
        s.tail = null;
        afterStep(s, events);
      });
    }
  }
  if (step?.kind !== 'tide') s.tide = null;
  else if (!s.busy.has('tide')) {
    s.tide ??= createTide();
    const d = driving(s);
    const { lamp, flooded } = stepTide(s.tide, body, d ? d.state.speed : 0, dt);
    if (lamp) {
      const left = FLOOD_LAMPS.length - s.tide.lit.length;
      const name = FLOOD_LAMPS.find((l) => l.id === lamp)!.name;
      s.outbox.push({ type: 'lamp', id: lamp, left });
      s.caption = { text: left ? `You’ve lit ${name}. ${left} to go.` : `You’ve lit ${name}. That’s all four!`, until: s.simTime + 3 };
      if (!left) {
        void transition(s, 'tide', (p) => completeStep(p), (events) => afterStep(s, events));
        return;
      }
    }
    if (flooded) {
      // Nobody is hurt, and lit lamps stay lit.
      const lit = s.tide.lit;
      s.tide = createTide(lit, TIDE.retryLevel);
      s.pursuit = null;
      s.locomotion = 'van';
      Object.assign(s.van, s.map.vanStart, { speed: 0, steer: 0, contact: false });
      s.boost = { charge: 1, on: false };
      s.outbox.push({ type: 'flooded' });
      prompt(s, {
        kind: 'caught',
        title: 'Too much river',
        text: `The water’s over the quay. Mo fishes you out and tows you back to the depot. ${lit.length ? `${lit.length === 1 ? 'The lamp' : `The ${lit.length} lamps`} you lit ${lit.length === 1 ? 'is' : 'are'} still burning, and it bought some time.` : 'Go again, and use the boost.'}`,
        choices: [{ id: 'ok', label: 'Back out there' }],
      });
    }
  }
}

/** Advance the world by one fixed step. */
export function stepSession(s: Session, raw: RawInput, dt: number): void {
  if (s.mode !== 'world') return;
  s.simTime += dt;
  if (s.daily) {
    stepDaily(s, s.daily, dt);
    if (s.daily.count > 0 || s.daily.finished) raw = s.daily.finished ? { ...NO_INPUT, brake: s.van.speed > 4 } : NO_INPUT;
  }
  if (s.caption && s.simTime > s.caption.until) s.caption = null;
  if (s.pending && s.simTime >= s.pending.at) {
    const pr = s.pending.prompt;
    s.pending = null;
    prompt(s, pr);
    return;
  }

  const d = driving(s);
  if (d) {
    const which = s.locomotion as 'van' | 'express';
    let controls = vehicleControls(raw, s.preset, d.state.heading, d.state.speed);
    // Pulling back in steering A is a direction, so it gets help. The Brake/Reverse button never does.
    const pressing = !raw.brake && (controls.throttle > 0 || (controls.brake && s.preset === 'pad'));
    const nose = pressing ? askedTurn(raw, s.preset, d.state.heading) : null;
    const out = stepUnstick(s.unstick, nose === null ? null : { nose, backing: controls.brake }, d.state.speed, d.state.contact, dt);
    if (out) controls = { throttle: out.forwards ? 0.7 : 0, steer: out.steer, brake: !out.forwards };
    const speedBefore = d.state.speed;
    const boosting = s.boost.on;
    stepBoost(s.boost, raw.boost === true, boostFitted(s) && d.state.speed > 8, dt);
    if (s.boost.on && !boosting) s.outbox.push({ type: 'boost' });
    const wading = s.tide !== null && d.state.y < waterEdge(s.tide.level);
    let spec = s.boost.on ? { ...d.spec, maxForward: BOOST.top, accel: BOOST.accel } : d.spec;
    if (wading) spec = { ...spec, maxForward: Math.min(spec.maxForward, 74) };
    if (s.boost.on) controls.throttle = Math.max(controls.throttle, 1);
    const result = stepVehicle(spec, d.state, controls, dt, {
      blocked: (p) => blockedForVehicle(s, p, which),
      onPavement: (p) => surfaceAt(s.map, p.x, p.y) === Surface.Pavement,
      nearPoi: false,
    });
    if (result.bump > 0) {
      const f = forward(d.state.heading);
      const end = speedBefore >= 0 ? 1 : -1;
      const at = { x: d.state.x + f.x * d.spec.halfLength * end, y: d.state.y + f.y * d.spec.halfLength * end };
      s.outbox.push({ type: 'bump', strength: result.bump, at });
      if (s.daily && s.daily.count <= 0 && !s.daily.finished && result.bump > 30) s.daily.knocks += 1;
      const load = currentStep(s);
      if (load?.kind === 'fragile' && result.bump > 26 && s.simTime >= s.glassReadyAt) knockGlass(s, at);
    }
  } else {
    stepWalker(s.player, walkVector(raw), dt, (p) => blockedForWalker(s, p));
  }

  const body = bodyPos(s);
  const prog = s.progress;
  // Last post clock: simulation time only, from collecting the mail to posting it.
  const q = prog.quick.active;
  if (q && q.job === 'last_post' && q.step === 1) {
    s.quickElapsed += dt;
    if (s.pursuit) s.quickPursuit = true;
  }
  const step = currentStep(s);
  runMission(s, step, body, dt);
  if (step?.near && !s.nearShown.has(step.id) && Math.hypot(body.x - step.at.x, body.y - step.at.y) < 120) {
    s.nearShown.add(step.id);
    s.caption = { text: step.near, until: s.simTime + 6 };
  }
  if (carryingBattery(prog) && !hasFlag(prog, 'counteroffer_heard') && !pointInRect(body, s.map.depotArea)) {
    void transition(s, 'counteroffer', hearCounteroffer, () => {
      s.caption = { speaker: LINES.nellCounter.speaker, text: LINES.nellCounter.text, until: s.simTime + 9 };
    });
  }
  const m = s.map.machine;
  if (
    !s.daily &&
    !hasFlag(prog, 'machine_noticed') &&
    !prog.roster.includes('clatterjack') &&
    Math.hypot(body.x - m.x, body.y - m.y) < m.noticeRadius
  ) {
    void transition(s, 'notice', noticeMachine, () => {
      if (!s.caption || !s.caption.speaker) s.caption = { text: NOTICE_MACHINE, until: s.simTime + 7 };
    });
  }

  // The town: people step aside, pigeons scatter.
  const dv0 = driving(s);
  const ambientEvents = stepAmbient(
    s.ambient,
    s.map,
    {
      pos: body,
      vehicle: dv0
        ? { heading: dv0.state.heading, speed: dv0.state.speed, halfLength: dv0.spec.halfLength, halfWidth: dv0.spec.halfWidth }
        : null,
    },
    dt,
  );
  for (const e of ambientEvents) handleAmbient(s, e);
  if (s.bayUsed && Math.hypot(body.x - SHOPS.paint.at.x, body.y - SHOPS.paint.at.y) > SHOPS.paint.reach + 12) s.bayUsed = false;
  // Wrong numbers on the depot payphone, now and then, once the story call is answered.
  if (prog.story.stage !== 'offered' && !wrongCallRinging(s) && s.simTime >= s.call.nextAt) {
    s.call.until = s.simTime + 25;
    s.call.nextAt = s.simTime + 110 + ((s.simTime * 13) % 70);
  }
  if (s.simTime >= s.statsFlushAt) {
    s.statsFlushAt = s.simTime + 2;
    flushStats(s);
  }

  if (s.pursuit) {
    const dv = driving(s);
    const outcome = stepPursuit(
      s.map,
      s.pursuit,
      { pos: body, speed: dv ? dv.state.speed : 0, box: dv, walkerRadius: WALKER.radius },
      dt,
      (p) => blockedForVehicle(s, p, 'patrol'),
      openGates(s),
    );
    if (outcome === 'escaped') {
      s.pursuit = null;
      s.caption = { text: 'Lost the patrol. Heat’s clear.', until: s.simTime + 5 };
      s.outbox.push({ type: 'escaped' }, { type: 'checkpoint' });
    } else if (outcome === 'caught') {
      capture(s);
    }
  }
}

// -------------------------------------------------------------- objective

export interface Objective {
  text: string;
  target: Vec | null;
}

/** People the battery could go to right now, for street markers. */
export function destinations(s: Session): PersonId[] {
  if (!carryingBattery(s.progress)) return [];
  return hasFlag(s.progress, 'counteroffer_heard') ? ['mo_vale', 'nell_price'] : ['mo_vale'];
}

export function objective(s: Session): Objective {
  const map = s.map;
  const body = bodyPos(s);
  const open = openGates(s);
  const towards = (to: Vec) => nextWaypoint(map, body, to, open);
  if (s.pursuit) return { text: 'Lose the patrol', target: null };
  if (s.daily) {
    const left = dailyLeft(s.daily);
    if (s.daily.count > 0) return { text: `Daily Round · ${Math.max(1, Math.ceil(s.daily.count - 0.4))}…`, target: null };
    if (!left.length) return { text: `Daily Round · ${clock(s.daily.time)}`, target: null };
    const near = nearestByRoad(s, left);
    return { text: `${DROPS - left.length}/${DROPS} · ${clock(s.daily.time)} · ${near.name}`, target: towards(near.at) };
  }
  const stage = s.progress.story.stage;
  if (stage === 'offered') {
    const phone = { x: map.phone.x, y: map.phone.y };
    return { text: 'The payphone outside the depot is ringing', target: towards(phone) };
  }
  if (stage === 'carrying') {
    const options = destinations(s);
    const nearest = options
      .map((p) => ({ p, d: roadDistance(map, body, map.people[p], open) }))
      .sort((a, b) => a.d - b.d)[0].p;
    const text = options.length > 1 ? 'Battery: Mo at the quay, or Nell at the market' : 'Take the battery to Mo at the ferry quay';
    return { text, target: towards(map.people[nearest]) };
  }
  const qs = quickStep(s.progress);
  if (qs) return { text: qs.objective, target: towards(qs.at) };
  const step = currentStep(s);
  if (step?.kind === 'listen') return { text: `${step.objective} · ${signalBars(s.signal)}`, target: null };
  if (step?.kind === 'tail') return { text: step.objective, target: s.tail ? { x: s.tail.x, y: s.tail.y } : null };
  if (step?.kind === 'tide' && s.tide) {
    const dark = FLOOD_LAMPS.filter((l) => !s.tide!.lit.includes(l.id));
    if (!dark.length) return { text: 'All four lamps are burning', target: null };
    const near = nearestByRoad(s, dark);
    const water = Math.round(s.tide.level * 100);
    return { text: `Lamps ${s.tide.lit.length}/${FLOOD_LAMPS.length} · water ${water}% · ${near.name}`, target: towards(near.at) };
  }
  if (step) return { text: step.objective, target: towards(step.at) };
  const sh = s.progress.shift;
  if (sh.lead) {
    const b = BEATS[sh.lead];
    return { text: `Next call: ${b.name} · about ${b.minutes} min · Pause → Dispatch`, target: null };
  }
  return { text: hasFlag(s.progress, 'riverside_complete') ? 'Free roam · Daily Round and rematches on the board' : 'Free roam', target: null };
}

/** Where the current story or quick-job step happens, for a street pin. */
export function stepPin(s: Session): Vec | null {
  if (s.daily) return null;
  const quick = quickStep(s.progress);
  if (quick) return quick.at;
  const step = currentStep(s);
  // Some things you have to find, or follow.
  return !step || step.kind === 'listen' || step.kind === 'tail' || step.kind === 'tide' ? null : step.at;
}

/** Everywhere worth a marker at once: doors on the Daily Round, dark lamps in the flood. */
export function manyPins(s: Session): Vec[] {
  if (s.daily) return s.daily.count > 0 || !s.daily.finished ? dailyLeft(s.daily).map((d) => d.at) : [];
  if (s.tide) return FLOOD_LAMPS.filter((l) => !s.tide!.lit.includes(l.id)).map((l) => l.at);
  return [];
}

export function teamNames(p: Progress): string[] {
  return p.team.map((c: CreatureId) => `${CREATURES[c].name}, ${CREATURES[c].kind}`);
}

/** Plain snapshot for the debug hook and tests. */
export function snapshot(s: Session) {
  const v = driving(s);
  return {
    mode: s.mode,
    simTime: Number(s.simTime.toFixed(3)),
    preset: s.preset,
    locomotion: s.locomotion,
    player: { x: s.player.x, y: s.player.y },
    van: { x: s.van.x, y: s.van.y, heading: s.van.heading, speed: s.van.speed },
    express: { x: s.express.x, y: s.express.y, heading: s.express.heading, speed: s.express.speed, borrowed: s.express.borrowed },
    vehicle: v ? { x: v.state.x, y: v.state.y, heading: v.state.heading, speed: v.state.speed } : null,
    pursuit: s.pursuit
      ? {
          x: s.pursuit.car.x,
          y: s.pursuit.car.y,
          inSight: s.pursuit.inSight,
          outOfSight: Number(s.pursuit.outOfSight.toFixed(2)),
          boxed: Number(s.pursuit.boxed.toFixed(2)),
        }
      : null,
    progress: structuredClone(s.progress),
    action: availableAction(s),
    objective: objective(s).text,
    /** Where the job arrow points, for scripted drivers that follow it like a player. */
    arrow: objective(s).target,
    /** Where the current story or quick-job step happens (the street pin). */
    pin: stepPin(s),
    /** The arrow's next waypoint towards each recipient, for choosing one deliberately. */
    routes: Object.fromEntries([
      ...(['mo_vale', 'nell_price'] as const).map((who) => [who, nextWaypoint(s.map, bodyPos(s), s.map.people[who], openGates(s))]),
      ...(['tailor', 'paint', 'chips'] as const).map((shop) => [shop, nextWaypoint(s.map, bodyPos(s), SHOPS[shop].at, openGates(s))]),
    ]),
    prompt: s.prompts[0] ? { kind: s.prompts[0].kind, title: s.prompts[0].title, choices: s.prompts[0].choices } : null,
    encounter: s.encounter,
    caption: s.caption?.text ?? null,
    saveFailed: s.saveFailed?.label ?? null,
    parked: s.parked,
    handoverAt: s.handoverAt,
    shop: s.shop,
    contest: s.contest ? { ...structuredClone(s.contest.state), text: s.contest.text, practice: s.contest.practice } : null,
    echo: s.echo ? { ...s.echo } : null,
    tail: s.tail ? { x: s.tail.x, y: s.tail.y, lost: s.tail.lost } : null,
    tide: s.tide ? { level: s.tide.level, lit: [...s.tide.lit] } : null,
    signal: Number(s.signal.toFixed(3)),
    glass: s.glass,
    boost: { charge: Number(s.boost.charge.toFixed(2)), on: s.boost.on, fitted: boostFitted(s) },
    daily: s.daily
      ? { date: s.daily.date, left: dailyLeft(s.daily).map((d) => d.id), time: Number(s.daily.time.toFixed(2)), knocks: s.daily.knocks, count: s.daily.count, par: s.daily.par, finished: s.daily.finished }
      : null,
    pins: manyPins(s),
    phoneRinging: phoneRinging(s),
    people: s.ambient.peds.map((p) => ({ id: p.id, name: p.name, x: Math.round(p.x), y: Math.round(p.y), state: p.state })),
    pigeons: s.ambient.flocks.map((f) => ({ id: f.id, x: f.home.x, y: f.home.y, onGround: f.birds.filter((b) => b.state === 'ground').length })),
  };
}

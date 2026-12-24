// Contests: two small teams, one creature each at a time, and a rival who always
// shows what is coming next. Three resolve each. Nothing is random: you win by
// reading the cue and picking the move that answers it.
//
// A turn: declared braces go up on both sides; your move lands; then, if the rival
// is still standing, its attack lands; then every stance drops.

import type { CreatureId } from './content.ts';

export type RivalId = 'dolly' | 'barrowby';
export type CaptainId = 'ada';
export type Intent = 'strike' | 'brace' | 'windup' | 'slam' | 'open';
export type Move = 'strike' | 'special' | 'brace' | 'swap';
export type Effect = 'calm' | 'break' | 'lure';

export const FULL = 3;

export interface FighterMoves {
  strike: string;
  special: { name: string; effect: Effect; hint: string };
}

export const FIGHTERS: Record<CreatureId, FighterMoves> = {
  wickwing: { strike: 'Flare', special: { name: 'Dim', effect: 'calm', hint: 'Takes 1 off the next hit' } },
  clatterjack: { strike: 'Pinch', special: { name: 'Crank', effect: 'break', hint: 'Breaks a brace' } },
  reedling: { strike: 'Chirp', special: { name: 'Echo', effect: 'lure', hint: 'Tricks a brace or a wind-up' } },
};

export const RIVALS: Record<RivalId, { name: string; kind: string; pattern: Intent[]; cues: Record<Intent, string> }> = {
  dolly: {
    name: 'Dolly',
    kind: 'sack-truck stoat',
    pattern: ['strike', 'strike', 'open', 'strike', 'open'],
    cues: {
      strike: 'Dolly drops her nose. She’s about to charge.',
      brace: 'Dolly tucks in behind her truck.',
      windup: 'Dolly rocks back on her wheels.',
      slam: 'Dolly’s wheels are spinning. Here she comes!',
      open: 'Dolly’s wheels have skidded out from under her.',
    },
  },
  barrowby: {
    name: 'Barrowby',
    kind: 'crate-backed tortoise',
    pattern: ['brace', 'strike', 'brace', 'windup', 'slam', 'open'],
    cues: {
      strike: 'Barrowby shuffles closer. He means to shove.',
      brace: 'Barrowby pulls in under his crates.',
      windup: 'Barrowby leans right back. Something big is coming.',
      slam: 'Barrowby’s at full stretch. This will hurt!',
      open: 'Barrowby’s puffed out, crates all askew.',
    },
  },
};

export const INTENTS: Record<Intent, { glyph: string; name: string; tip: string }> = {
  strike: { glyph: '➤', name: 'Strike', tip: 'Hits for 1. A brace stops it.' },
  brace: { glyph: '⛨', name: 'Brace', tip: 'Your strike won’t land. Wait, or break it.' },
  windup: { glyph: '◔', name: 'Winding up', tip: 'No attack this turn. A big one next.' },
  slam: { glyph: '✸', name: 'Slam', tip: 'Hits for 2. A brace stops 1.' },
  open: { glyph: '◌', name: 'Off balance', tip: 'Your strike lands double.' },
};

export const CAPTAINS: Record<CaptainId, { name: string; team: RivalId[] }> = {
  ada: { name: 'Ada Marsh', team: ['dolly', 'barrowby'] },
};

export interface ContestState {
  captain: CaptainId;
  rival: number;
  rivalResolve: number;
  /** Place in the current rival's pattern. */
  step: number;
  /** A trick can change what comes next. */
  forced: Intent | null;
  team: { id: CreatureId; resolve: number }[];
  active: number;
  turn: number;
  over: 'won' | 'lost' | null;
}

export type ContestEvent =
  | { type: 'brace'; side: 'you' | 'rival' }
  | { type: 'hit'; side: 'you' | 'rival'; amount: number; double?: boolean }
  | { type: 'blocked'; side: 'you' | 'rival' }
  | { type: 'miss' }
  | { type: 'calm' }
  | { type: 'broken' }
  | { type: 'lured' }
  | { type: 'swap'; id: CreatureId }
  | { type: 'down'; side: 'you' | 'rival'; id: string }
  | { type: 'enter'; side: 'you' | 'rival'; id: string }
  | { type: 'over'; result: 'won' | 'lost' };

export function startContest(captain: CaptainId, team: CreatureId[]): ContestState {
  return {
    captain,
    rival: 0,
    rivalResolve: FULL,
    step: 0,
    forced: null,
    team: (team.length ? team : (['wickwing'] as CreatureId[])).slice(0, 2).map((id) => ({ id, resolve: FULL })),
    active: 0,
    turn: 1,
    over: null,
  };
}

export const rivalId = (c: ContestState): RivalId => CAPTAINS[c.captain].team[c.rival];

export function intentOf(c: ContestState): Intent {
  if (c.forced) return c.forced;
  const p = RIVALS[rivalId(c)].pattern;
  return p[c.step % p.length];
}

/** What the rival will do after this turn, if nobody interferes. */
export function nextIntent(c: ContestState): Intent {
  const p = RIVALS[rivalId(c)].pattern;
  return p[(c.step + (c.forced ? 0 : 1)) % p.length];
}

export const canSwap = (c: ContestState): boolean => c.team.some((t, i) => i !== c.active && t.resolve > 0);

export function playTurn(before: ContestState, move: Move): { state: ContestState; events: ContestEvent[] } {
  const c = structuredClone(before);
  const events: ContestEvent[] = [];
  if (c.over || (move === 'swap' && !canSwap(c))) return { state: c, events };
  const intent = intentOf(c);
  let me = c.team[c.active];
  let guard = intent === 'brace';
  let attack = intent === 'strike' ? 1 : intent === 'slam' ? 2 : 0;
  let forced: Intent | null = null;
  const braced = move === 'brace';
  if (guard) events.push({ type: 'brace', side: 'rival' });
  if (braced) events.push({ type: 'brace', side: 'you' });

  const hitRival = (amount: number, double = false) => {
    c.rivalResolve = Math.max(0, c.rivalResolve - amount);
    events.push({ type: 'hit', side: 'rival', amount, double });
  };
  if (move === 'strike') {
    if (guard) events.push({ type: 'blocked', side: 'rival' });
    else hitRival(intent === 'open' ? 2 : 1, intent === 'open');
  } else if (move === 'special') {
    const effect = FIGHTERS[me.id].special.effect;
    if (effect === 'calm') {
      events.push({ type: 'calm' });
      attack = Math.max(0, attack - 1);
    } else if (effect === 'break') {
      if (guard) {
        guard = false;
        events.push({ type: 'broken' });
        hitRival(1);
      } else events.push({ type: 'miss' });
    } else if (guard || intent === 'windup') {
      guard = false;
      forced = 'open';
      events.push({ type: 'lured' });
    } else events.push({ type: 'miss' });
  } else if (move === 'swap') {
    c.active = c.team.findIndex((t, i) => i !== c.active && t.resolve > 0);
    me = c.team[c.active];
    events.push({ type: 'swap', id: me.id });
  }

  const fallen = c.rivalResolve <= 0;
  if (fallen) {
    events.push({ type: 'down', side: 'rival', id: rivalId(c) });
  } else if (attack > 0) {
    const taken = braced ? attack - 1 : attack;
    if (taken <= 0) events.push({ type: 'blocked', side: 'you' });
    else {
      me.resolve = Math.max(0, me.resolve - taken);
      events.push({ type: 'hit', side: 'you', amount: taken });
      if (me.resolve === 0) events.push({ type: 'down', side: 'you', id: me.id });
    }
  } else if (move === 'special' && intent === 'strike') {
    events.push({ type: 'blocked', side: 'you' });
  }

  c.turn += 1;
  if (fallen) {
    if (c.rival + 1 >= CAPTAINS[c.captain].team.length) {
      c.over = 'won';
      events.push({ type: 'over', result: 'won' });
      return { state: c, events };
    }
    c.rival += 1;
    c.rivalResolve = FULL;
    c.step = 0;
    c.forced = null;
    events.push({ type: 'enter', side: 'rival', id: rivalId(c) });
    return { state: c, events };
  }
  if (!c.forced) c.step += 1;
  c.forced = forced;
  if (me.resolve === 0) {
    const other = c.team.findIndex((t) => t.resolve > 0);
    if (other < 0) {
      c.over = 'lost';
      events.push({ type: 'over', result: 'lost' });
    } else {
      c.active = other;
      events.push({ type: 'enter', side: 'you', id: c.team[other].id });
    }
  }
  return { state: c, events };
}

/** One plain sentence for what just happened, for the caption and for screen readers. */
export function tellTurn(events: ContestEvent[], you: CreatureId, rival: RivalId, names: Record<string, string>): string {
  const me = names[you];
  const them = RIVALS[rival].name;
  const parts: string[] = [];
  for (const e of events) {
    if (e.type === 'hit' && e.side === 'rival') parts.push(e.double ? `${me} lands it clean. Double!` : `${me} lands a hit.`);
    if (e.type === 'blocked' && e.side === 'rival') parts.push(`${them} takes it on the brace.`);
    if (e.type === 'broken') parts.push(`${me} cranks the brace wide open.`);
    if (e.type === 'lured') parts.push(`${them} falls for the echo and overbalances.`);
    if (e.type === 'miss') parts.push(`${me}’s trick finds nothing to work on.`);
    if (e.type === 'calm') parts.push(`${me} dims. ${them} loses heart for a moment.`);
    if (e.type === 'swap') parts.push(`${names[e.id]} takes over.`);
    if (e.type === 'hit' && e.side === 'you') parts.push(e.amount > 1 ? `${them} slams in for ${e.amount}.` : `${them} gets one in.`);
    if (e.type === 'blocked' && e.side === 'you') parts.push('It comes to nothing.');
    if (e.type === 'down') parts.push(e.side === 'rival' ? `${them} has had enough.` : `${names[e.id]} needs a sit-down.`);
    if (e.type === 'enter' && e.side === 'rival') parts.push(`Ada whistles up ${RIVALS[e.id as RivalId].name}.`);
  }
  return parts.join(' ') || `${me} waits.`;
}

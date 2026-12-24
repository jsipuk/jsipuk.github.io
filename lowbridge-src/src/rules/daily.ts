// The Daily Round: eight parcels for eight doors, chosen by the date, so everyone
// who plays today drives the same round and can compare times. Every gate in
// town stands open for it, whatever your story has unlocked.

import type { StreetMap } from './map.ts';
import type { Vec } from './math.ts';
import { roadDistance } from './route.ts';

export const DOORS = [
  { id: 'station_3', name: 'No. 3 Station Road', at: { x: 240, y: 440 } },
  { id: 'thread', name: 'Second Thread', at: { x: 640, y: 432 } },
  { id: 'station_41', name: 'No. 41 Station Road', at: { x: 872, y: 432 } },
  { id: 'launderette', name: 'The launderette', at: { x: 452, y: 546 } },
  { id: 'gaz', name: 'Gaz, at the garage', at: { x: 648, y: 546 } },
  { id: 'station_60', name: 'No. 60 Station Road', at: { x: 892, y: 546 } },
  { id: 'chapel', name: 'The chapel', at: { x: 206, y: 622 } },
  { id: 'lane_2', name: 'No. 2 Back Lane', at: { x: 262, y: 658 } },
  { id: 'lane_9', name: 'No. 9 Back Lane', at: { x: 444, y: 658 } },
  { id: 'ticket_flat', name: 'Flat 2, Ticket Street', at: { x: 606, y: 640 } },
  { id: 'ring_top', name: 'Ring Road, top bell', at: { x: 1038, y: 420 } },
  { id: 'ring_view', name: 'Terrace View', at: { x: 760, y: 210 } },
  { id: 'ring_low', name: 'Ring Road, ground floor', at: { x: 640, y: 318 } },
  { id: 'harbour_master', name: 'The harbour master', at: { x: 420, y: 156 } },
  { id: 'fry', name: 'The Fry Light', at: { x: 330, y: 156 } },
  { id: 'harbour_18', name: 'No. 18 Harbour Road', at: { x: 640, y: 156 } },
  { id: 'quay_office', name: 'The quay office', at: { x: 330, y: 54 } },
  { id: 'end_stall', name: 'The end stall', at: { x: 860, y: 54 } },
] as const satisfies readonly { id: string; name: string; at: Vec }[];

export type Door = (typeof DOORS)[number];
export type Medal = 'gold' | 'silver' | 'bronze';

export const DROPS = 8;
/** How near the van must pass for a parcel to reach the doorstep. */
export const DROP_REACH = 38;
/** Seconds added for each hard knock. */
export const KNOCK_PENALTY = 1;
export const COUNT_IN = 3;
export const ALL_GATES: ReadonlySet<string> = new Set(['yard_shutter_open', 'goods_tunnel_open', 'service_stair_open']);

function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const isDate = (d: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Today's doors. Spread out, so a round always crosses town. */
export function roundFor(date: string): Door[] {
  const rand = seeded(`lowbridge-round-${date}`);
  for (let apart = 130; ; apart -= 15) {
    const pool = [...DOORS];
    const out: Door[] = [];
    while (pool.length && out.length < DROPS) {
      const [d] = pool.splice(Math.floor(rand() * pool.length), 1);
      if (out.every((o) => Math.hypot(o.at.x - d.at.x, o.at.y - d.at.y) >= apart)) out.push(d);
    }
    if (out.length === DROPS) return out;
  }
}

export interface Par {
  /** Shortest way round every door, in px. */
  distance: number;
  gold: number;
  silver: number;
}

/** Medal times from the length of the best route, so a long round isn't a harder medal. */
export function parFor(map: StreetMap, doors: readonly Door[]): Par {
  const from = doors.map((d) => roadDistance(map, map.vanStart, d.at, ALL_GATES));
  const between = doors.map((a) => doors.map((b) => roadDistance(map, a.at, b.at, ALL_GATES)));
  let best = Infinity;
  const walk = (at: number, left: number[], sum: number) => {
    if (sum >= best) return;
    if (!left.length) {
      best = sum;
      return;
    }
    for (const n of left) walk(n, left.filter((x) => x !== n), sum + between[at][n]);
  };
  doors.forEach((_, i) => walk(i, doors.map((_d, k) => k).filter((k) => k !== i), from[i]));
  const round = (v: number) => Math.round(v);
  return { distance: Math.round(best), gold: round(best / 74 + 6), silver: round(best / 52 + 9) };
}

export const medalFor = (par: Par, time: number): Medal => (time <= par.gold ? 'gold' : time <= par.silver ? 'silver' : 'bronze');

export const MEDALS: Record<Medal, { name: string; glyph: string }> = {
  gold: { name: 'Gold', glyph: '🥇' },
  silver: { name: 'Silver', glyph: '🥈' },
  bronze: { name: 'Bronze', glyph: '🥉' },
};

export const clock = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}.${Math.floor((sec % 1) * 10 + 1e-6)}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (date: string): string => `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;

/** What you send a friend. Gives nothing away about the route. */
export function shareText(date: string, r: { time: number; knocks: number; medal: Medal }): string {
  const knocks = r.knocks === 0 ? 'not a scratch' : r.knocks === 1 ? '1 knock' : `${r.knocks} knocks`;
  return `Lowbridge Daily Round, ${shortDate(date)}\n${MEDALS[r.medal].glyph} ${clock(r.time)}  ${'📦'.repeat(DROPS)}  ${knocks}\nSame round, same rain. Beat that.`;
}

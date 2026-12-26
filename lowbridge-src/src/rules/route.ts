// Road routing for the job arrow. The map's roads are straight strips; where
// two overlap there is a junction. The arrow points at the next junction on the
// shortest way along the roads, so following it never cuts through buildings.

import type { Rect, Vec } from './math.ts';
import { pointInRect } from './math.ts';
import type { StreetMap } from './map.ts';
import { TILE, isBlocked } from './map.ts';

interface Junction {
  id: string;
  at: Vec;
  roads: string[];
}

interface RouteGraph {
  junctions: Junction[];
  /** Road id to its junctions. */
  byRoad: Map<string, Junction[]>;
  rects: Map<string, Rect>;
}

const graphs = new WeakMap<StreetMap, Map<string, RouteGraph>>();

/** Flags that open gated roads (the yard shutter). */
export type OpenGates = ReadonlySet<string>;
const NONE: OpenGates = new Set();

function graphFor(map: StreetMap, open: OpenGates): RouteGraph {
  const usable = map.roads.filter((r) => !r.gate || open.has(r.gate));
  const key = usable.map((r) => r.id).join(',');
  let byKey = graphs.get(map);
  if (!byKey) graphs.set(map, (byKey = new Map()));
  const cached = byKey.get(key);
  if (cached) return cached;
  const rects = new Map<string, Rect>();
  for (const road of usable) {
    const r = road.rect;
    rects.set(road.id, { x: r.x * TILE, y: r.y * TILE, w: r.w * TILE, h: r.h * TILE });
  }
  const junctions: Junction[] = [];
  for (let i = 0; i < usable.length; i++) {
    for (let j = i + 1; j < usable.length; j++) {
      const a = rects.get(usable[i].id)!;
      const b = rects.get(usable[j].id)!;
      const x = Math.max(a.x, b.x);
      const y = Math.max(a.y, b.y);
      const r = Math.min(a.x + a.w, b.x + b.w);
      const btm = Math.min(a.y + a.h, b.y + b.h);
      if (r > x && btm > y) {
        junctions.push({
          id: `${usable[i].id}+${usable[j].id}`,
          at: { x: (x + r) / 2, y: (y + btm) / 2 },
          roads: [usable[i].id, usable[j].id],
        });
      }
    }
  }
  const byRoad = new Map<string, Junction[]>();
  for (const road of usable) byRoad.set(road.id, junctions.filter((j) => j.roads.includes(road.id)));
  const graph = { junctions, byRoad, rects };
  byKey.set(key, graph);
  return graph;
}

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

function rectGap(p: Vec, r: Rect): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

/** Roads a point is on, or the nearest road when it is off-road (a forecourt, a pavement). */
function roadsAt(graph: RouteGraph, p: Vec): string[] {
  const on = [...graph.rects].filter(([, r]) => pointInRect(p, r)).map(([id]) => id);
  if (on.length) return on;
  let best = '';
  let gap = Infinity;
  for (const [id, r] of graph.rects) {
    const g = rectGap(p, r);
    if (g < gap) {
      gap = g;
      best = id;
    }
  }
  return [best];
}

/**
 * Where the job arrow should point when heading from `from` to `to`: the furthest point along the
 * shortest road route that a van could drive straight to. It slides along the route as the van
 * moves. Pointing at one junction and then the next made it jump, sometimes right round, while
 * rounding a corner; in steering A back means reverse, so trusting it meant shuttling to and fro.
 */
export function nextWaypoint(map: StreetMap, from: Vec, to: Vec, open: OpenGates = NONE, arrivedPx = 32): Vec {
  const graph = graphFor(map, open);
  const points = [...routeFrom(map, from, to, open).path];
  // A doorstep is off the road: come alongside it first.
  const road = graph.rects.get(roadsAt(graph, to)[0])!;
  if (!pointInRect(to, road)) points.push({ x: into(to.x, road.x, road.w), y: into(to.y, road.y, road.h) });
  points.push(to);
  const end = points.length - 1;

  // Room to spare if there is any; the bare width of a van if not.
  for (const side of [12, 8]) {
    let i = end;
    while (i >= 0 && !clearRun(map, from, points[i], open, side, i === end ? 24 : 0)) i--;
    if (i < 0) continue;
    if (i === end) return to;
    // Some of the way along the next leg is in view too. Find how much.
    const [a, b] = [points[i], points[i + 1]];
    const along = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    let [near, far] = [0, 1];
    for (let n = 0; n < 6; n++) {
      const mid = (near + far) / 2;
      if (clearRun(map, from, along(mid), open, side)) near = mid;
      else far = mid;
    }
    const aim = along(near);
    if (dist(from, aim) >= arrivedPx) return aim;
    // As good as there: look a little further round the corner.
    const reach = Math.min(1, near + arrivedPx / (dist(a, b) || 1));
    return along(reach);
  }

  const next = points.find((p) => dist(from, p) >= arrivedPx) ?? to;
  if (dist(from, next) < 70) return next;
  // Up on a pavement with a building in the way: back to the road first.
  const nearest = graph.rects.get(roadsAt(graph, from)[0])!;
  const ahead = { x: from.x + Math.sign(next.x - from.x) * 40, y: from.y + Math.sign(next.y - from.y) * 40 };
  for (const p of [ahead, from]) {
    const back = { x: into(p.x, nearest.x, nearest.w), y: into(p.y, nearest.y, nearest.h) };
    if (dist(from, back) > 8 && clearRun(map, from, back, open)) return back;
  }
  return next;
}

/** The nearest value inside a road, a van's length in from its edge. */
const into = (v: number, start: number, size: number) => Math.max(start + 24, Math.min(start + size - 24, v));

/** Whether a van could go straight from one point to another. `doorstep`: the last few px that don't count. */
function clearRun(map: StreetMap, from: Vec, to: Vec, open: OpenGates, side = 8, doorstep = 0): boolean {
  const d = dist(from, to);
  const x = (to.x - from.x) / (d || 1);
  const y = (to.y - from.y) / (d || 1);
  for (let along = 16; along < d - doorstep; along += 6) {
    for (const off of [-side, 0, side]) {
      if (isBlocked(map, { x: from.x + x * along - y * off, y: from.y + y * along + x * off }, open)) return false;
    }
  }
  return true;
}

/** Shortest road distance in px from `from` to `to`, or Infinity if unreachable. */
export function roadDistance(map: StreetMap, from: Vec, to: Vec, open: OpenGates = NONE): number {
  return routeFrom(map, from, to, open).distance;
}

/** The junctions on the way, in order, and the distance along them. */
function routeFrom(map: StreetMap, from: Vec, to: Vec, open: OpenGates): { path: Vec[]; distance: number } {
  const graph = graphFor(map, open);
  const fromRoads = roadsAt(graph, from);
  const toRoads = new Set(roadsAt(graph, to));
  if (fromRoads.some((r) => toRoads.has(r))) return { path: [], distance: dist(from, to) };

  // Dijkstra over junctions, entered from the roads `from` is on.
  interface Step { j: Junction; d: number; before: Step | null }
  const best = new Map<string, number>();
  const queue: Step[] = [];
  for (const road of fromRoads) {
    for (const j of graph.byRoad.get(road) ?? []) queue.push({ j, d: dist(from, j.at), before: null });
  }
  let finish: { d: number; step: Step } | null = null;
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const step = queue.shift()!;
    const { j, d } = step;
    if ((best.get(j.id) ?? Infinity) <= d) continue;
    best.set(j.id, d);
    if (j.roads.some((r) => toRoads.has(r))) {
      const total = d + dist(j.at, to);
      if (!finish || total < finish.d) finish = { d: total, step };
    }
    for (const road of j.roads) {
      for (const k of graph.byRoad.get(road) ?? []) {
        if (k.id !== j.id) queue.push({ j: k, d: d + dist(j.at, k.at), before: step });
      }
    }
  }
  if (!finish) return { path: [], distance: Infinity };
  const path: Vec[] = [];
  for (let step: Step | null = finish.step; step; step = step.before) path.unshift(step.j.at);
  return { path, distance: finish.d };
}

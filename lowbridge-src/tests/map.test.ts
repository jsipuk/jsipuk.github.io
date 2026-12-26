import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Surface, TILE, buildRiverside, isBlocked, surfaceAt } from '../src/rules/map.ts';
import { nextWaypoint, roadDistance } from '../src/rules/route.ts';
import { boxOutline } from '../src/rules/math.ts';
import { VAN, walkerFits } from '../src/rules/vehicle.ts';

const map = buildRiverside();
const fixture = JSON.parse(readFileSync(new URL('../fixtures/riverside-first-job.json', import.meta.url), 'utf8'));
const shut = new Set<string>();
const open = new Set(['yard_shutter_open']);
const all = new Set(['yard_shutter_open', 'goods_tunnel_open', 'service_stair_open']);

test('every fixture node exists and sits on a road', () => {
  for (const id of Object.keys(fixture.nodes)) {
    const p = map.nodes[id];
    assert.ok(p, `missing node ${id}`);
    assert.equal(surfaceAt(map, p.x, p.y), Surface.Road, id);
  }
});

test('both destinations are reachable by the ring road with the shutter shut', () => {
  for (const who of ['mo_vale', 'nell_price'] as const) {
    const d = roadDistance(map, map.nodes.depot, map.people[who], shut);
    assert.ok(Number.isFinite(d), `${who} unreachable`);
  }
});

test('the yard is a real shortcut, and only once the shutter is open', () => {
  const ring = roadDistance(map, map.nodes.ticket_office, map.nodes.merge, shut);
  const yard = roadDistance(map, map.nodes.ticket_office, map.nodes.merge, open);
  assert.ok(yard < ring * 0.5, `yard ${yard.toFixed(0)} vs ring ${ring.toFixed(0)}`);
  // With the shutter shut the arrow from the ticket office heads east along Station Road, not into the yard.
  const wp = nextWaypoint(map, map.nodes.ticket_office, map.nodes.merge, shut);
  assert.ok(wp.x > map.nodes.ticket_office.x + 100);
});

test('a closed shutter blocks the yard gate; an open one does not', () => {
  const gate = { x: 22.5 * TILE, y: 26.5 * TILE };
  assert.equal(isBlocked(map, gate, false), true);
  assert.equal(isBlocked(map, gate, true), false);
});

test('the yard is fenced: no way into it from Station Road except the gate', () => {
  for (let x = 18 * TILE; x < 39 * TILE; x += 8) {
    const y = 26.5 * TILE;
    const insideGate = x >= 20 * TILE && x < 25 * TILE;
    if (!insideGate) assert.equal(isBlocked(map, { x, y }, true), true, `gap in the fence at x=${x}`);
  }
});

test('the footpath lets a walker through between the bollards but not a van', () => {
  assert.ok(walkerFits({ x: 743, y: 360 }, (p) => isBlocked(map, p)), 'walker fits beside a bollard');
  const vanFits = [745, 760, 776].some((x) =>
    boxOutline(x, 384, Math.PI / 2, VAN.halfLength, VAN.halfWidth).every((p) => !isBlocked(map, p)) &&
    boxOutline(x, 360, Math.PI / 2, VAN.halfLength, VAN.halfWidth).every((p) => !isBlocked(map, p)),
  );
  assert.equal(vanFits, false);
});

test('from anywhere on the roads the job arrow never points through a building', () => {
  const crosses = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4);
    for (let i = 0; i <= steps; i++) {
      const s = surfaceAt(map, a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
      if (s === Surface.Building || s === Surface.Void || s === Surface.Fence || s === Surface.Water) return true;
    }
    return false;
  };
  let checked = 0;
  for (let y = 0; y < map.h * TILE; y += 12) {
    for (let x = 0; x < map.w * TILE; x += 12) {
      if (surfaceAt(map, x, y) !== Surface.Road) continue;
      for (const gatesNow of [shut, open, all]) {
        if (isBlocked(map, { x, y }, gatesNow)) continue; // Under a closed gate.
        for (const target of [map.nodes.quay, map.nodes.market, map.nodes.depot]) {
          const wp = nextWaypoint(map, { x, y }, target, gatesNow);
          if (wp === target) continue; // Same road: final approach.
          assert.ok(!crosses({ x, y }, wp), `from ${x},${y} the arrow crosses a building`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 2000, `${checked}`);
});

test('the goods tunnel links the market to the ring road, but only once it is open', () => {
  const inside = { x: 61.5 * TILE, y: 11.5 * TILE };
  assert.equal(isBlocked(map, inside, open), true);
  assert.equal(isBlocked(map, inside, all), false);
  const before = roadDistance(map, map.nodes.ring_east, map.people.nell_price, shut);
  const after = roadDistance(map, map.nodes.ring_east, map.people.nell_price, all);
  assert.ok(after < before * 0.4, `${after.toFixed(0)} vs ${before.toFixed(0)}`);
  // A van drives straight through.
  for (let y = 6 * TILE; y < 17 * TILE; y += 4) {
    assert.ok(boxOutline(61.5 * TILE, y, Math.PI / 2, VAN.halfLength, VAN.halfWidth).every((p) => !isBlocked(map, p, all)), `y=${y}`);
  }
});

test('the service stair is for people on foot', () => {
  const fits = (x: number, y: number) => walkerFits({ x, y }, (p) => isBlocked(map, p, all));
  assert.ok([164, 172, 180, 184, 190, 198].every((y) => fits(661.5, y)), 'a walker gets through');
  assert.equal(walkerFits({ x: 661.5, y: 184 }, (p) => isBlocked(map, p, open)), false);
  // Driving at it, some part of the van always meets the wall or the bollard on the way through.
  const clear = (x: number, y: number) => boxOutline(x, y, Math.PI / 2, VAN.halfLength, VAN.halfWidth).every((p) => !isBlocked(map, p, all));
  const van = [660, 664, 668, 672, 676, 680, 684].some((x) => {
    for (let y = 164; y <= 204; y += 1) if (!clear(x, y)) return false;
    return true;
  });
  assert.equal(van, false);
});

test('on the right road with a corner in the way, the arrow leads along the road first', () => {
  // The Ring Road door by the station: from the west, a straight line clips the building.
  const door = { x: 640, y: 318 };
  const from = { x: 554, y: 294 };
  const aim = nextWaypoint(map, from, door);
  assert.ok(aim.y < 290, `points at ${aim.x},${aim.y}`);
  assert.ok(Math.hypot(aim.x - door.x, aim.y - door.y) < 40, 'and stops alongside the door');
  assert.deepEqual(nextWaypoint(map, { x: 640, y: 262 }, door), door, 'alongside, it points at the door itself');
});

test('the arrow slides round corners: a few pixels never swing it right round', () => {
  // On 26 December it jumped between junctions. In steering A back means reverse, so the van shuttled to and fro.
  const pointing = (p: { x: number; y: number }, to: { x: number; y: number }) => {
    const aim = nextWaypoint(map, p, to, all);
    return { a: Math.atan2(aim.y - p.y, aim.x - p.x), d: Math.hypot(aim.x - p.x, aim.y - p.y) };
  };
  let checked = 0;
  const jumps: string[] = [];
  for (const to of [map.people.mo_vale, map.people.nell_price, { x: 640, y: 318 }, { x: 892, y: 546 }]) {
    for (let y = 6; y < map.h * TILE; y += 14) {
      for (let x = 6; x < map.w * TILE; x += 14) {
        if (surfaceAt(map, x, y) !== Surface.Road) continue;
        const here = pointing({ x, y }, to);
        for (const q of [{ x: x + 4, y }, { x, y: y + 4 }]) {
          if (surfaceAt(map, q.x, q.y) !== Surface.Road) continue;
          const there = pointing(q, to);
          if (here.d < 48 || there.d < 48) continue; // Right on top of it, any step turns the arrow.
          const turn = Math.abs(Math.atan2(Math.sin(here.a - there.a), Math.cos(here.a - there.a)));
          checked++;
          if (turn > 1.6) jumps.push(`${x},${y} to ${to.x},${to.y}: ${((turn * 180) / Math.PI).toFixed(0)}°`);
        }
      }
    }
  }
  assert.ok(checked > 5000, `${checked}`);
  // Where two ways round are the same length it has to choose one, so a handful is right.
  assert.ok(jumps.length < checked * 0.004, `${jumps.length} of ${checked}: ${jumps.slice(0, 12).join('; ')}`);
});

test('from the quay pavement the arrow leads back to the road, not through the terrace', () => {
  const start = { x: 272, y: 24 };
  const wp = nextWaypoint(map, start, map.nodes.merge);
  assert.ok(wp.y > 64, `points at ${wp.x.toFixed(0)},${wp.y.toFixed(0)}`);
  assert.ok(Math.abs(wp.x - start.x) < 60);
  // Out in the road again it carries on as before.
  assert.ok(nextWaypoint(map, { x: 272, y: 100 }, map.nodes.merge).x > 500);
});

// The district painted once, at night, in the rain: ground, roofs and road
// markings first, then a cold multiply over everything, then every light added
// back on top. Moving things are drawn by the scene over the finished picture.

import { PALETTE, canvas, rng, roundRect } from './art.ts';
import { PLACES, SHOPS } from './rules/content.ts';
import type { Building, StreetMap, TileRect } from './rules/map.ts';
import { Surface, TILE } from './rules/map.ts';

type G = CanvasRenderingContext2D;

const WARM = ['#ffcf7a', '#ffb45e', '#ffdf9e', '#ff9f6b'];
const COOL = ['#9fe0d8', '#bcd4ff', '#ff9aa8'];

/** How each named roof is built. Anything else gets slate. */
const ROOFS: Record<string, { kind: 'slate' | 'flat' | 'tin'; a: string; b: string; letters?: string }> = {
  depot: { kind: 'tin', a: '#3d5a5c', b: '#344e50', letters: 'DEPOT' },
  depot_rear: { kind: 'flat', a: '#39474a', b: '#2f3b3e' },
  chapel_row: { kind: 'slate', a: '#56464e', b: '#43363d' },
  ticket_office: { kind: 'flat', a: '#4b5f5c', b: '#3c4e4b', letters: 'TICKETS' },
  launderette: { kind: 'slate', a: '#4a5f6b', b: '#394b55' },
  harbour_block: { kind: 'slate', a: '#4c5a62', b: '#3b474e' },
  west_block: { kind: 'flat', a: '#4a4640', b: '#3b3833' },
  mid_east: { kind: 'slate', a: '#6a4b41', b: '#523a33' },
  mid_east_2: { kind: 'flat', a: '#465458', b: '#384447' },
  east_edge: { kind: 'slate', a: '#4a5a60', b: '#39464b' },
  south_east_w: { kind: 'slate', a: '#5f4a43', b: '#4a3933' },
  garage: { kind: 'tin', a: '#4e5a4e', b: '#424d42', letters: 'BODY & PAINT' },
  south_east_e: { kind: 'slate', a: '#4c5c66', b: '#3b4850' },
  ring_corner: { kind: 'flat', a: '#4b484f', b: '#3d3a41' },
};

const overlap = (a: TileRect, b: TileRect): TileRect | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const btm = Math.min(a.y + a.h, b.y + b.h);
  return r > x && btm > y ? { x, y, w: r - x, h: btm - y } : null;
};

const glow = (g: G, x: number, y: number, r: number, colour: string, alpha: number) => {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, hexA(colour, alpha));
  grad.addColorStop(0.45, hexA(colour, alpha * 0.35));
  grad.addColorStop(1, hexA(colour, 0));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** The whole district as one image, positioned at map.region.x/y. */
export function drawStreet(map: StreetMap): HTMLCanvasElement {
  const { region } = map;
  const [c, g] = canvas(region.w, region.h);
  g.translate(-region.x, -region.y);
  const rand = rng(1998);
  const at = (x: number, y: number): number => {
    if (y < 0 && x >= 0 && x < map.w) return x < 64 ? Surface.Water : Surface.Building;
    return x < 0 || y < 0 || x >= map.w || y >= map.h ? Surface.Void : map.tiles[y * map.w + x];
  };
  const walkable = (s: number) => s === Surface.Pavement || s === Surface.Yard || s === Surface.Road;

  ground(g, map, at, rand);
  kerbs(g, map, at);
  markings(g, map, at, rand);
  roofs(g, map, at, rand);
  furniture(g, map, at, rand);
  const pools = puddles(g, map, at, rand);

  // Night falls on all of it at once.
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#8fa9bb';
  g.fillRect(region.x, region.y, region.w, region.h);
  g.globalCompositeOperation = 'source-over';

  g.globalCompositeOperation = 'lighter';
  frontages(g, map, at, walkable, rand);
  lamps(g, map, at, pools);
  g.globalCompositeOperation = 'source-over';

  landmarks(g, map);
  posts(g, map);
  return c;
}

// ------------------------------------------------------------------- ground

function ground(g: G, map: StreetMap, at: (x: number, y: number) => number, rand: () => number): void {
  const { region } = map;
  for (let ty = region.y / TILE; ty < (region.y + region.h) / TILE; ty++) {
    for (let tx = region.x / TILE; tx < (region.x + region.w) / TILE; tx++) {
      const x = tx * TILE;
      const y = ty * TILE;
      switch (at(tx, ty)) {
        case Surface.Building:
          g.fillStyle = '#24393c';
          g.fillRect(x, y, TILE, TILE);
          break;
        case Surface.Pavement: {
          g.fillStyle = '#59625f';
          g.fillRect(x, y, TILE, TILE);
          // Two flagstones per tile, each a slightly different stone.
          for (let i = 0; i < 2; i++) {
            for (let j = 0; j < 2; j++) {
              const v = rand();
              g.fillStyle = v < 0.33 ? 'rgba(255,255,255,0.045)' : v < 0.66 ? 'rgba(0,0,0,0.07)' : 'rgba(150,120,90,0.05)';
              g.fillRect(x + i * 8, y + j * 8, 8, 8);
            }
          }
          g.fillStyle = 'rgba(0,0,0,0.2)';
          g.fillRect(x, y, TILE, 0.6);
          g.fillRect(x, y + 8, TILE, 0.5);
          g.fillRect(x + (ty % 2 ? 0 : 8), y, 0.6, 8);
          g.fillRect(x + (ty % 2 ? 8 : 0), y + 8, 0.6, 8);
          break;
        }
        case Surface.Road: {
          g.fillStyle = '#30373d';
          g.fillRect(x, y, TILE, TILE);
          for (let i = 0; i < 9; i++) {
            g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.13)';
            g.fillRect(x + rand() * TILE, y + rand() * TILE, 1, 1);
          }
          break;
        }
        case Surface.Yard: {
          g.fillStyle = '#434a48';
          g.fillRect(x, y, TILE, TILE);
          g.fillStyle = 'rgba(0,0,0,0.16)';
          if (tx % 3 === 0) g.fillRect(x, y, 0.8, TILE);
          if (ty % 3 === 0) g.fillRect(x, y, TILE, 0.8);
          if (rand() < 0.16) {
            g.fillStyle = 'rgba(0,0,0,0.12)';
            g.beginPath();
            g.ellipse(x + rand() * 14, y + rand() * 14, 3 + rand() * 6, 2 + rand() * 4, rand() * 3, 0, 7);
            g.fill();
          }
          break;
        }
        case Surface.Water: {
          const depth = Math.min(1, (0 - ty) / 8);
          g.fillStyle = depth > 0.5 ? '#0f2f40' : '#123646';
          g.fillRect(x, y, TILE, TILE);
          g.fillStyle = 'rgba(120, 190, 210, 0.13)';
          for (let i = 0; i < 2; i++) g.fillRect(x + rand() * 10, y + rand() * TILE, 3 + rand() * 7, 0.7);
          break;
        }
        case Surface.Fence:
          g.fillStyle = '#434a48';
          g.fillRect(x, y, TILE, TILE);
          break;
        default:
          g.fillStyle = PALETTE.void;
          g.fillRect(x, y, TILE, TILE);
      }
    }
  }
  // Tyre-worn sheen down each lane: wet tarmac shines where wheels run.
  for (const road of map.roads) {
    if (road.gate === 'yard_shutter_open') continue;
    const r = road.rect;
    g.fillStyle = 'rgba(150, 175, 200, 0.05)';
    for (const off of [0.9, 1.65, 3.25, 4.0]) {
      if (r.w > r.h) g.fillRect(r.x * TILE, (r.y + off) * TILE - 2.5, r.w * TILE, 5);
      else g.fillRect((r.x + off) * TILE - 2.5, r.y * TILE, 5, r.h * TILE);
    }
  }
  // Chain-link fence round the yard.
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (at(tx, ty) !== Surface.Fence) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      const across = at(tx - 1, ty) === Surface.Fence || at(tx + 1, ty) === Surface.Fence;
      g.fillStyle = 'rgba(0,0,0,0.3)';
      if (across) g.fillRect(x, y + 8, TILE, 4);
      else g.fillRect(x + 8, y, 4, TILE);
      g.fillStyle = '#7d8a8c';
      if (across) g.fillRect(x, y + 6, TILE, 1.4);
      else g.fillRect(x + 6, y, 1.4, TILE);
      g.fillStyle = '#a9b4b2';
      g.fillRect(x + 5, y + 5, 3, 3);
    }
  }
}

function kerbs(g: G, map: StreetMap, at: (x: number, y: number) => number): void {
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      const s = at(tx, ty);
      if (s !== Surface.Pavement && s !== Surface.Yard) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      const edge = (nx: number, ny: number, ex: number, ey: number, w: number, h: number) => {
        if (at(tx + nx, ty + ny) !== Surface.Road) return;
        g.fillStyle = s === Surface.Pavement ? '#a3aca6' : 'rgba(160,170,160,0.35)';
        g.fillRect(ex, ey, w, h);
        // The gutter is in the kerb's shadow.
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(ex + nx * 1.6, ey + ny * 1.6, w, h);
      };
      edge(1, 0, x + TILE - 1.6, y, 1.6, TILE);
      edge(-1, 0, x, y, 1.6, TILE);
      edge(0, 1, x, y + TILE - 1.6, TILE, 1.6);
      edge(0, -1, x, y, TILE, 1.6);
    }
  }
  // The quay edge: a bright stone lip along the water, and its drop.
  for (let tx = 0; tx < 64; tx++) {
    for (let ty = -1; ty < 4; ty++) {
      if (at(tx, ty) !== Surface.Water || at(tx, ty + 1) === Surface.Water) continue;
      const y = (ty + 1) * TILE;
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(tx * TILE, y - 5, TILE, 5);
      g.fillStyle = '#b4b9ad';
      g.fillRect(tx * TILE, y - 1, TILE, 2.4);
    }
  }
}

// ------------------------------------------------------------- road markings

function markings(g: G, map: StreetMap, at: (x: number, y: number) => number, rand: () => number): void {
  const publicRoads = map.roads.filter((r) => !['yard_road', 'yard_gate', 'goods_tunnel'].includes(r.id));
  const junctions: TileRect[] = [];
  for (let i = 0; i < map.roads.length; i++) {
    for (let j = i + 1; j < map.roads.length; j++) {
      const o = overlap(map.roads[i].rect, map.roads[j].rect);
      if (o) junctions.push(o);
    }
  }
  const inJunction = (px: number, py: number, pad = 2) =>
    junctions.some((j) => px >= j.x * TILE - pad && px <= (j.x + j.w) * TILE + pad && py >= j.y * TILE - pad && py <= (j.y + j.h) * TILE + pad);

  for (const road of publicRoads) {
    const r = road.rect;
    const horizontal = r.w > r.h;
    const cx = (r.x + r.w / 2) * TILE;
    const cy = (r.y + r.h / 2) * TILE;
    const len = (horizontal ? r.w : r.h) * TILE;
    const start = (horizontal ? r.x : r.y) * TILE;
    for (let d = start + 4; d < start + len - 4; d += 14) {
      const px = horizontal ? d : cx;
      const py = horizontal ? cy : d;
      if (inJunction(px, py) || inJunction(horizontal ? d + 8 : cx, horizontal ? cy : d + 8)) continue;
      g.fillStyle = `rgba(240, 236, 220, ${0.5 + rand() * 0.2})`;
      if (horizontal) g.fillRect(d, cy - 0.75, 8, 1.5);
      else g.fillRect(cx - 0.75, d, 1.5, 8);
    }
    // Double yellow lines along both kerbs, worn through in places.
    for (let d = start; d < start + len; d += 6) {
      for (const side of [-1, 1]) {
        const px = horizontal ? d + 3 : cx + side * (2.5 * TILE - 5);
        const py = horizontal ? cy + side * (2.5 * TILE - 5) : d + 3;
        const kerbX = Math.floor((horizontal ? px : cx + side * (2.5 * TILE + 4)) / TILE);
        const kerbY = Math.floor((horizontal ? cy + side * (2.5 * TILE + 4) : py) / TILE);
        if (at(kerbX, kerbY) !== Surface.Pavement || inJunction(px, py, 1) || rand() < 0.07) continue;
        g.fillStyle = 'rgba(226, 178, 58, 0.62)';
        for (const o of [0, 2.4]) {
          if (horizontal) g.fillRect(d, py + side * o - 0.5, 6.2, 1.1);
          else g.fillRect(px + side * o - 0.5, d, 1.1, 6.2);
        }
      }
    }
    // Drains in the gutter.
    for (let d = start + 40; d < start + len - 30; d += 120 + rand() * 60) {
      const side = rand() < 0.5 ? -1 : 1;
      const x = horizontal ? d : cx + side * (2.5 * TILE - 6);
      const y = horizontal ? cy + side * (2.5 * TILE - 6) : d;
      if (inJunction(x, y)) continue;
      g.fillStyle = '#14181b';
      g.fillRect(x - 4, y - 2.5, 8, 5);
      g.fillStyle = '#4c555a';
      for (let i = -3; i <= 3; i += 2) g.fillRect(x + i - 0.4, y - 2.5, 0.9, 5);
    }
  }

  // Zebra crossings with their beacons' bases, where people cross most.
  const zebra = (x: number, y: number, across: 'x' | 'y') => {
    const span = 5 * TILE;
    for (let i = 0; i < span / 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(20,24,27,0.6)' : 'rgba(236, 233, 220, 0.72)';
      if (across === 'y') g.fillRect(x - 13, y + i * 8, 26, 8);
      else g.fillRect(x + i * 8, y - 13, 8, 26);
    }
    g.fillStyle = 'rgba(236, 233, 220, 0.5)';
    if (across === 'y') for (let i = 0; i < span; i += 6) { g.fillRect(x - 18, y + i, 1.4, 3); g.fillRect(x + 16.6, y + i, 1.4, 3); }
    else for (let i = 0; i < span; i += 6) { g.fillRect(x + i, y - 18, 3, 1.4); g.fillRect(x + i, y + 16.6, 3, 1.4); }
  };
  zebra(760, 28 * TILE, 'y');
  zebra(296, 4 * TILE, 'y');
  zebra(760, 4 * TILE, 'y');
  zebra(7 * TILE, 36.6 * TILE, 'x');

  // Painted words, as British roads have.
  g.fillStyle = 'rgba(240, 236, 220, 0.42)';
  g.font = '800 15px "Barlow Condensed", "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const word = (text: string, x: number, y: number, rot = 0, sx = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(sx, 1.5);
    g.fillText(text, 0, 0);
    g.restore();
  };
  word('SLOW', 640, 470);
  word('SLOW', 976, 350, Math.PI / 2);
  word('MARKET', 700, 122);
  word('FERRY', 440, 84);

  // Manholes.
  for (const [x, y] of [[250, 505], [560, 452], [905, 512], [540, 640], [350, 705], [610, 282], [820, 245], [520, 95], [860, 82], [168, 640], [980, 300]]) {
    g.fillStyle = '#20262a';
    g.beginPath();
    g.arc(x, y, 5, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(160,175,185,0.35)';
    g.lineWidth = 0.7;
    g.stroke();
    g.fillStyle = 'rgba(160,175,185,0.25)';
    for (let i = -3; i <= 3; i += 2) g.fillRect(x + i - 0.4, y - 3, 0.8, 6);
  }
}

// -------------------------------------------------------------------- roofs

function roofs(g: G, map: StreetMap, at: (x: number, y: number) => number, rand: () => number): void {
  // Long shadow first, so every wall seems to stand up from the street.
  for (const b of map.buildings) {
    const { x, y, w, h } = b.rect;
    g.fillStyle = 'rgba(0,0,0,0.32)';
    g.fillRect(x * TILE + 5, y * TILE + 6, w * TILE, h * TILE);
  }
  // Loose walls that belong to no named building.
  const covered = (tx: number, ty: number) =>
    map.buildings.some((b) => tx >= b.rect.x && ty >= b.rect.y && tx < b.rect.x + b.rect.w && ty < b.rect.y + b.rect.h);
  for (let ty = 0; ty < map.h; ty++) {
    for (let tx = 0; tx < map.w; tx++) {
      if (at(tx, ty) !== Surface.Building || covered(tx, ty)) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      g.fillStyle = '#40525a';
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 4; i++) g.fillRect(x, y + i * 4 + 3, TILE, 0.7);
    }
  }
  for (const b of map.buildings) roof(g, b, rand);
}

function roof(g: G, b: Building, rand: () => number): void {
  const x = b.rect.x * TILE;
  const y = b.rect.y * TILE;
  const w = b.rect.w * TILE;
  const h = b.rect.h * TILE;
  const st = ROOFS[b.id] ?? { kind: 'slate', a: '#4c5a62', b: '#3b474e' };
  const inset = 3;
  // Parapet.
  g.fillStyle = '#6d7a78';
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(x + inset - 1, y + inset - 1, w - inset * 2 + 2, h - inset * 2 + 2);
  const rx = x + inset;
  const ry = y + inset;
  const rw = w - inset * 2;
  const rh = h - inset * 2;
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  if (st.kind === 'slate') {
    // Terraces: rows of pitched roofs, moonlit on one side, with party walls and stacks.
    const row = 40;
    const rows = Math.max(1, Math.round(rh / row));
    const rowH = rh / rows;
    for (let i = 0; i < rows; i++) {
      const top = ry + i * rowH;
      g.fillStyle = st.a;
      g.fillRect(rx, top, rw, rowH / 2);
      g.fillStyle = st.b;
      g.fillRect(rx, top + rowH / 2, rw, rowH / 2);
      g.fillStyle = 'rgba(0,0,0,0.13)';
      for (let yy = top + 3; yy < top + rowH; yy += 3) g.fillRect(rx, yy, rw, 0.6);
      for (let k = 0; k < rw * 0.35; k++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        g.fillRect(rx + rand() * rw, top + Math.floor((rand() * rowH) / 3) * 3, 4, 2.6);
      }
      g.fillStyle = 'rgba(230,240,245,0.3)';
      g.fillRect(rx, top + rowH / 2 - 0.8, rw, 1.6);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(rx, top + rowH - 2, rw, 2);
      const house = 34 + (i % 2) * 6;
      for (let hx = rx + (i % 2 ? 14 : 24); hx < rx + rw - 6; hx += house) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(hx, top, 1.4, rowH);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(hx - 2, top + rowH / 2 - 3, 11, 9);
        g.fillStyle = '#7a5145';
        g.fillRect(hx - 4, top + rowH / 2 - 5, 10, 8);
        for (const px of [hx - 2, hx + 2]) {
          g.fillStyle = '#c98a62';
          g.beginPath();
          g.arc(px, top + rowH / 2 - 1, 1.5, 0, 7);
          g.fill();
          g.fillStyle = '#1b1412';
          g.beginPath();
          g.arc(px, top + rowH / 2 - 1, 0.8, 0, 7);
          g.fill();
        }
        if (rand() < 0.6) skylight(g, hx + 14, top + rowH * (rand() < 0.5 ? 0.18 : 0.64), 6, 7, rand() < 0.45);
      }
    }
  } else if (st.kind === 'tin') {
    g.fillStyle = st.a;
    g.fillRect(rx, ry, rw, rh);
    for (let xx = rx; xx < rx + rw; xx += 4) {
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.fillRect(xx, ry, 1, rh);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(xx + 2, ry, 1, rh);
    }
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let yy = ry + 38; yy < ry + rh; yy += 40) g.fillRect(rx, yy, rw, 1);
    for (let yy = ry + 14; yy < ry + rh - 18; yy += 40) skylight(g, rx + rw * 0.62, yy, 14, 8, true);
    // Rust.
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(150, 82, 46, 0.16)';
      g.fillRect(rx + Math.floor((rand() * rw) / 4) * 4, ry + rand() * rh, 3, 8 + rand() * 22);
    }
  } else {
    g.fillStyle = st.a;
    g.fillRect(rx, ry, rw, rh);
    for (let i = 0; i < rw * rh * 0.02; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      g.fillRect(rx + rand() * rw, ry + rand() * rh, 1.2, 1.2);
    }
    g.strokeStyle = 'rgba(0,0,0,0.2)';
    g.lineWidth = 0.8;
    for (let yy = ry + 22; yy < ry + rh; yy += 26) {
      g.beginPath();
      g.moveTo(rx, yy);
      g.lineTo(rx + rw, yy);
      g.stroke();
    }
    // Vents, a duct, roof lanterns.
    for (let i = 0; i < Math.max(2, (rw * rh) / 3600); i++) {
      const vx = rx + 8 + rand() * Math.max(1, rw - 26);
      const vy = ry + 8 + rand() * Math.max(1, rh - 24);
      if (rand() < 0.45) skylight(g, vx, vy, 13, 9, rand() < 0.7);
      else {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(vx + 2, vy + 2, 9, 8);
        g.fillStyle = '#8b9794';
        g.fillRect(vx, vy, 9, 8);
        g.fillStyle = '#56615f';
        g.beginPath();
        g.arc(vx + 4.5, vy + 4, 2.6, 0, 7);
        g.fill();
      }
    }
  }
  if (st.letters) {
    g.save();
    const tall = h > w * 1.4;
    g.translate(x + w / 2 - (tall ? 12 : 0), y + h / 2 + (tall ? 0 : 2));
    if (tall) g.rotate(-Math.PI / 2);
    g.font = `800 ${st.letters.length > 8 ? 17 : 26}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(244, 236, 212, 0.62)';
    g.fillText(st.letters, 0, 0);
    g.restore();
  }
  g.restore();
}

function skylight(g: G, x: number, y: number, w: number, h: number, lit: boolean): void {
  g.fillStyle = '#1b2528';
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = lit ? '#ffe2a6' : '#2c3d44';
  g.fillRect(x, y, w, h);
  g.fillStyle = lit ? 'rgba(120,70,20,0.5)' : 'rgba(0,0,0,0.35)';
  g.fillRect(x + w / 2 - 0.4, y, 0.8, h);
  g.fillRect(x, y + h / 2 - 0.4, w, 0.8);
}

// ---------------------------------------------------------------- furniture

/** Planters, bins and crates against the walls: close enough in that nobody walks through them. */
function furniture(g: G, map: StreetMap, at: (x: number, y: number) => number, rand: () => number): void {
  for (let ty = 1; ty < map.h; ty++) {
    for (let tx = 1; tx < map.w - 1; tx++) {
      if (at(tx, ty) !== Surface.Pavement || rand() > 0.09) continue;
      const wallN = at(tx, ty - 1) === Surface.Building;
      const wallS = at(tx, ty + 1) === Surface.Building;
      if (!wallN && !wallS) continue;
      const x = tx * TILE + 3 + rand() * 6;
      const y = wallN ? ty * TILE + 3 : (ty + 1) * TILE - 4;
      const kind = rand();
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(x - 2.5, y - 1.5, 8, 6);
      if (kind < 0.45) {
        g.fillStyle = '#6b4a38';
        g.fillRect(x - 4, y - 2.5, 9, 5);
        for (let i = 0; i < 5; i++) {
          g.fillStyle = ['#5d8a55', '#4a7447', '#7aa65f'][i % 3];
          g.beginPath();
          g.arc(x - 3 + i * 1.8, y - 1 + (i % 2) * 1.6, 2, 0, 7);
          g.fill();
        }
      } else if (kind < 0.75) {
        g.fillStyle = rand() < 0.5 ? '#3f5d46' : '#4d565c';
        roundRect(g, x - 3, y - 2.5, 6, 5.5, 1);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(x - 3, y - 2.5, 6, 1.2);
      } else {
        g.fillStyle = '#9a7347';
        g.fillRect(x - 4, y - 2.5, 6, 5);
        g.fillStyle = '#7b5a36';
        g.fillRect(x + 1.5, y - 1.5, 5, 4.5);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(x - 4, y - 0.4, 6, 0.8);
      }
    }
  }
}

interface Puddle {
  x: number;
  y: number;
  r: number;
}

function puddles(g: G, map: StreetMap, at: (x: number, y: number) => number, rand: () => number): Puddle[] {
  const out: Puddle[] = [];
  for (let i = 0; i < 190; i++) {
    const x = rand() * map.w * TILE;
    const y = rand() * map.h * TILE;
    const r = 5 + rand() * 11;
    const fits = [[0, 0], [r, 0], [-r, 0], [0, r * 0.6], [0, -r * 0.6]].every(([dx, dy]) => {
      const s = at(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE));
      return s === Surface.Road || s === Surface.Yard;
    });
    if (!fits) continue;
    out.push({ x, y, r });
    // An uneven pool with a soft edge, a dark lip and one pale streak of sky.
    const blob = (k: number) => {
      g.beginPath();
      for (let a = 0; a <= 16; a++) {
        const t = (a / 16) * Math.PI * 2;
        const wob = 1 + 0.16 * Math.sin(t * 3 + i) + 0.1 * Math.sin(t * 5 + i * 2);
        g.lineTo(x + Math.cos(t) * r * k * wob, y + Math.sin(t) * r * 0.58 * k * wob);
      }
      g.closePath();
    };
    g.fillStyle = 'rgba(10, 18, 24, 0.22)';
    blob(1.08);
    g.fill();
    g.fillStyle = 'rgba(104, 138, 158, 0.2)';
    blob(1);
    g.fill();
    g.fillStyle = 'rgba(150, 185, 205, 0.13)';
    blob(0.68);
    g.fill();
    g.fillStyle = 'rgba(225, 240, 250, 0.16)';
    g.fillRect(x - r * 0.5, y - r * 0.2, r * 0.7, 0.8);
    g.fillRect(x - r * 0.2, y - r * 0.02, r * 0.5, 0.6);
  }
  return out;
}

// ------------------------------------------------------------------- lights

/** Shopfronts and windows along every wall that faces a street, each spilling its colour out. */
function frontages(
  g: G,
  map: StreetMap,
  at: (x: number, y: number) => number,
  walkable: (s: number) => boolean,
  rand: () => number,
): void {
  const reserved = [
    { x: SHOPS.tailor.at.x, y: 416 },
    { x: SHOPS.chips.at.x, y: 176 },
    { x: SHOPS.paint.at.x, y: 608 },
    { x: 672, y: 184 },
    { x: 344, y: 560 },
  ];
  const near = (x: number, y: number) => reserved.some((r) => Math.abs(r.x - x) < 34 && Math.abs(r.y - y) < 20);
  const spill = (x: number, y: number, len: number, dir: 1 | -1, vertical: boolean, colour: string, strength: number) => {
    // The lit glass itself, then light fanning out across the wet stone.
    g.fillStyle = hexA(colour, 0.9);
    if (vertical) g.fillRect(dir === 1 ? x - 2.6 : x, y, 2.6, len);
    else g.fillRect(x, dir === 1 ? y - 2.6 : y, len, 2.6);
    const reach = 34;
    const grad = vertical ? g.createLinearGradient(x, 0, x + dir * reach, 0) : g.createLinearGradient(0, y, 0, y + dir * reach);
    grad.addColorStop(0, hexA(colour, 0.34 * strength));
    grad.addColorStop(0.5, hexA(colour, 0.1 * strength));
    grad.addColorStop(1, hexA(colour, 0));
    g.fillStyle = grad;
    g.beginPath();
    if (vertical) {
      g.moveTo(x, y);
      g.lineTo(x, y + len);
      g.lineTo(x + dir * reach, y + len + 14);
      g.lineTo(x + dir * reach, y - 14);
    } else {
      g.moveTo(x, y);
      g.lineTo(x + len, y);
      g.lineTo(x + len + 14, y + dir * reach);
      g.lineTo(x - 14, y + dir * reach);
    }
    g.fill();
  };
  const run = (vertical: boolean, dir: 1 | -1) => {
    const outer = vertical ? map.w : map.h;
    const inner = vertical ? map.h : map.w;
    for (let a = 0; a < outer; a++) {
      let b = 0;
      while (b < inner) {
        const tx = vertical ? a : b;
        const ty = vertical ? b : a;
        const face = at(tx, ty) === Surface.Building && walkable(at(vertical ? tx + dir : tx, vertical ? ty : ty + dir));
        if (!face) {
          b++;
          continue;
        }
        const lit = rand() < (vertical ? 0.24 : 0.42);
        const len = 1 + Math.floor(rand() * 2);
        const edge = (dir === 1 ? (vertical ? tx : ty) + 1 : vertical ? tx : ty) * TILE;
        const along = b * TILE + 3;
        const x = vertical ? edge : along;
        const y = vertical ? along : edge;
        if (lit && !near(x + (vertical ? 0 : 8), y)) {
          const cool = rand() < 0.22;
          const colour = cool ? COOL[Math.floor(rand() * COOL.length)] : WARM[Math.floor(rand() * WARM.length)];
          spill(x, y, Math.min(len, inner - b) * TILE - 8, dir, vertical, colour, vertical ? 0.7 : 1);
        }
        b += len + (rand() < 0.5 ? 1 : 0);
      }
    }
  };
  run(false, 1);
  run(false, -1);
  run(true, 1);
  run(true, -1);
}

function lamps(g: G, map: StreetMap, at: (x: number, y: number) => number, pools: Puddle[]): void {
  for (const lamp of map.props) {
    if (lamp.kind !== 'lamp') continue;
    glow(g, lamp.x, lamp.y, 74, '#ff9d3c', 0.42);
    glow(g, lamp.x, lamp.y, 24, '#ffdf9e', 0.38);
    // Its reflection: a long smear on the wet road or the river, towards the viewer.
    for (const dir of [1, -1]) {
      const y0 = lamp.y + dir * 30;
      const s = at(Math.floor(lamp.x / TILE), Math.floor((y0 + dir * 14) / TILE));
      if (s !== Surface.Road && s !== Surface.Water) continue;
      const len = s === Surface.Water ? 78 : 58;
      const cy = y0 + dir * len * 0.42;
      g.save();
      g.translate(lamp.x, cy);
      g.scale(0.17, 1);
      glow(g, 0, 0, len * 0.62, '#ffb052', s === Surface.Water ? 0.5 : 0.36);
      g.restore();
      // Broken by ripples.
      g.fillStyle = 'rgba(255, 205, 140, 0.16)';
      for (let i = 4; i < len; i += 7) {
        const w = 5 + 3 * Math.abs(Math.sin(i + lamp.x));
        g.fillRect(lamp.x - w / 2 + Math.sin(i * 1.3) * 1.5, y0 + dir * i, w, 0.9);
      }
    }
    for (const p of pools) {
      const d = Math.hypot(p.x - lamp.x, p.y - lamp.y);
      if (d > 110) continue;
      glow(g, p.x, p.y, p.r * 0.9, '#ffb45e', 0.5 * (1 - d / 120));
    }
  }
  // The moon on the river.
  for (let i = 0; i < 46; i++) {
    const y = map.region.y + 6 + i * 2.6;
    const w = 5 + Math.abs(Math.sin(i * 1.7)) * 26;
    g.fillStyle = `rgba(190, 220, 240, ${0.05 + 0.07 * Math.abs(Math.sin(i * 2.3))})`;
    g.fillRect(560 + Math.sin(i * 0.8) * 9 - w / 2, y, w, 1.1);
  }
}

function posts(g: G, map: StreetMap): void {
  for (const prop of map.props) {
    if (prop.kind === 'lamp') {
      g.fillStyle = '#0d1112';
      g.beginPath();
      g.arc(prop.x, prop.y, prop.r, 0, 7);
      g.fill();
      g.fillStyle = '#ffd489';
      g.beginPath();
      g.arc(prop.x, prop.y, 1.9, 0, 7);
      g.fill();
      g.fillStyle = '#fff6df';
      g.beginPath();
      g.arc(prop.x, prop.y, 0.9, 0, 7);
      g.fill();
    } else {
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.beginPath();
      g.arc(prop.x + 1, prop.y + 1.4, prop.r, 0, 7);
      g.fill();
      g.fillStyle = '#2b3236';
      g.beginPath();
      g.arc(prop.x, prop.y, prop.r, 0, 7);
      g.fill();
      g.fillStyle = '#d8d2bb';
      g.beginPath();
      g.arc(prop.x, prop.y, prop.r * 0.45, 0, 7);
      g.fill();
    }
  }
}

// --------------------------------------------------------------- landmarks

function landmarks(g: G, map: StreetMap): void {
  const awning = (x: number, y: number, w: number, a: string, b: string, drop = 6) => {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x + 1, y + 2, w, drop + 1);
    for (let i = 0; i < w; i += 6) {
      g.fillStyle = (i / 6) % 2 ? a : b;
      g.fillRect(x + i, y, Math.min(6, w - i), drop);
    }
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(x, y + drop - 1.4, w, 1.4);
  };
  const sign = (text: string, x: number, y: number, bg: string, fg: string, size = 7) => {
    g.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    const w = g.measureText(text).width + 7;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(x - w / 2 + 1, y - size / 2 - 0.5, w, size + 3);
    g.fillStyle = bg;
    g.fillRect(x - w / 2, y - size / 2 - 1.5, w, size + 3);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + 0.4);
  };

  // Ticket office: awning on the lay-by side, and the marked bay in front.
  awning(18 * TILE + 4, 35 * TILE - 4, 7 * TILE - 8, PALETTE.cream, '#2f7f7a');
  g.strokeStyle = 'rgba(242, 201, 76, 0.45)';
  g.lineWidth = 1;
  g.setLineDash([4, 3]);
  g.strokeRect(17 * TILE + 1, 33 * TILE + 1, 9 * TILE - 2, TILE - 2);
  g.setLineDash([]);
  {
    const m = map.machine;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(m.x - 5, m.y - 3, 13, 10);
    g.fillStyle = '#4f7478';
    roundRect(g, m.x - 6, m.y - 5, 12, 9, 1.5);
    g.fill();
    g.fillStyle = '#ffe9b0';
    g.fillRect(m.x - 4, m.y - 3.5, 8, 2.5);
    g.fillStyle = '#11201f';
    g.fillRect(m.x - 1.5, m.y + 1, 3, 1.5);
  }

  // Depot: a lit doorway, the forecourt box and the van bay.
  g.fillStyle = '#ffce7d';
  g.fillRect(5 * TILE - 3, 36 * TILE, 3, 22);
  glow(g, 5 * TILE + 2, 36 * TILE + 11, 30, '#ffb45e', 0.4);
  g.strokeStyle = 'rgba(242, 201, 76, 0.4)';
  g.lineWidth = 1.2;
  g.strokeRect(1 * TILE + 4, 39 * TILE + 4, 6 * TILE - 8, 6 * TILE - 8);
  {
    const b = map.bay.rect;
    g.strokeStyle = PALETTE.bay;
    g.lineWidth = 1.5;
    g.setLineDash([5, 3]);
    g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    g.setLineDash([]);
    g.save();
    g.translate(b.x + b.w / 2, b.y + b.h / 2);
    g.rotate(-Math.PI / 2);
    g.fillStyle = 'rgba(242, 201, 76, 0.7)';
    g.font = '800 12px "Barlow Condensed", "Arial Narrow", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BAY', 0, 0);
    g.restore();
  }

  // Quay: the ferry ramp, mooring posts, coiled rope, stacked crates.
  g.fillStyle = '#4d5652';
  g.fillRect(5 * TILE, -1.5 * TILE, 4 * TILE, 3 * TILE);
  g.fillStyle = '#69736d';
  for (let y = -1.5 * TILE; y < 1.5 * TILE; y += 4) g.fillRect(5 * TILE, y, 4 * TILE, 1.2);
  for (const x of [11, 14, 17]) {
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.arc(x * TILE + 1, 1.2 * TILE + 1.5, 3, 0, 7);
    g.fill();
    g.fillStyle = '#22282a';
    g.beginPath();
    g.arc(x * TILE, 1.2 * TILE, 3, 0, 7);
    g.fill();
    g.fillStyle = '#59646a';
    g.beginPath();
    g.arc(x * TILE - 0.6, 1.2 * TILE - 0.6, 1.3, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#a98a5a';
  g.lineWidth = 1.1;
  for (let r = 1.6; r < 5; r += 1.3) {
    g.beginPath();
    g.arc(12.6 * TILE, 1.5 * TILE, r, 0, 7);
    g.stroke();
  }

  // Phone box, glowing from inside.
  {
    const p = map.phone;
    glow(g, p.x, p.y, 34, '#ffdf9e', 0.34);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(p.x - p.half + 2, p.y - p.half + 2, p.half * 2, p.half * 2);
    g.fillStyle = PALETTE.red;
    roundRect(g, p.x - p.half, p.y - p.half, p.half * 2, p.half * 2, 1.5);
    g.fill();
    g.fillStyle = '#e8584a';
    g.fillRect(p.x - p.half + 1, p.y - p.half + 1, p.half * 2 - 2, 1.4);
    g.fillStyle = '#97241c';
    roundRect(g, p.x - p.half + 2.6, p.y - p.half + 2.6, p.half * 2 - 5.2, p.half * 2 - 5.2, 1);
    g.fill();
    g.fillStyle = '#fff1cf';
    g.fillRect(p.x - p.half + 1, p.y + p.half - 2.4, p.half * 2 - 2, 1.5);
  }

  // The council warning post, the bell hatch, the yard cabinet, the warning lamp, the post box.
  {
    const post = PLACES.oldPost;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(post.x - 2, post.y - 9, 7, 7);
    g.fillStyle = '#6f7c71';
    g.fillRect(post.x - 3, post.y - 10, 6, 6);
    g.fillStyle = '#d4ccb2';
    g.fillRect(post.x - 2, post.y - 9, 4, 2);

    const hatch = PLACES.nellHatch;
    g.fillStyle = '#3a3028';
    g.fillRect(hatch.x - 6, hatch.y - 14, 12, 8);
    g.strokeStyle = '#8a7457';
    g.lineWidth = 1;
    g.strokeRect(hatch.x - 6, hatch.y - 14, 12, 8);
    g.fillStyle = '#c7a86d';
    g.fillRect(hatch.x - 1, hatch.y - 11, 2, 2);

    const cab = PLACES.cabinet;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(cab.x - 5, cab.y - 5, 13, 10);
    g.fillStyle = '#4f7a5a';
    roundRect(g, cab.x - 7, cab.y - 7, 13, 10, 1.5);
    g.fill();
    g.fillStyle = '#efe4c8';
    g.fillRect(cab.x - 5, cab.y - 5, 9, 1.5);

    const lamp = PLACES.viewpoint;
    g.fillStyle = '#15191a';
    g.beginPath();
    g.arc(lamp.x, lamp.y - 14, 4, 0, 7);
    g.fill();
    g.fillStyle = '#6b2a24';
    g.beginPath();
    g.arc(lamp.x, lamp.y - 14, 2.4, 0, 7);
    g.fill();

    const box = PLACES.postBox;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.arc(box.x + 1.5, box.y - 6, 5, 0, 7);
    g.fill();
    g.fillStyle = PALETTE.red;
    g.beginPath();
    g.arc(box.x, box.y - 8, 5, 0, 7);
    g.fill();
    g.fillStyle = '#e8584a';
    g.beginPath();
    g.arc(box.x - 1, box.y - 9, 2.4, 0, 7);
    g.fill();
    g.fillStyle = '#1a1010';
    g.fillRect(box.x - 2.5, box.y - 7, 5, 1.2);
  }

  // Shops you can use: brighter glass, an awning and a painted sign each.
  const shop = (x: number, y: number, dir: 1 | -1, w: number, glass: string, a: string, name: string, bg: string, fg: string) => {
    glow(g, x, y + dir * 10, 46, glass, 0.5);
    g.fillStyle = glass;
    g.fillRect(x - w / 2, dir === 1 ? y - 5 : y, w, 5);
    g.fillStyle = 'rgba(60,30,10,0.35)';
    for (let i = -w / 2 + 7; i < w / 2; i += 7) g.fillRect(x + i, dir === 1 ? y - 5 : y, 0.9, 5);
    awning(x - w / 2 - 2, dir === 1 ? y - 1 : y - 5, w + 4, a, PALETTE.cream);
    sign(name, x, y - dir * 13, bg, fg, 8);
  };
  shop(SHOPS.tailor.at.x, 416, 1, 34, '#ffdf9e', '#7d4470', 'SECOND THREAD', '#4a2a44', '#f6e3c0');
  shop(SHOPS.chips.at.x, 176, -1, 38, '#fff0b8', '#2f7f7a', 'THE FRY LIGHT', '#12353a', '#ffd76e');
  {
    const p = SHOPS.paint.at;
    g.fillStyle = '#525c62';
    g.fillRect(p.x - 40, 600, 80, 8);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (let i = 601; i < 608; i += 2) g.fillRect(p.x - 40, i, 80, 0.7);
    g.fillStyle = '#ffdf9e';
    g.fillRect(p.x - 40, 598, 80, 2);
    glow(g, p.x, 594, 52, '#ffcf7a', 0.34);
    g.strokeStyle = 'rgba(255, 233, 168, 0.6)';
    g.lineWidth = 1.2;
    g.setLineDash([3, 2]);
    g.strokeRect(p.x - 20, p.y - 12, 40, 22);
    g.setLineDash([]);
    // Paint drips, because Gaz.
    for (const [dx, dy, col] of [[-33, -8, '#c8372d'], [-29, 4, '#3a8f88'], [31, -4, '#f0a640'], [34, 6, '#b98fcf'], [-35, 9, '#6f9a5e']] as const) {
      g.fillStyle = hexA(col, 0.75);
      g.beginPath();
      g.arc(p.x + dx, p.y + dy, 2.4, 0, 7);
      g.arc(p.x + dx + 3, p.y + dy + 2, 1.2, 0, 7);
      g.fill();
    }
  }
}

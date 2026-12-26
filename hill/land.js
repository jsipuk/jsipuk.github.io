/* land.js — grows an island: noise, uplift, rivers cutting down, then the sea comes up and drowns the valleys.
   Also finds the things people would bother to name. */
(function (G) {
'use strict';
const W = 320, H = 240, N = W * H;
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], DL = [1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2, 1, Math.SQRT2];

function noise(rand) {
  const perm = new Uint8Array(512), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const g = (h, x, y) => { const a = h * 0.0245436926; return Math.cos(a) * x + Math.sin(a) * y; };
  const n2 = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, s = t => t * t * t * (t * (t * 6 - 15) + 10), A = (i, j) => perm[perm[(X + i) & 255] + ((Y + j) & 255)]; const a = g(A(0, 0), u, v), b = g(A(1, 0), u - 1, v), c = g(A(0, 1), u, v - 1), d = g(A(1, 1), u - 1, v - 1), U = s(u), Vv = s(v); return (a + (b - a) * U + (c + (d - c) * U - a - (b - a) * U) * Vv) * 1.5; };
  n2.fbm = (x, y, o = 5, gain = .5) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < o; i++) { s += a * n2(x * f + i * 17.3, y * f - i * 9.1); t += a; a *= gain; f *= 2.03; } return s / t; };
  return n2;
}

// binary heap keyed on a float array
function heap(key) {
  const a = []; return {
    get size() { return a.length; },
    push(v) { let i = a.length; a.push(v); while (i) { const p = (i - 1) >> 1; if (key[a[p]] <= key[v]) break; a[i] = a[p]; i = p; } a[i] = v; },
    pop() { const top = a[0], v = a.pop(); if (a.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && key[a[c + 1]] < key[a[c]]) c++; if (key[a[c]] >= key[v]) break; a[i] = a[c]; i = c; } a[i] = v; } return top; } };
}

// priority flood: every land cell gets a downhill neighbour that leads to the sea
function route(h, sea, recv, order) {
  const f = new Float32Array(h), done = new Uint8Array(N), q = heap(f); let n = 0;
  for (let i = 0; i < N; i++) if (sea[i]) { done[i] = 1; recv[i] = i; const x = i % W, y = i / W | 0; for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a >= 0 && b >= 0 && a < W && b < H && !sea[b * W + a]) { q.push(i); break; } } }
  while (q.size) {
    const i = q.pop(); if (!sea[i]) order[n++] = i;
    const x = i % W, y = i / W | 0;
    for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (done[j]) continue; done[j] = 1; recv[j] = i; if (f[j] <= f[i]) f[j] = f[i] + 1e-4; q.push(j); }
  }
  // steepest descent on the filled surface
  for (let k = 0; k < n; k++) { const i = order[k], x = i % W, y = i / W | 0; let best = 0, r = recv[i]; for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a, s = (f[i] - f[j]) / DL[d]; if (s > best) { best = s; r = j; } } recv[i] = r; }
  // order by filled height
  const ord = order.subarray(0, n); ord.sort((a, b) => f[a] - f[b]);
  return { n, f };
}

function* growing(seed) { // yields after each round of erosion so the page can show it happening
  const R = G.Sounds.rng(seed + ':land'), n2 = noise(R);
  const h = new Float32Array(N), sea = new Uint8Array(N), up = new Float32Array(N);
  const ang = R.range(-.6, .6), ox = R.range(-.06, .06), oy = R.range(-.04, .04), stretch = R.range(1.02, 1.3), hook = R.range(-.5, .5);
  const ridgeA = R.range(0, Math.PI);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let u = (x / W - .5 - ox) * 2 * (W / H), v = (y / H - .5 - oy) * 2;
    const wx = n2.fbm(u * 1.1 + 4, v * 1.1, 4) * .55, wy = n2.fbm(u * 1.1 - 7, v * 1.1 + 3, 4) * .55;
    const c = Math.cos(ang), s = Math.sin(ang); let a = (u + wx) * c + (v + wy) * s, b = -(u + wx) * s + (v + wy) * c; b += hook * a * a * .35;
    const r = Math.sqrt((a / stretch) ** 2 + (b * 1.28) ** 2);
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    const m = 1.02 - r + n2.fbm(u * 3.1, v * 3.1 + 20, 4) * .42 - (edge < 16 ? (16 - edge) / 16 * 1.4 : 0);
    sea[i] = m > .1 ? 0 : 1;
    const rid = 1 - Math.abs(n2.fbm((u * Math.cos(ridgeA) + v * Math.sin(ridgeA)) * 1.5 + 9, (-u * Math.sin(ridgeA) + v * Math.cos(ridgeA)) * .8, 3)) * 3.2;
    up[i] = sea[i] ? 0 : Math.min(1, Math.max(0, m - .05) * 1.5) * (.14 + 1.15 * Math.max(0, rid) ** 1.6 + .3 * Math.max(0, n2.fbm(u * 2.4 + 31, v * 2.4, 3) + .1));
    h[i] = sea[i] ? 0 : .02 + .05 * m + .02 * n2(u * 9, v * 9);
  }
  const recv = new Int32Array(N), order = new Int32Array(N), area = new Float32Array(N);
  const K = .115, dt = 1;
  for (let it = 0; it < 26; it++) {
    const { n } = route(h, sea, recv, order);
    area.fill(0); for (let k = n - 1; k >= 0; k--) { const i = order[k]; area[i] += 1; area[recv[i]] += area[i]; }
    for (let k = 0; k < n; k++) { const i = order[k], r = recv[i]; if (r === i) continue; const dx = Math.abs(i % W - r % W), dy = Math.abs((i / W | 0) - (r / W | 0)), L = dx && dy ? Math.SQRT2 : 1; const F = K * Math.pow(area[i], .48) * dt / L; h[i] = (h[i] + up[i] * dt * .1 + F * h[r]) / (1 + F); }
    if (it % 3 === 0) yield { h, sea, step: it / 26 };
    // soil creep
    if (it % 2) { const g = new Float32Array(h); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!sea[i]) h[i] = g[i] + .10 * (g[i - 1] + g[i + 1] + g[i - W] + g[i + W] - 4 * g[i]); } }
  }
  let mx = 0; for (let i = 0; i < N; i++) if (h[i] > mx) mx = h[i];
  // drown it a little
  const rise = R.range(.035, .055) * mx; for (let i = 0; i < N; i++) { h[i] = sea[i] ? -.02 * mx - rise : h[i] - rise; }
  for (let i = 0; i < N; i++) sea[i] = h[i] <= 0 ? 1 : 0;
  // label land; drop specks, keep the main island and the offshore ones
  const comp = new Int32Array(N).fill(-1), comps = [];
  for (let i = 0; i < N; i++) if (!sea[i] && comp[i] < 0) { const c = comps.length, st = [i], cells = []; comp[i] = c; while (st.length) { const k = st.pop(); cells.push(k); const x = k % W, y = k / W | 0; for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (!sea[j] && comp[j] < 0) { comp[j] = c; st.push(j); } } } comps.push(cells); }
  comps.sort((a, b) => b.length - a.length);
  const isles = []; comps.forEach((c, k) => { if (k && (c.length < 14 || isles.length >= 7)) c.forEach(i => { sea[i] = 1; h[i] = -.01 * mx; }); else if (k) isles.push(c); });
  const main = comps[0];
  // smooth sea floor for a softer shoreline curve
  for (let p = 0; p < 2; p++) { const g = new Float32Array(h); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; h[i] = g[i] * .6 + .1 * (g[i - 1] + g[i + 1] + g[i - W] + g[i + W]); } }
  for (let i = 0; i < N; i++) { sea[i] = h[i] <= 0 ? 1 : 0; h[i] /= mx; }

  // rivers on the finished land
  const { n, f } = route(h, sea, recv, order);
  area.fill(0); for (let k = n - 1; k >= 0; k--) { const i = order[k]; area[i] += 1; area[recv[i]] += area[i]; }

  return { seed, W, H, N, h, sea, recv, area, order, n, main, isles, R, n2, mx };
}

function grow(seed) { const g = growing(seed); let r; do r = g.next(); while (!r.done); return r.value; }

/* ---------- find the nameable things ---------- */
const xy = i => [i % W, i / W | 0];
const d2 = (a, b) => { const [x, y] = xy(a), [u, v] = xy(b); return Math.hypot(x - u, y - v); };

function survey(L) {
  const { h, sea, recv, area, order, n, main, isles, R, n2 } = L;
  const mainSet = new Uint8Array(N); main.forEach(i => { if (!sea[i]) mainSet[i] = 1; });
  const feats = [];
  const add = (o) => { o.id = feats.length; feats.push(o); return o; };

  // coast distance (land and sea sides)
  const cd = new Float32Array(N).fill(999); { let q = []; for (let i = 0; i < N; i++) { const [x, y] = xy(i); if (x && y && x < W - 1 && y < H - 1 && sea[i] !== sea[i + 1] | sea[i] !== sea[i + W] | sea[i] !== sea[i - 1] | sea[i] !== sea[i - W]) { cd[i] = 0; q.push(i); } } let k = 0; while (k < q.length) { const i = q[k++], [x, y] = xy(i); for (let d = 0; d < 8; d++) { const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (cd[j] > cd[i] + DL[d] + .01) { cd[j] = cd[i] + DL[d]; q.push(j); } } } }

  /* rivers: from each mouth, follow the biggest branch up; then tributaries */
  const up = Array.from({ length: 0 }), kids = new Map();
  for (let k = 0; k < n; k++) { const i = order[k]; if (area[i] > 26) { const r = recv[i]; if (!kids.has(r)) kids.set(r, []); kids.get(r).push(i); } }
  const mouths = []; for (let k = 0; k < n; k++) { const i = order[k]; if (sea[recv[i]] && area[i] > 180) mouths.push(i); }
  mouths.sort((a, b) => area[b] - area[a]);
  const rivers = [], onRiver = new Int32Array(N).fill(-1);
  const trace = (start, parent) => { const path = [start]; let i = start; for (;;) { const ks = (kids.get(i) || []).filter(j => onRiver[j] < 0).sort((a, b) => area[b] - area[a]); if (!ks.length) break; i = ks[0]; path.push(i); } path.reverse(); return { path, mouth: start, area: area[start], parent }; };
  for (const m of mouths) { if (rivers.length > 26) break; const r = trace(m, null); if (r.path.length < 14) continue; r.idx = rivers.length; r.path.forEach(i => onRiver[i] = r.idx); rivers.push(r); }
  for (let ri = 0; ri < rivers.length && rivers.length < 40; ri++) { const r = rivers[ri]; for (const c of r.path) for (const k of (kids.get(c) || [])) if (onRiver[k] < 0 && area[k] > 170) { const t = trace(k, r.idx); if (t.path.length < 13) continue; t.idx = rivers.length; t.path.forEach(i => onRiver[i] = t.idx); t.join = c; rivers.push(t); } }
  rivers.sort((a, b) => b.area - a.area); const remap = new Map(rivers.map((r, k) => [r.idx, k]));
  for (let i = 0; i < N; i++) if (onRiver[i] >= 0) onRiver[i] = remap.get(onRiver[i]);
  rivers.forEach((r, k) => { r.idx = k; if (r.parent != null) r.parent = remap.get(r.parent); });

  /* lakes: dam two or three valley cells */
  const lake = new Int32Array(N).fill(-1); const lakes = [];
  for (let tries = 0; tries < 60 && lakes.length < 3; tries++) {
    const r = R.pick(rivers); const c = r.path[Math.floor(r.path.length * R.range(.3, .85))];
    if (!c || h[c] < .03 || cd[c] < 9 || lakes.some(l => d2(l.at, c) < 45)) continue;
    const lvl = h[c] + R.range(.016, .04), cells = [], st = [c], seen = new Set([c]); let bad = false;
    while (st.length) { const i = st.pop(); cells.push(i); if (cells.length > 230) { bad = true; break; } const [x, y] = xy(i); for (let d = 0; d < 8; d++) { const j = (y + DY[d]) * W + x + DX[d]; if (seen.has(j) || sea[j] || h[j] >= lvl || (d2(j, c) < 5 && area[j] > area[c])) continue; if (recv[c] === j) continue; seen.add(j); st.push(j); } }
    if (bad || cells.length < 26) continue;
    cells.forEach(i => { lake[i] = lakes.length; h[i] = lvl - .002; }); lakes.push({ at: c, cells, lvl });
  }

  /* peaks */
  const pk = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (sea[i] || h[i] < .12) continue; let top = true; for (let a = -2; a <= 2 && top; a++) for (let b = -2; b <= 2; b++) if (h[i + a * W + b] > h[i]) { top = false; break; } if (top) pk.push(i); }
  // local prominence: drop to the lowest ring around it
  const prom = i => { const [x, y] = xy(i); let s = 0, c = 0; for (let a = 0; a < 24; a++) { const X = Math.round(x + Math.cos(a / 24 * 6.283) * 8), Y = Math.round(y + Math.sin(a / 24 * 6.283) * 8); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; s += Math.max(0, h[Y * W + X]); c++; } return h[i] - s / c; };
  const peaks = []; pk.map(i => [i, h[i] * .6 + prom(i) * 2.2]).sort((a, b) => b[1] - a[1]).forEach(([i]) => { if (peaks.length < 17 && peaks.every(p => d2(p, i) > 19)) peaks.push(i); });

  /* headlands and bays: how much sea is around you */
  const frac = (i, r) => { const [x, y] = xy(i); let s = 0, c = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (a * a + b * b > r * r) continue; const X = x + a, Y = y + b; c++; if (X < 0 || Y < 0 || X >= W || Y >= H || sea[Y * W + X]) s++; } return s / c; };
  const hd = [], by = []; for (let i = 0; i < N; i++) { if (cd[i] > 1.5) continue; const [x, y] = xy(i); if (x < 12 || y < 12 || x > W - 13 || y > H - 13) continue; if (!sea[i] && mainSet[i]) { const f = frac(i, 11); if (f > .7) hd.push([i, f]); } else if (sea[i]) { const f = 1 - frac(i, 10); if (f > .6) by.push([i, f]); } }
  hd.sort((a, b) => b[1] - a[1]); by.sort((a, b) => b[1] - a[1]);
  const heads = [], bays = []; hd.forEach(([i]) => { if (heads.length < 9 && heads.every(p => d2(p, i) > 26)) heads.push(i); });
  by.forEach(([i]) => { if (bays.length < 8 && bays.every(p => d2(p, i) > 26)) bays.push(i); });

  /* woods and marsh */
  const wood = new Uint8Array(N), marsh = new Uint8Array(N);
  const slope = i => Math.hypot(h[i + 1] - h[i - 1], h[i + W] - h[i - W]);
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (sea[i] || lake[i] >= 0) continue; const v = n2.fbm(x / 34 + 50, y / 34, 4); if (v > .13 && h[i] < .55 && h[i] > .02 && cd[i] > 2.5) wood[i] = 1; if (h[i] < .075 && slope(i) < .02 && n2.fbm(x / 26, y / 26 + 80, 3) > .1 && cd[i] > 1.5) { marsh[i] = 1; wood[i] = 0; } }
  const blobs = (mask, min) => { const seen = new Uint8Array(N), out = []; for (let i = 0; i < N; i++) if (mask[i] && !seen[i]) { const st = [i], cells = []; seen[i] = 1; while (st.length) { const k = st.pop(); cells.push(k); for (const j of [k + 1, k - 1, k + W, k - W]) if (mask[j] && !seen[j]) { seen[j] = 1; st.push(j); } } if (cells.length >= min) out.push(cells); else cells.forEach(c => mask[c] = 0); } return out.sort((a, b) => b.length - a.length); };
  const centre = cells => { let sx = 0, sy = 0; cells.forEach(i => { sx += i % W; sy += i / W | 0; }); sx /= cells.length; sy /= cells.length; let b = cells[0], bd = 1e9; cells.forEach(i => { const d = Math.hypot(i % W - sx, (i / W | 0) - sy) - Math.min(4, cd[i]) * .6; if (d < bd) { bd = d; b = i; } }); return b; };
  const woods = blobs(wood, 40).slice(0, 7), marshes = blobs(marsh, 30).slice(0, 4);

  /* register features */
  const slopeWords = i => { const t = []; if (h[i] > .7) t.push('high', 'white', 'cold'); if (prom(i) < .12) t.push('round', 'long', 'green'); else t.push('stony', 'black', 'high'); return t; };
  const isle = add({ type: 'mainland', at: centre(main.filter(i => !sea[i])), rank: 0, tags: ['green', 'long', 'high'] });
  rivers.slice(0, 19).forEach((r, k) => { const len = r.path.length; add({ type: len > 34 ? 'river' : 'stream', at: r.path[Math.floor(len * .62)], path: r.path, mouth: r.mouth, area: r.area, riv: r.idx, parent: r.parent, rank: k < 5 ? 1 : k < 11 ? 2 : 3, tags: len > 60 ? ['long', 'big', 'black', 'crooked'] : ['cold', 'white', 'little', 'crooked', 'black', 'holy'] }); });
  peaks.forEach((p, k) => add({ type: h[p] > .62 ? 'mountain' : 'hill', at: p, height: h[p], rank: k < 5 ? 1 : k < 10 ? 2 : 3, tags: slopeWords(p) }));
  isles.filter(c => c.some(i => !sea[i])).forEach((c, k) => add({ type: 'island', at: centre(c.filter(i => !sea[i])), size: c.length, rank: c.length > 90 ? 1 : 2, tags: ['green', 'round', 'little', 'stony', 'long'] }));
  heads.forEach((p, k) => add({ type: 'head', at: p, rank: k < 4 ? 2 : 3, tags: ['long', 'red', 'black', 'stony', 'white', 'high'] }));
  bays.forEach((p, k) => add({ type: 'bay', at: p, rank: k < 4 ? 2 : 3, tags: ['big', 'round', 'salt', 'cold', 'white'] }));
  lakes.forEach(l => add({ type: 'lake', at: centre(l.cells), size: l.cells.length, rank: 2, tags: ['black', 'long', 'cold', 'holy'] }));
  woods.slice(0, 5).forEach((c, k) => add({ type: 'wood', at: centre(c), size: c.length, rank: k < 2 ? 2 : 3, tags: ['black', 'big', 'old', 'holy'] }));
  marshes.slice(0, 3).forEach((c, k) => add({ type: 'marsh', at: centre(c), size: c.length, rank: 3, tags: ['black', 'salt', 'big', 'cold'] }));

  /* settlement sites */
  const cand = []; for (let i = 0; i < N; i++) {
    if (sea[i] || lake[i] >= 0 || h[i] > .34 || marsh[i] || !mainSet[i]) continue; const [x, y] = xy(i); if (x < 8 || y < 8 || x > W - 9 || y > H - 9 || slope(i) > .06) continue;
    let s = n2(x * .9, y * .9) * .35 + R() * .5 - h[i] * 2.4 - slope(i) * 9; const near = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map(d => { const j = (y + DY[d]) * W + x + DX[d]; return area[j] > 150 ? 0 : 1; }));
    if (area[i] > 120) continue; // not in the water
    if (!near) { let a = 0; for (let d = 0; d < 8; d++) a = Math.max(a, area[(y + DY[d]) * W + x + DX[d]]); s += Math.min(1.5, a / 2200) + .5; if (cd[i] < 4) s += 1.2; }
    if (cd[i] < 2.5) s += .25; cand.push([i, s]);
  }
  cand.sort((a, b) => b[1] - a[1]); const sites = [];
  for (const gap of [21, 16, 12.5]) for (const [i] of cand) { if (sites.length >= 40) break; if (sites.every(p => d2(p, i) > gap)) sites.push(i); }
  sites.slice(0, 40).forEach((i, k) => {
    // what's nearby, for naming
    let riv = null, rb = 2.9; for (const f of feats) if (f.path) for (const c of f.path) { const d = d2(c, i); if (d < rb) { rb = d; riv = f; } }
    let hill = null, hb = 17; for (const f of feats) if (f.type === 'hill' || f.type === 'mountain') { const d = d2(f.at, i); if (d < hb) { hb = d; hill = f; } }
    const coast = cd[i] < 3, atMouth = riv && d2(riv.mouth, i) < 9 && !riv.parent && riv.parent !== 0;
    let nearWood = false, nearMarsh = false; const [x, y] = xy(i); for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const j = (y + b) * W + x + a; if (wood[j]) nearWood = true; if (marsh[j]) nearMarsh = true; }
    let bay = null; for (const f of feats) if (f.type === 'bay' && d2(f.at, i) < 14) bay = f;
    add({ type: k < 5 ? 'town' : k < 16 ? 'village' : 'farm', at: i, rank: k < 5 ? 1 : k < 16 ? 2 : 3, near: { riv: riv && riv.id, hill: hill && hill.id, bay: bay && bay.id, coast, atMouth: !!atMouth, wood: nearWood, marsh: nearMarsh }, tags: ['old', 'new', 'little', 'big', 'white', 'cold', 'broken'] });
  });
  Object.assign(L, { feats, rivers, lake, lakes, wood, marsh, cd, onRiver, mainSet, isle });
  return L;
}

/* ---------- how a people spreads: cheapest walk from a landing beach ---------- */
function spread(L, from, share, years, R) {
  const { h, sea, area, n2 } = L, cost = new Float32Array(N).fill(1e9), done = new Uint8Array(N), o = R.range(0, 200);
  const step = new Float32Array(N); for (let i = 0; i < N; i++) step[i] = sea[i] ? .55 : 1 + Math.max(0, h[i] - .1) * 7 + (n2((i % W) / 22 + o, (i / W | 0) / 22) > .2 ? 1.1 : 0) - (area[i] > 200 ? .35 : 0);
  const bins = []; const put = (i, c) => { const b = Math.floor(c * 2); (bins[b] = bins[b] || []).push(i); };
  from.forEach(f => { cost[f] = 0; put(f, 0); });
  for (let b = 0; b < bins.length; b++) { const q = bins[b]; if (!q) continue; for (let k = 0; k < q.length; k++) { const i = q[k]; if (done[i]) continue; done[i] = 1; const x = i % W, y = i / W | 0; for (let d = 0; d < 8; d++) { const X = x + DX[d], Y = y + DY[d]; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue; const j = Y * W + X; if (done[j]) continue; const c = cost[i] + DL[d] * (step[j] + (sea[j] || sea[i] ? 0 : Math.abs(h[j] - h[i]) * 26)); if (c < cost[j]) { cost[j] = c; put(j, c); } } } }
  const all = []; for (let i = 0; i < N; i++) if (!sea[i]) all.push(cost[i]); all.sort((a, b) => a - b); const mx = all[Math.min(all.length - 1, Math.floor(all.length * share))], budget = mx + .01;
  const when = new Float32Array(N).fill(1e9); for (let i = 0; i < N; i++) if (cost[i] < budget) when[i] = Math.pow(cost[i] / mx, .8) * years;
  return when;
}
G.Land = { grow, growing, survey, spread, W, H, N, xy, d2, noise };
})(typeof window !== 'undefined' ? window : globalThis);

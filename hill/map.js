/* map.js — draws the island the way a survey office would: contours turned into downhill strokes,
   shoreline echoed out to sea, trees one by one. Everything is vector, so zooming stays sharp. */
(function (G) {
'use strict';
const { W, H, N } = G.Land;

/* contour lines of a field at a level, joined into polylines (cell coordinates) */
function contour(F, level) {
  const segs = new Map(), pts = []; const key = (x, y, e) => (y * W + x) * 2 + e; // edge id: 0 = to the right, 1 = downward
  const P = new Map(); const pt = (x, y, e) => { const k = key(x, y, e); if (!P.has(k)) { const a = F[y * W + x], b = e ? F[(y + 1) * W + x] : F[y * W + x + 1]; const t = Math.max(0, Math.min(1, (level - a) / (b - a || 1e-9))); P.set(k, e ? [x, y + t] : [x + t, y]); } return k; };
  const link = (a, b) => { (segs.get(a) || segs.set(a, []).get(a)).push(b); (segs.get(b) || segs.set(b, []).get(b)).push(a); };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x; const c = (F[i] >= level ? 1 : 0) | (F[i + 1] >= level ? 2 : 0) | (F[i + W + 1] >= level ? 4 : 0) | (F[i + W] >= level ? 8 : 0); if (c === 0 || c === 15) continue;
    const T = () => pt(x, y, 0), R = () => pt(x + 1, y, 1), B = () => pt(x, y + 1, 0), L = () => pt(x, y, 1);
    if (c === 1 || c === 14) link(L(), T()); else if (c === 2 || c === 13) link(T(), R()); else if (c === 4 || c === 11) link(R(), B()); else if (c === 8 || c === 7) link(B(), L());
    else if (c === 3 || c === 12) link(L(), R()); else if (c === 6 || c === 9) link(T(), B()); else if (c === 5) { link(L(), T()); link(R(), B()); } else { link(T(), R()); link(B(), L()); }
  }
  const used = new Set(), out = [];
  for (const start of segs.keys()) { if (used.has(start)) continue; const run = [start]; used.add(start); for (const dir of [0, 1]) { let cur = start; for (;;) { const nx = segs.get(cur).find(k => !used.has(k)); if (nx === undefined) break; used.add(nx); dir ? run.unshift(nx) : run.push(nx); cur = nx; } } const line = run.map(k => P.get(k)); line.closed = segs.get(run[0]).includes(run[run.length - 1]) && run.length > 2; out.push(line); }
  return out;
}
const smooth = (F, n) => { let a = new Float32Array(F); for (let p = 0; p < n; p++) { const g = a; a = new Float32Array(g); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; a[i] = g[i] * .4 + .1 * (g[i - 1] + g[i + 1] + g[i - W] + g[i + W]) + .05 * (g[i - W - 1] + g[i - W + 1] + g[i + W - 1] + g[i + W + 1]); } } return a; };
function trace(path, line) { const n = line.length; if (n < 3) return; path.moveTo((line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2); const m = line.closed ? n + 1 : n - 1; for (let i = 1; i < m; i++) { const a = line[i % n], b = line[(i + 1) % n]; path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } if (line.closed) path.closePath(); }
const pathOf = lines => { const p = new Path2D(); lines.forEach(l => trace(p, l)); return p; };

function chart(land) {
  const { h, sea, cd, lake, lakes, wood, marsh, rivers, area } = land, R = G.Sounds.rng(land.seed + ':ink'); const out = { land };
  out.coastLines = contour(h, 0).filter(l => l.length > 8); out.coast = pathOf(out.coastLines);
  // echoes of the shore
  const sd = new Float32Array(N); for (let i = 0; i < N; i++) sd[i] = sea[i] ? Math.min(cd[i], 60) : -cd[i]; const sds = smooth(sd, 3);
  out.echo = [1.5, 3, 4.8, 7, 9.7, 13, 17].map(d => pathOf(contour(sds, d))); out.shoal = pathOf(contour(sds, 3)); out.shelf = pathOf(contour(sds, 9.7));
  // relief strokes
  const e = new Float32Array(N); for (let i = 0; i < N; i++) e[i] = h[i] > 0 ? Math.pow(h[i], .7) : h[i]; const es = smooth(e, 2);
  const at = (x, y) => { const X = Math.max(0, Math.min(W - 2, Math.floor(x))), Y = Math.max(0, Math.min(H - 2, Math.floor(y))), u = x - X, v = y - Y, i = Y * W + X; return (es[i] * (1 - u) + es[i + 1] * u) * (1 - v) + (es[i + W] * (1 - u) + es[i + W + 1] * u) * v; };
  const grad = (x, y) => [(at(x + .6, y) - at(x - .6, y)) / 1.2, (at(x, y + .6) - at(x, y - .6)) / 1.2];
  const WIDTHS = [.07, .12, .18, .25, .33, .43]; const hatch = WIDTHS.map(() => new Path2D()); const stepE = .05; out.strokes = 0;
  for (let L = .09; L < 1; L += stepE) for (const line of contour(es, L)) {
    let left = R() * .8; for (let i = 0; i < line.length - (line.closed ? 0 : 1); i++) { const a = line[i], b = line[(i + 1) % line.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = left; while (t < len) {
      let x = a[0] + (b[0] - a[0]) * t / len, y = a[1] + (b[1] - a[1]) * t / len; let [gx, gy] = grad(x, y), s = Math.hypot(gx, gy);
      const gap = s > .05 ? .74 : s > .03 ? .92 : 1.25; t += gap; if (s < .0125) continue;
      const light = (gx * -.62 + gy * -.78) / s; // +1 when the slope faces away from a north-west lamp
      const shade = Math.min(1, s * 13) * (.62 - .5 * -light * -1 * -1); const wd = Math.max(0, Math.min(5, Math.round(shade * 5.4))); const p = hatch[wd]; const pts = [[x, y]]; let d = 0; const maxd = 4.2;
      while (d < maxd) { [gx, gy] = grad(x, y); s = Math.hypot(gx, gy); if (s < .010) break; x -= gx / s * .55; y -= gy / s * .55; d += .55; pts.push([x, y]); if (at(x, y) < L - stepE * .86) break; }
      if (d < .5) continue; p.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) p.lineTo(pts[k][0], pts[k][1]); out.strokes++;
    } left = t - len; } }
  out.hatch = hatch; out.WIDTHS = WIDTHS;
  // rivers, thin at the spring and fat at the sea
  out.rivers = rivers.map(r => { const raw = r.path.map(i => [i % W, i / W | 0]); const end = r.path[r.path.length - 1], rc = land.recv[end]; raw.push([rc % W, rc / W | 0]); let pts = raw; for (let p = 0; p < 3; p++) pts = pts.map((q, i) => i && i < pts.length - 1 ? [(pts[i - 1][0] + q[0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + q[1] * 2 + pts[i + 1][1]) / 4] : q); return { pts, w: r.path.map(i => Math.min(1.5, .22 + Math.sqrt(area[i]) / 62)) }; });
  // lakes
  const lk = new Float32Array(N); for (let i = 0; i < N; i++) lk[i] = lake[i] >= 0 ? 1 : 0; out.lakes = pathOf(contour(smooth(lk, 1), .45));
  // trees
  out.trees = []; for (let y = 2; y < H - 2; y += 1.75) for (let x = 2; x < W - 2; x += 1.9) { const X = x + (R() - .5) * 1.1 + (Math.round(y / 1.75) % 2) * .95, Y = y + (R() - .5) * .8; const i = Math.round(Y) * W + Math.round(X); if (wood[i] && land.onRiver[i] < 0 && lake[i] < 0) out.trees.push([X, Y, .62 + R() * .3]); }
  out.reeds = []; for (let y = 2; y < H - 2; y += 1.7) for (let x = 2; x < W - 2; x += 2.6) { const X = x + (R() - .5) * 1.4, Y = y + (R() - .5) * .8; const i = Math.round(Y) * W + Math.round(X); if (marsh[i] && land.onRiver[i] < 0) out.reeds.push([X, Y, .7 + R() * .8]); }
  return out;
}

function tides(world) { // arrival fields softened so frontiers move smoothly
  return world.when.map((w, k) => { let mx = 0; for (let i = 0; i < N; i++) if (w[i] < 1e8 && w[i] > mx) mx = w[i]; const f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = w[i] < 1e8 ? w[i] : mx + 14; for (let x = 0; x < W; x++) { f[x] = f[(H - 1) * W + x] = 1e5; } for (let y = 0; y < H; y++) { f[y * W] = f[y * W + W - 1] = 1e5; } const s = smooth(f, 1); for (let x = 0; x < W; x++) { s[x] = s[(H - 1) * W + x] = 1e5; } for (let y = 0; y < H; y++) { s[y * W] = s[y * W + W - 1] = 1e5; } return { f: s, from: world.arrive[k], full: mx }; });
}

function under(ctx, C, pal) { // sea and bare land
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = pal.shelf; ctx.save(); const big = new Path2D(); big.rect(-400, -400, 1200, 1200); big.addPath(C.shelf); ctx.clip(big, 'evenodd'); ctx.fillRect(-400, -400, 1200, 1200); ctx.restore();
  ctx.save(); const b2 = new Path2D(); b2.rect(-400, -400, 1200, 1200); b2.addPath(C.shoal); ctx.clip(b2, 'evenodd'); ctx.fillStyle = pal.shoal; ctx.fillRect(-400, -400, 1200, 1200); ctx.restore();
  C.echo.forEach((p, i) => { ctx.globalAlpha = [.62, .5, .4, .31, .23, .16, .1][i]; ctx.strokeStyle = pal.echo; ctx.lineWidth = .2 - i * .012; ctx.stroke(p); }); ctx.globalAlpha = 1;
  ctx.fillStyle = pal.land; ctx.fill(C.coast, 'evenodd');
}
function washes(ctx, C, T, year, pal) {
  ctx.save(); ctx.clip(C.coast, 'evenodd');
  T.forEach((t, k) => { if (year < t.from) return; const lv = Math.min(year, t.full + 7); const key = Math.round(lv); if (t.key !== key) { t.key = key; const f = t.neg || (t.neg = Float32Array.from(t.f, v => -v)); t.path = pathOf(contour(f, -lv)); } ctx.fillStyle = pal.tint[k]; ctx.fill(t.path, 'evenodd'); if (k) { ctx.strokeStyle = pal.ink; ctx.globalAlpha = .55; ctx.lineWidth = .28; ctx.setLineDash([.1, .95]); ctx.lineCap = 'round'; ctx.stroke(t.path); ctx.setLineDash([]); ctx.globalAlpha = 1; } });
  ctx.restore();
}
function ink(ctx, C, pal) {
  ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = pal.hatch;
  C.hatch.forEach((p, i) => { ctx.lineWidth = C.WIDTHS[i]; ctx.globalAlpha = pal.hatchAlpha; ctx.stroke(p); }); ctx.globalAlpha = 1;
  // reeds
  ctx.strokeStyle = pal.water; ctx.lineWidth = .16; ctx.beginPath(); C.reeds.forEach(([x, y, l]) => { ctx.moveTo(x - l, y); ctx.lineTo(x + l, y); }); ctx.stroke(); ctx.strokeStyle = pal.tree; ctx.lineWidth = .13; ctx.beginPath(); C.reeds.forEach(([x, y], i) => { if (i % 2) return; ctx.moveTo(x, y); ctx.lineTo(x, y - .95); ctx.moveTo(x, y); ctx.lineTo(x - .45, y - .75); ctx.moveTo(x, y); ctx.lineTo(x + .45, y - .75); }); ctx.stroke();
  // rivers
  C.rivers.forEach(r => { ctx.strokeStyle = pal.water; for (let i = 1; i < r.pts.length; i++) { ctx.lineWidth = r.w[Math.min(i, r.w.length - 1)]; ctx.beginPath(); ctx.moveTo(r.pts[i - 1][0], r.pts[i - 1][1]); ctx.lineTo(r.pts[i][0], r.pts[i][1]); ctx.stroke(); } });
  ctx.fillStyle = pal.water; ctx.fill(C.lakes, 'evenodd'); ctx.strokeStyle = pal.coast; ctx.lineWidth = .2; ctx.stroke(C.lakes);
  // trees: shadow, crown, lit edge
  ctx.fillStyle = pal.treeShade; ctx.beginPath(); C.trees.forEach(([x, y, r]) => { ctx.moveTo(x + r * 1.5, y + r * .55); ctx.ellipse(x + r * .5, y + r * .55, r, r * .5, 0, 0, 7); }); ctx.fill();
  ctx.fillStyle = pal.tree; ctx.beginPath(); C.trees.forEach(([x, y, r]) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }); ctx.fill();
  ctx.fillStyle = pal.treeLit; ctx.beginPath(); C.trees.forEach(([x, y, r]) => { ctx.moveTo(x - r * .3 + r * .5, y - r * .3); ctx.arc(x - r * .3, y - r * .3, r * .5, 0, 7); }); ctx.fill();
  ctx.strokeStyle = pal.coast; ctx.lineWidth = .34; ctx.stroke(C.coast);
}
G.Chart = { chart, tides, under, washes, ink, contour };
})(typeof window !== 'undefined' ? window : globalThis);

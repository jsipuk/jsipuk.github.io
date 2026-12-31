// London, built out of boxes and curves. Units are metres; x runs across the river
// (east is +), z runs along it (south is +), and y = 0 is the water.
// Landmarks sit at their real positions, turned 13 degrees so the Thames runs straight.
import { gl, program, bindTex, texture, noAttribs, rand, clamp, M, V } from './gl.js';

export const EYE = [102, 70, -325], EYE_R = 60, BEN = [-175, 0, 35];
const STONE = 1, GLASS = 0, GOTHIC = 2, ROOF = 3, LAND = 4, LED = 5, BRIDGE = 6, STEEL = 7, DIAL = 8, LAMP = 9, POD = 10, HULL = 11, GILT = 12;

class Mesh {
  constructor() { this.a = []; }
  tri(p, q, r, n, uv, m, s) { for (const [k, v] of [[p, uv[0]], [q, uv[1]], [r, uv[2]]]) this.a.push(k[0], k[1], k[2], n[0], n[1], n[2], v[0], v[1], m, s); }
  quad(a, b, c, d, m, s = 0, uv) {
    const n = V.norm(V.cross(V.sub(b, a), V.sub(d, a))), w = V.len(V.sub(b, a)), h = V.len(V.sub(d, a));
    uv = uv || [[0, 0], [w, 0], [w, h], [0, h]];
    this.tri(a, b, c, n, [uv[0], uv[1], uv[2]], m, s); this.tri(a, c, d, n, [uv[0], uv[2], uv[3]], m, s);
  }
  // A box that may taper: half-sizes at the bottom and at the top.
  taper(x, y0, y1, z, ax, az, bx, bz, m, s = 0, top = m, vb = 0) {
    const A = [[-1, -1], [1, -1], [1, 1], [-1, 1]], lo = A.map(q => [x + q[0] * ax, y0, z + q[1] * az]), hi = A.map(q => [x + q[0] * bx, y1, z + q[1] * bz]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, w = V.len(V.sub(lo[j], lo[i])); this.quad(lo[j], lo[i], hi[i], hi[j], m, s, [[w, vb], [0, vb], [0, vb + y1 - y0], [w, vb + y1 - y0]]); }
    if (bx > .05 && top >= 0) this.quad(hi[3], hi[2], hi[1], hi[0], top, s);
  }
  box(x0, y0, z0, x1, y1, z1, m, s = 0, top = ROOF, vb = 0) { this.taper((x0 + x1) / 2, y0, y1, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, (x1 - x0) / 2, (z1 - z0) / 2, m, s, top, vb); }
  prism(x, y0, y1, z, r0, r1, n, m, s = 0) {
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, P = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r], w = r0 * 6.2832 / n;
      this.quad(P(b, r0, y0), P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), m, s, [[(i + 1) * w, 0], [i * w, 0], [i * w, y1 - y0], [(i + 1) * w, y1 - y0]]); }
  }
  hip(x0, z0, x1, z1, y0, y1, m = ROOF, s = 0) { const w = Math.min(x1 - x0, z1 - z0) / 2 * .8; this.taper((x0 + x1) / 2, y0, y1, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, (x1 - x0) / 2 - w, (z1 - z0) / 2 - w, m, s); }
  tube(a, b, r, m, n = 6, r2 = r) {
    const d = V.norm(V.sub(b, a)), u = V.norm(V.cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = V.cross(d, u), L = V.len(V.sub(b, a));
    for (let i = 0; i < n; i++) { const P = (t, o, q) => V.add(o, V.add(V.mul(u, Math.cos(t) * q), V.mul(v, Math.sin(t) * q))), s = i / n * 6.2832, e = (i + 1) / n * 6.2832; this.quad(P(s, a, r), P(e, a, r), P(e, b, r2), P(s, b, r2), m, 0, [[0, 0], [1, 0], [1, L], [0, L]]); }
  }
  ball(c, r, m, nu = 8, nv = 6, s = 0) {
    const P = (i, j) => { const a = i / nu * 6.2832, b = j / nv * 3.14159; return [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], p = q.map(k => [c[0] + k[0] * r[0], c[1] + k[1] * r[1], c[2] + k[2] * r[2]]); this.quad(p[0], p[1], p[2], p[3], m, s, q.map(k => [k[0], k[1]])); }
  }
  done() {
    this.n = this.a.length / 10; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.a), gl.STATIC_DRAW);
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }
    gl.bindVertexArray(null); this.a = null; return this;
  }
}

export const riverX = z => z > -650 ? Math.max(0, z - 420) ** 2 * -.00022 : (-650 - z) ** 2 / 700;
const slope = z => (riverX(z + 1) - riverX(z - 1)) / 2;
export const bank = (z, side) => riverX(z) + side * 118 * Math.min(3.2, Math.sqrt(1 + slope(z) ** 2));

function build() {
  const g = new Mesh(), pts = [], lines = [], r = rand(1859);
  const pt = (x, y, z, c, s = 1, tw = 0) => pts.push(x, y, z, s, c[0], c[1], c[2], tw);
  const WARM = [1, .62, .26], COOL = [.85, .93, 1], RED = [1, .08, .04];

  // Land, river walls and the embankment lamps.
  const Z = []; for (let z = 3600; z > -650; z -= 90) Z.push(z); for (let z = -650; z > -1500; z -= 40) Z.push(z);
  for (let i = 0; i < Z.length - 1; i++) for (const s of [-1, 1]) {
    const a = Z[i], b = Z[i + 1], xa = bank(a, s), xb = bank(b, s), F = s * 7000;
    if (s < 0) { g.quad([F, 6, a], [xa, 6, a], [xb, 6, b], [F, 6, b], LAND); g.quad([xa, -2, a], [xb, -2, b], [xb, 7.1, b], [xa, 7.1, a], STONE, .5, [[a, 0], [b, 0], [b, 9], [a, 9]]); }
    else { g.quad([xa, 6, a], [F, 6, a], [F, 6, b], [xb, 6, b], LAND); g.quad([xb, -2, b], [xa, -2, a], [xa, 7.1, a], [xb, 7.1, b], STONE, .5, [[b, 0], [a, 0], [a, 9], [b, 9]]); }
  }
  g.quad([-7000, 6, -1490], [bank(-1490, -1), 6, -1490], [6000, 6, -7000], [-7000, 6, -7000], LAND);
  for (let z = 1100; z > -1250; z -= 21) for (const s of [-1, 1]) if (Math.abs(z) > 18) pt(bank(z, s) + s * 1.2, 11, z, WARM, 1.5);

  // The Elizabeth Tower: 96 metres, a 12 metre shaft, four dials.
  const [bx, , bz] = BEN;
  g.taper(bx, 6, 15, bz, 7.6, 7.6, 7.1, 7.1, GOTHIC, .1); g.taper(bx, 15, 50, bz, 6.1, 6.1, 6.1, 6.1, GOTHIC, .1, -1, 9);
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.taper(bx + i * 6.2, 6, 63, bz + j * 6.2, 1.15, 1.15, .95, .95, GOTHIC, .1); g.taper(bx + i * 7, 63, 73, bz + j * 7, .8, .8, .05, .05, GILT); }
  g.taper(bx, 50, 52, bz, 6.1, 6.1, 7.3, 7.3, GOTHIC, .1, -1, 44); g.taper(bx, 52, 64, bz, 7.2, 7.2, 7.2, 7.2, GOTHIC, .1, -1, 46); g.taper(bx, 64, 65.2, bz, 7.8, 7.8, 7.8, 7.8, GILT, 0);
  for (const [nx, nz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const R = 3.9, c = [bx + nx * 7.32, 58, bz + nz * 7.32], t = [nz, 0, -nx], P = (a, b) => [c[0] + t[0] * a * R, c[1] + b * R, c[2] + t[2] * a * R];
    g.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), DIAL, 0, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);
  }
  g.taper(bx, 65.2, 71, bz, 6.4, 6.4, 6.3, 6.3, GOTHIC, .9, -1); g.taper(bx, 71, 81, bz, 6.9, 6.9, 3.1, 3.1, ROOF, .7); g.taper(bx, 81, 85.5, bz, 2.7, 2.7, 2.7, 2.7, LAMP, .5, GILT); g.taper(bx, 85.5, 97, bz, 3.1, 3.1, .12, .12, ROOF, .7); g.tube([bx, 97, bz], [bx, 101, bz], .16, GILT, 4);
  for (const s of [-1, 1]) for (const f of [0, 1]) g.taper(bx + (f ? s * 5.5 : 0), 71.6, 76, bz + (f ? 0 : s * 5.5), 1.1, 1.1, .1, .1, GILT);

  // The Palace of Westminster, river front and all.
  g.box(-133, -2, 62, -118, 7.5, 332, STONE, .5); g.box(-196, 6, 62, -133, 26, 332, GOTHIC, .3); g.hip(-194, 64, -135, 330, 26, 34);
  for (const [z0, z1, h] of [[62, 86, 34], [180, 212, 33], [306, 332, 34]]) { g.box(-198, 6, z0, -130, h, z1, GOTHIC, .3); g.hip(-196, z0 + 1, -132, z1 - 1, h, h + 9); }
  for (let z = 62; z <= 332; z += 9) { const big = z < 90 || (z > 176 && z < 216) || z > 300, h = big ? 34 : 26; g.taper(-131.6, 6, h + 4, z, .85, .85, .75, .75, GOTHIC, .3); g.taper(-131.6, h + 4, h + 10, z, .9, .9, .04, .04, GILT); }
  g.prism(-178, 26, 60, 196, 8, 7, 8, GOTHIC, .3); g.prism(-178, 60, 91, 196, 7.4, .1, 8, ROOF, .7);
  g.taper(-222, 6, 88, 322, 11.5, 11.5, 11.2, 11.2, GOTHIC, .3); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.prism(-222 + i * 11.5, 6, 94, 322 + j * 11.5, 2.4, 2.2, 8, GOTHIC, .3); g.prism(-222 + i * 11.5, 94, 101, 322 + j * 11.5, 2.5, .1, 8, GILT); }
  g.tube([-222, 88, 322], [-222, 122, 322], .3, STEEL, 5); g.box(-262, 6, 90, -198, 24, 300, GOTHIC, .3);
  g.box(-330, 6, 20, -300, 38, 70, GOTHIC, .25); for (const s of [-1, 1]) g.taper(-345, 6, 69, 160 + s * 9, 5, 5, 4.6, 4.6, GOTHIC, .25);   // Westminster Abbey's west towers

  // Westminster Bridge: seven arches, painted the green of the Commons benches.
  const deck = x => 9.6 + 1.9 * (1 - (x / 125) ** 2), W = 236 / 7;
  for (let k = 0; k < 7; k++) {
    const c = -118 + W * (k + .5), h = W / 2 - 1.6, N = 14, top = deck(c) - 1.7;
    const arch = i => { const a = -1 + 2 * i / N; return [c + a * h, 1 + (top - 1) * Math.sqrt(Math.max(0, 1 - a * a))]; };
    for (let i = 0; i < N; i++) { const [x0, y0] = arch(i), [x1, y1] = arch(i + 1);
      for (const s of [-1, 1]) { const q = [[x0, y0, s * 13], [x1, y1, s * 13], [x1, deck(x1), s * 13], [x0, deck(x0), s * 13]]; s > 0 ? g.quad(q[0], q[1], q[2], q[3], BRIDGE, 0, q.map(p => [p[0], p[1]])) : g.quad(q[1], q[0], q[3], q[2], BRIDGE, 0, [q[1], q[0], q[3], q[2]].map(p => [p[0], p[1]])); }
      g.quad([x0, y0, -13], [x1, y1, -13], [x1, y1, 13], [x0, y0, 13], BRIDGE, .5); }
    if (k) { const x = -118 + W * k; g.taper(x, -3, deck(x) - .5, 0, 1.7, 15, 1.7, 14, STONE, .2); }
  }
  for (let x = -124; x < 124; x += 8) { const y = deck(x + 4); g.box(x, y, -13.4, x + 8, y + 1.2, -12.9, BRIDGE, .2, BRIDGE); g.box(x, y, 12.9, x + 8, y + 1.2, 13.4, BRIDGE, .2, BRIDGE); g.quad([x, deck(x), 13], [x + 8, deck(x + 8), 13], [x + 8, deck(x + 8), -13], [x, deck(x), -13], LAND, .3); }
  for (let k = 0; k <= 14; k++) { const x = -118 + 236 / 14 * k; for (const s of [-1, 1]) { g.tube([x, deck(x), s * 13], [x, deck(x) + 5, s * 13], .13, GILT, 4); for (const d of [-.8, 0, .8]) pt(x + d, deck(x) + 5.2 + (d ? 0 : .7), s * 13, [1, .72, .38], .95); } }

  // East bank: St Thomas', County Hall, the Shell Centre, the Festival Hall.
  for (let k = 0; k < 3; k++) g.box(132, 6, 60 + k * 62, 186, 24 + k * 3, 98 + k * 62, GLASS, .21 + k * .1); g.box(150, 6, 240, 200, 52, 285, GLASS, .4);
  g.box(136, 6, -246, 190, 36, -34, STONE, .32); g.hip(136, -246, 190, -34, 36, 50); for (const z of [-226, -140, -54]) { g.box(133, 6, z - 16, 192, 42, z + 16, STONE, .32); g.hip(133, z - 16, 192, z + 16, 42, 56); } g.prism(162, 50, 68, -140, 4, 2.5, 8, STONE, .32); g.prism(162, 68, 80, -140, 3, .1, 8, ROOF);
  g.box(232, 6, -452, 262, 107, -424, GLASS, .62); g.box(205, 6, -470, 226, 60, -400, GLASS, .5); g.box(275, 6, -400, 300, 78, -372, GLASS, .74);
  g.box(150, 6, -600, 205, 28, -520, GLASS, .92); g.box(230, 6, -780, 280, 32, -720, STONE, .2);
  // West bank: Portcullis House, Scotland Yard, the Ministry, Whitehall Court, Charing Cross.
  g.box(-190, 6, -70, -140, 32, -22, GOTHIC, .5); g.hip(-190, -70, -140, -22, 32, 42); g.box(-188, 6, -150, -145, 34, -86, STONE, .22); g.hip(-188, -150, -145, -86, 34, 44);
  g.box(-232, 6, -268, -168, 42, -170, STONE, .12); g.box(-212, 6, -440, -166, 36, -290, STONE, .42); g.hip(-212, -440, -166, -290, 36, 48); for (let z = -436; z <= -294; z += 23.6) { g.prism(-168, 6, 44, z, 4, 4, 8, STONE, .42); g.prism(-168, 44, 58, z, 4.4, .1, 8, ROOF); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 3.14159, b = (i + 1) / 12 * 3.14159, x = -172, P = (t, z) => [x - Math.cos(t) * 26, 16 + Math.sin(t) * 26, z]; g.quad(P(b, -590), P(a, -590), P(a, -690), P(b, -690), GLASS, .85); g.tri(P(a, -590), P(b, -590), [x, 16, -590], [0, 0, 1], [[P(a, 0)[0], P(a, 0)[1]], [P(b, 0)[0], P(b, 0)[1]], [x, 16]], GLASS, .95); }
  // Cleopatra's Needle, and the Hungerford footbridges with their white fans.
  g.taper(-126, 7, 28, -760, 1.4, 1.4, .8, .8, STONE, .9);
  g.box(-124, 8.4, -652, 124, 11.5, -634, BRIDGE, .6, LAND);
  for (const s of [-1, 1]) { const z = -643 + s * 15; g.box(-122, 9.6, z - 2.2, 122, 10.3, z + 2.2, STEEL, 0, LAND);
    for (let k = 0; k < 6; k++) { const x = -100 + k * 40, T = [x, 35, z + s * 5]; g.tube([x, -2, z + s * 1.5], T, .55, STEEL, 6, .3); for (let q = -4; q <= 4; q++) if (q) lines.push(...T, x + q * 4.4, 10, z + s * 1.4, .09, .75, .82, 1); } 
    for (let x = -118; x < 119; x += 9) pt(x, 11.6, z, COOL, .6); }

  // The skyline, at true bearings.
  g.taper(2293, 6, 290, -941, 36, 36, 6, 6, GLASS, .78); for (const s of [-1, 1]) g.taper(2293 + s * 5, 285, 312, -941 + s * 2, 5, 5, .5, .5, GLASS, .78); pt(2293, 311, -941, RED, 5, 2);
  g.box(2262, 6, -2120, 2336, 278, -2050, GLASS, .55); g.taper(2380, 6, 225, -2010, 26, 24, 26, 3, GLASS, .5); g.taper(2329, 6, 160, -1711, 24, 17, 32, 24, GLASS, .7); g.prism(2460, 6, 110, -2140, 24, 28, 14, GLASS, .66); g.prism(2460, 110, 180, -2140, 28, 3, 14, GLASS, .66); g.box(2150, 6, -2190, 2190, 183, -2150, GLASS, .42); g.box(2420, 6, -1960, 2470, 190, -1920, GLASS, .3);
  g.taper(1002, 6, 90, -985, 15, 13, 22, 17, GLASS, .72); g.taper(1002, 90, 168, -985, 22, 17, 11, 8, GLASS, .72); g.box(1070, 6, -930, 1110, 110, -900, GLASS, .52);
  g.box(1470, 6, -1480, 1600, 38, -1380, STONE, .9); g.prism(1535, 38, 66, -1430, 20, 20, 18, STONE, .9); for (let j = 0; j < 7; j++) { const a = j / 7 * 1.5, b = (j + 1) / 7 * 1.5; g.prism(1535, 66 + 26 * Math.sin(a), 66 + 26 * Math.sin(b), -1430, 18 * Math.cos(a), 18 * Math.cos(b), 18, STONE, .9); } g.prism(1535, 91, 108, -1430, 3.4, .2, 8, GILT); for (const s of [-1, 1]) g.taper(1455, 6, 67, -1430 + s * 24, 7, 7, 3, 3, STONE, .9);
  g.prism(-1671, 6, 150, -1963, 8, 8, 12, GLASS, .6); g.prism(-1671, 105, 152, -1963, 15, 15, 12, LED); g.tube([-1671, 150, -1963], [-1671, 190, -1963], 1.4, STEEL, 5); pt(-1671, 190, -1963, RED, 5, 2);
  g.box(-1120, 6, 2360, -1000, 55, 2440, STONE, .4); for (const i of [-1, 1]) for (const j of [-1, 1]) g.prism(-1060 + i * 62, 20, 109, 2400 + j * 42, 6, 4.6, 10, STONE, .95);
  // Everything else: a few thousand roofs with somebody home behind some of the windows.
  const keep = [[-360, -100, -480, 400], [100, 330, -800, 330], [2100, 2560, -2300, -880], [960, 1130, -1040, -860], [1400, 1660, -1520, -1340]];
  for (let gx = -3300; gx < 3500; gx += 62) for (let gz = -3300; gz < 3300; gz += 74) {
    const x = gx + r() * 30, z = gz + r() * 30, q = r(), D = Math.hypot(x, z); if (r() < D / 6800) continue;
    const w = 15 + r() * 14, d = 15 + r() * 18; if (x + w > bank(z - d, -1) - 14 && x - w < bank(z + d, 1) + 14 && z > -1520) continue; if (z <= -1450 && x > bank(-1450, -1) - 40 && x < 3000 && z > -1800) continue;
    if (keep.some(k => x + w > k[0] && x - w < k[1] && z + d > k[2] && z - d < k[3])) continue;
    const h = 14 + r() * 17 + (q > .965 && D > 1500 ? 40 + r() * 70 : 0) + (q > .9 ? 14 : 0), flat = h > 40 || r() < .5;
    g.box(x - w, 6, z - d, x + w, 6 + h, z + d, h > 40 || r() < .4 ? GLASS : STONE, .1 + r() * .8); if (flat) for (let k = 0; k < 2; k++) { const ax = x + (r() - .5) * w, az = z + (r() - .5) * d, q2 = 2 + r() * 3.5; g.box(ax - q2, 6 + h, az - q2, ax + q2, 8.5 + h + r() * 3, az + q2, STONE, .15); }
    if (!flat) g.hip(x - w, z - d, x + w, z + d, 6 + h, 11 + h);
    if (D < 1900 && r() < .8) pt(x + w + 3, 12, z + r() * 20, WARM, 1.6); if (h > 70) pt(x, 8 + h, z, RED, 1.6, 2);
    for (let k = 0; k < 2; k++) if (D > 500 && r() < .75) pt(x + (r() - .5) * 60, 13, z + d + 3, WARM, 2.3);
  }

  // Eye: the fixed parts. The wheel is its own mesh because it turns.
  const [ex, ey, ez] = EYE;
  for (const s of [-1, 1]) { g.tube([ex + 9, ey, ez], [ex + 58, 5, ez + s * 32], 2.1, STEEL, 10, 1.7); lines.push(ex + 12, ey, ez, ex + 104, 6, ez + s * 16, .2, .8, .85, 1); lines.push(ex + 12, ey, ez, ex + 108, 6, ez + s * 7, .2, .8, .85, 1); }
  g.tube([ex - 7, ey, ez], [ex + 14, ey, ez], 2.4, STEEL, 12); g.ball([ex - 7, ey, ez], [2.4, 2.4, 2.4], STEEL); g.box(ex - 4, 3, ez - 40, ex + 26, 7, ez + 40, STONE, .2, LAND);
  const w = new Mesh(), wl = [], pods = [], seg = 96;
  const P = (a, q, x) => [x, Math.sin(a) * q, Math.cos(a) * q];
  for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832; for (const x of [-3.4, 3.4]) w.tube(P(a, 60, x), P(b, 60, x), .42, LED, 5); w.tube(P(a, 55.5, 0), P(b, 55.5, 0), .5, LED, 5); }
  for (let i = 0; i < 64; i++) { const a = i / 64 * 6.2832, b = (i + .5) / 64 * 6.2832; for (const x of [-3.4, 3.4]) { wl.push(...P(a, 60, x), ...P(b, 55.5, 0), .16, .8, .85, 1); wl.push(...P(a + 6.2832 / 64, 60, x), ...P(b, 55.5, 0), .16, .8, .85, 1); } wl.push(...P(a, 60, -3.4), ...P(a, 60, 3.4), .14, .8, .85, 1); wl.push(...P(a, 1.8, i % 2 ? 6 : -5), ...P(a, 55.5, 0), .085, .7, .8, 1); }
  for (let i = 0; i < 32; i++) { const a = (i + .5) / 32 * 6.2832; pods.push(a); }
  const pod = new Mesh(); pod.ball([0, 0, 0], [3.9, 1.95, 1.95], POD, 10, 7);

  // Boats, and the barges the shells go up from.
  const boat = (x, z, L, c) => { g.taper(x, -.6, 2.2, z, 3.2, L, 3.6, L + 1, HULL, .3); g.box(x - 2.8, 2.2, z - L * .7, x + 2.8, 4.8, z + L * .7, HULL, .97, HULL); for (let k = -L; k <= L; k += 2.6) pt(x + 3, 5.4, z + k, c, .55), pt(x - 3, 5.4, z + k, c, .55); };
  boat(-62, 128, 20, WARM); boat(48, 215, 16, COOL); boat(-80, -520, 18, [1, .35, .6]); boat(30, 480, 17, WARM);
  for (const z of [-470, -395, -325, -255, -180]) { g.taper(12, -.8, 1.6, z, 6, 22, 6.4, 23, HULL, .1); for (const k of [-20, 20]) pt(12, 3.4, z + k, RED, .6, 2); }

  // Winter trees full of blue bulbs along the South Bank, and phones held up by the crowd.
  for (let z = -610; z < -250; z += 16) for (let k = 0; k < 26; k++) { const a = r() * 6.28, q = Math.sqrt(r()) * 4; pt(129 + Math.cos(a) * q * .8, 9 + r() * 8, z + Math.sin(a) * q, r() < .8 ? [.22, .38, 1] : [.8, .85, 1], .34); }
  for (let k = 0; k < 900; k++) { const x = (r() - .5) * 236; pt(x, deck(x) + 1.7 + r() * .5, (r() - .5) * 24, COOL, .26 + r() * .15, 1); }
  for (let k = 0; k < 1700; k++) { const s = r() < .5 ? -1 : 1, z = 30 - r() * 620; if (s < 0 && z > -20) continue; pt(bank(z, s) + s * (1 + r() * 9), 7.8 + r() * .5, z, COOL, .26 + r() * .15, 1); }
  return { g: g.done(), w: w.done(), pod: pod.done(), pods, pts: new Float32Array(pts), lines: new Float32Array(lines), wl: new Float32Array(wl) };
}

export const LIGHTS = `uniform vec4 uL[8];uniform vec3 uLC[8];uniform int uLN;uniform vec3 uAmb;`;
const VS = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aU;uniform mat4 uVP,uM;out vec3 vP,vN,vO;out vec4 vU;
void main(){vec4 w=uM*vec4(aP,1);vO=aP;vP=w.xyz;vN=mat3(uM)*aN;vU=aU;gl_Position=uVP*w;}`;
const FS = LIGHTS + `
in vec3 vP,vN,vO;in vec4 vU;out vec4 o;
uniform vec3 uEye,uClock,uLed,uLed2;uniform float uT,uClip,uPulse,uDark;uniform sampler2D uDial,uNoise;
float hh(vec2 p){p=fract(p*vec2(.1031,.1030)+vec2(vU.w*7.13));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hand(vec2 p,float a,float L,float w){vec2 d=vec2(sin(a),cos(a));float t=clamp(dot(p,d),-.12,L);return length(p-d*t)-w*(1.-.55*t/L);}
void main(){
  if(vP.y<uClip)discard;
  int m=int(vU.z+.5);vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;
  vec2 uv=vU.xy;vec3 al=vec3(.2),em=vec3(0);float h=vP.y-6.,gloss=0.;
  float dist=length(uEye-vP);vec2 fw=max(fwidth(uv),1e-4);
  float street=exp(-max(h,0.)/9.);
  if(m==0||m==1){
    vec2 cell=m==0?vec2(2.6,3.5):vec2(3.3,3.9);vec2 q=uv/cell,id=floor(q),f=fract(q),w=fwidth(q);
    vec2 sz=m==0?vec2(.80,.62):vec2(.36,.52);vec2 e=smoothstep(vec2(.5)-sz*.5-w*.7,vec2(.5)-sz*.5+w*.7,f)*smoothstep(vec2(.5)+sz*.5+w*.7,vec2(.5)+sz*.5-w*.7,f);
    float far=clamp(max(w.x,w.y)*1.4-.35,0.,1.),mask=mix(e.x*e.y,sz.x*sz.y,far);
    float n=hh(id),n2=hh(id+31.),lit=step(m==0?.60:.72,n),avg=m==0?.40:.28;
    float fl=hh(vec2(floor(id.x/9.),id.y));if(m==0&&fl>.82)lit=max(lit,step(.2,n));
    lit=mix(lit*(.35+n2),avg*.8,far);
    vec3 wc=mix(vec3(1.,.60,.27),vec3(.78,.88,1.),step(.68,hh(id.yx+9.)))*1.0;wc=mix(wc,vec3(1.,.72,.45),far);
    em=wc*mask*lit*(m==0?.62:.55)*step(.2,1.-abs(N.y));
    al=m==0?vec3(.07,.08,.10):vec3(.36,.32,.27)*(1.-.72*mask)*(.8+.4*texture(uNoise,uv*.03+vU.w).x);gloss=m==0?mask*.9:0.;
    if(m==1)em+=al*vec3(1.,.62,.3)*.26*exp(-max(h,0.)/14.);
    if(h<0.){al=vec3(.13,.12,.10);em=vec3(0);}
  }else if(m==2){
    float bay=uv.x/1.55,b=fract(bay),wb=fwidth(bay);float rib=mix(smoothstep(.0,.16,b)*smoothstep(1.,.84,b),.8,clamp(wb*1.6,0.,1.));
    float fy=uv.y/5.2,cy=fract(fy),wy=fwidth(fy);float cor=mix(smoothstep(.0,.07,cy)*smoothstep(1.,.95,cy),.93,clamp(wy*2.,0.,1.));
    float win=smoothstep(.26,.34,b)*smoothstep(.74,.66,b)*smoothstep(.2,.26,cy)*smoothstep(.86-abs(b-.5)*.8,.80-abs(b-.5)*.8,cy);win=mix(win,.2,clamp(wb*2.,0.,1.));
    float n=texture(uNoise,uv*.021+vU.w).x;
    float fine=mix(smoothstep(.1,.35,abs(fract(uv.x*2.58)-.5))*.35+.65,.85,clamp(wb*4.,0.,1.));
    al=vec3(.72,.60,.42)*(.30+.70*rib*cor)*fine*(.65+.7*n);al=mix(al,vec3(.035,.032,.03),win*.88);
    float up=.30+.95*exp(-max(uv.y,0.)/(vU.w<.2?34.:13.));
    em=al*vec3(1.,.71,.37)*up*.80;
    float litw=step(.55,hh(vec2(floor(bay),floor(fy))));em+=vec3(1.,.62,.24)*win*litw*.7*(vU.w<.2?.25:1.);
    if(vU.w>.8){float a=fract(uv.x/2.5);float arch=smoothstep(.12,.2,a)*smoothstep(.88,.8,a)*step(uv.y,4.6);em=mix(em,vec3(.52,1.,.62)*1.25,arch*.85);}
  }else if(m==3){al=vec3(.07,.075,.085);float s=fract(uv.y/1.4);al*=.7+.5*s;gloss=.3;if(vU.w>.6){al=vec3(.12,.12,.13);em=vec3(1.,.68,.34)*.10*(.4+s);}}
  else if(m==4){float n=texture(uNoise,vP.xz*.011).x;al=vec3(.10,.095,.09)*(.6+n);em=vec3(1.,.55,.22)*.034*n*n;if(vU.w>.2)em=vec3(1.,.7,.4)*.06;}
  else if(m==5){float a=atan(vO.y,vO.z);float ch=.5+.5*sin(a*8.-uT*2.6);float run=pow(max(0.,.5+.5*sin(a*3.+uT*3.1)),6.);em=mix(uLed,uLed2,ch)*(1.0+2.6*run*uPulse+uPulse*1.4);al=vec3(.5);}
  else if(m==6){al=vec3(.15,.27,.19);float rib=smoothstep(.42,.5,abs(fract(uv.x*.5)-.5));al*=1.-.4*rib;em=al*vec3(.8,1.,.62)*(.30*exp(-abs(vP.y-10.)*.35)+.07);if(vU.w>.4)em=vec3(.75,.7,.42)*.05;}
  else if(m==7){al=vec3(.78,.80,.84);em=al*vec3(.55,.66,1.)*.16;gloss=.3;}
  else if(m==8){
    vec4 d=texture(uDial,uv*vec2(.5,-.5)+.5);vec2 p=uv;float rr=length(p);float aa=max(fwidth(p.x),.004);
    float g=min(hand(p,uClock.x,.50,.055),hand(p,uClock.y,.80,.036));float hd=smoothstep(aa,-aa,g);
    vec3 face=d.rgb*d.rgb*vec3(1.,.93,.74)*.86;em=mix(face,vec3(.012,.02,.05),hd);if(rr>1.0){float t=atan(p.y,p.x);float q=.5+.5*sin(rr*42.)*cos(t*24.);em=vec3(.9,.58,.22)*(.10+.42*q*q);al=vec3(.6,.4,.15);}else al=vec3(.1);
  }else if(m==9){em=vec3(1.,.80,.46)*2.4*(step(.3,fract(uv.x*.9)));}
  else if(m==10){float rim=1.-abs(dot(N,V));em=mix(vec3(.7,.86,1.),uLed,.45)*(.55+rim*1.3)+uLed2*uPulse*.7;al=vec3(.3);gloss=.8;}
  else if(m==11){al=vec3(.06);gloss=.2;if(vU.w>.8){float q=smoothstep(.12,.2,fract(uv.x/2.1))*smoothstep(.98,.9,fract(uv.x/2.1))*smoothstep(.7,.9,uv.y)*smoothstep(2.1,1.9,uv.y);em=vec3(1.,.66,.32)*q*1.5*step(abs(N.y),.5);al=vec3(.4);}}
  else{al=vec3(.85,.58,.2);em=al*vec3(1.,.85,.6)*(.16+.14*max(0.,N.x*.5+N.z*.4+.5));gloss=.5;}
  vec3 lum=uAmb*(.55+.45*N.y)+vec3(.010,.011,.020)+vec3(1.,.55,.22)*street*.05;vec3 sp=vec3(0);
  for(int i=0;i<uLN;i++){vec3 d=uL[i].xyz-vP;float D=dot(d,d),r=uL[i].w;vec3 l=d*inversesqrt(D);float a=1./(1.+D/(r*r));lum+=uLC[i]*a*(max(dot(N,l),0.)*.85+.15);if(gloss>0.)sp+=uLC[i]*pow(max(dot(reflect(-V,N),l),0.),40.)*sqrt(a)*gloss;}
  vec3 c=al*lum+em*uDark+sp*.5;
  float f=1.-exp(-max(0.,dist-120.)*.00030);vec3 fog=vec3(.021,.016,.026)*(1.+exp(-max(h,0.)*.012))+uAmb*.09;
  o=vec4(clamp(mix(c,fog,f),0.,40.),1.);
}`;
const PVS = `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat4 uVP;uniform vec2 uRes;uniform vec3 uEye;uniform float uT,uClip,uPhones;out vec3 vC;
void main(){vec4 c=uVP*vec4(aP.xyz,1);if(aP.y<uClip||c.w<.8){gl_Position=vec4(0,0,9,1);gl_PointSize=0.;return;}
 float id=float(gl_VertexID),q=fract(sin(id*12.9898)*43758.5453),b=1.;
 if(aC.w>.5&&aC.w<1.5)b=uPhones*step(q,.9)*(.35+.65*smoothstep(.2,1.,sin(uT*(.5+q)+id)))*1.3;
 if(aC.w>1.5)b=smoothstep(.55,.9,sin(uT*2.4+q*3.));
 float px=aP.w*uRes.y*.85/c.w,s=clamp(px,1.6,42.);gl_Position=c;gl_PointSize=s;float D=length(uEye-aP.xyz);
 vC=aC.rgb*b*min(1.,px/1.6*1.1)*exp(-D*.00022)*1.9;}`;
const PFS = `in vec3 vC;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;o=vec4(vC*(exp(-d*7.)*2.2+exp(-d*2.2)*.25),0.);}`;
const LVS = `layout(location=0) in vec3 aA;layout(location=1) in vec3 aB;layout(location=2) in vec4 aC;uniform mat4 uVP,uM;uniform vec2 uRes;uniform float uClip;out vec4 vC;
void main(){vec4 a=uVP*uM*vec4(aA,1),b=uVP*uM*vec4(aB,1);float wy=(uM*vec4(gl_VertexID<2?aA:aB,1)).y;if(a.w<1.||b.w<1.||wy<uClip){gl_Position=vec4(0,0,9,1);return;}
 vec2 d=(b.xy/b.w-a.xy/a.w)*uRes;d/=max(length(d),1e-4);vec4 c=gl_VertexID<2?a:b;float px=aC.x*uRes.y/c.w,w=max(px,.75);vec2 n=vec2(-d.y,d.x)*(float(gl_VertexID&1)*2.-1.);gl_Position=vec4(c.xy+n*w/uRes*c.w*1.2,c.zw);vC=vec4(aC.yzw,clamp(px/w,.0,1.));}`;
const LFS = `in vec4 vC;out vec4 o;uniform vec3 uLed,uAmb;void main(){o=vec4(vC.rgb*(uLed*.55+.10+uAmb*2.),1.)*vC.a;}`;

export class City {
  constructor(noise) {
    this.noise = noise; const b = build(); Object.assign(this, b);
    this.pr = program(VS, FS, 'city'); this.pp = program(PVS, PFS, 'points'); this.pl = program(LVS, LFS, 'lines');
    this.ptv = this.vao(b.pts, [[4, 0], [4, 16]], 32, 0); this.lv = this.vao(b.lines, [[3, 0], [3, 12], [4, 24]], 40, 1); this.wv = this.vao(b.wl, [[3, 0], [3, 12], [4, 24]], 40, 1);
    this.np = b.pts.length / 8; this.nl = b.lines.length / 10; this.nw = b.wl.length / 10; this.dial = dialTexture();
    this.verts = b.g.n;
  }
  vao(data, at, stride, div) { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); at.forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); if (div) gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null); return v; }
  static lights(u, L, amb) {
    const P = new Float32Array(32), C = new Float32Array(24); L.forEach((l, i) => { P.set([...l.p, l.r * 1.7], i * 4); C.set(l.c.map(c => c * l.i * 1.05), i * 3); });
    gl.uniform4fv(u.uL, P); gl.uniform3fv(u.uLC, C); gl.uniform1i(u.uLN, L.length); gl.uniform3fv(u.uAmb, amb);
  }
  draw(S, cam, res, clip = -1e9) {
    const { p, u } = this.pr; gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform1f(u.uClip, clip); gl.uniform1f(u.uT, S.t); gl.uniform1f(u.uPulse, S.pulse); gl.uniform1f(u.uDark, S.dark);
    gl.uniform3fv(u.uLed, S.led); gl.uniform3fv(u.uLed2, S.led2); gl.uniform3f(u.uClock, S.clock[0], S.clock[1], 0); City.lights(u, S.lights, S.amb); bindTex(0, this.dial, u.uDial); bindTex(1, this.noise, u.uNoise);
    gl.uniformMatrix4fv(u.uM, false, M.id()); gl.bindVertexArray(this.g.vao); gl.drawArrays(gl.TRIANGLES, 0, this.g.n);
    const c = Math.cos(S.wheel), s = Math.sin(S.wheel), W = new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, ...EYE, 1]);
    gl.uniformMatrix4fv(u.uM, false, W); gl.bindVertexArray(this.w.vao); gl.drawArrays(gl.TRIANGLES, 0, this.w.n);
    gl.bindVertexArray(this.pod.vao); const T = M.id();
    for (const a of this.pods) { T[12] = EYE[0]; T[13] = EYE[1] + Math.sin(a + S.wheel) * 63.4; T[14] = EYE[2] + Math.cos(a + S.wheel) * 63.4; gl.uniformMatrix4fv(u.uM, false, T); gl.drawArrays(gl.TRIANGLES, 0, this.pod.n); }
    // wires
    const l = this.pl; gl.useProgram(l.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(l.u.uVP, false, cam.vp); gl.uniform2f(l.u.uRes, res[0], res[1]); gl.uniform1f(l.u.uClip, clip); gl.uniform3fv(l.u.uLed, S.led); gl.uniform3fv(l.u.uAmb, S.amb);
    gl.uniformMatrix4fv(l.u.uM, false, M.id()); gl.bindVertexArray(this.lv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nl);
    gl.uniformMatrix4fv(l.u.uM, false, W); gl.bindVertexArray(this.wv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nw);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  points(S, cam, res, clip = -1e9) {
    const { p, u } = this.pp; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform2f(u.uRes, res[0], res[1]); gl.uniform1f(u.uClip, clip); gl.uniform1f(u.uT, S.t); gl.uniform1f(u.uPhones, S.phones);
    gl.bindVertexArray(this.ptv); gl.drawArrays(gl.POINTS, 0, this.np);
  }
}

function dialTexture() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), h = N / 2; x.translate(h, h);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, h); g.addColorStop(0, '#fff8e2'); g.addColorStop(1, '#ecd9a6'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, h, 0, 7); x.fill();
  x.strokeStyle = x.fillStyle = '#10182c'; const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r * h, 0, 7); x.stroke(); };
  ring(.985, 8); ring(.9, 3); ring(.64, 4); ring(.3, 2); ring(.07, 12);
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); x.fillRect(-1.5, -h * .97, i % 5 ? 2 : 6, h * .07); x.restore(); }
  for (let i = 0; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); x.fillRect(-1, -h * .64, 2, h * .34); x.font = `600 ${h * .22}px Georgia, "Times New Roman", serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i], 0, -h * .775); x.restore(); }
  x.globalAlpha = .5; for (let i = 0; i < 24; i++) { x.save(); x.rotate(i * Math.PI / 12); x.lineWidth = 1; x.beginPath(); x.arc(0, -h * .47, h * .1, 0, 7); x.stroke(); x.restore(); }
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
}

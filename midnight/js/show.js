// The display, written like a score. T = 0 is the first stroke of midnight.
// 100 bpm, 2.4 seconds to the bar, and every shell is timed to break on the beat.
import { rand, lerp, smooth, clamp, V } from './gl.js';
import { COL } from './fireworks.js';
import { EYE, BEN } from './city.js';

export const BEAT = .6, BAR = 2.4, START = -33, END = 170, FINALE = 64 * BAR;
const bar = b => b * BAR;
const BARGE = [-470, -395, -325, -255, -180], BX = 12;
const HOOK = [[80, 78, 76, 71], [76, 80, 78, 71], [76, 78, 80, 76], [80, 76, 78, 71]], HB = [0, .75, 1.5, 2.5];

// [midi, beats, syllable]; a trailing hyphen joins the next syllable to the same word.
export const VERSE = [[59, 1, 'Should'], [64, 1.5, 'auld'], [64, .5, 'ac-'], [64, 1, 'quaint-'], [68, 1, 'ance'], [66, 1.5, 'be'], [64, .5, 'for-'], [66, 1, 'got'], [68, 1, 'and'], [64, 1.5, 'nev-'], [64, .5, 'er'], [68, 1, 'brought'], [71, 1, 'to'], [73, 3, 'mind?'],
  [73, 1, 'Should'], [71, 1.5, 'auld'], [68, .5, 'ac-'], [68, 1, 'quaint-'], [64, 1, 'ance'], [66, 1.5, 'be'], [64, .5, 'for-'], [66, 1, 'got'], [68, 1, 'and'], [64, 1.5, 'auld'], [61, .5, ''], [61, 1, 'lang'], [59, 1, ''], [64, 3, 'syne?']];
export const CHORUS = [[73, 1, 'For'], [71, 1.5, 'auld'], [68, .5, ''], [68, 1, 'lang'], [64, 1, ''], [66, 1.5, 'syne,'], [64, .5, 'my'], [66, 1, 'dear,'], [73, 1, 'for'], [71, 1.5, 'auld'], [68, .5, ''], [68, 1, 'lang'], [71, 1, ''], [73, 3, 'syne,'],
  [73, 1, "we'll"], [71, 1.5, 'tak'], [68, .5, 'a'], [68, 1, 'cup'], [64, 1, "o'"], [66, 1.5, 'kind-'], [64, .5, 'ness'], [66, 1, 'yet,'], [68, 1, 'for'], [64, 1.5, 'auld'], [61, .5, ''], [61, 1, 'lang'], [59, 1, ''], [64, 3, 'syne.']];
const HAND = ['And', "there's", 'a', 'hand,', 'my', 'trust-', 'y', 'fiere!', 'And', "gie's", 'a', 'hand', "o'", 'thine!', 'And', "we'll", 'tak', 'a right', 'guid\u2011-', 'wil-', 'lie', 'waught', 'for', 'auld', '', 'lang', '', 'syne.'];
const VERSE2 = VERSE.map((n, i) => [n[0], n[1], HAND[i]]);

function lay(start, notes) { let s = bar(start) - BEAT; return notes.map(([m, d, w]) => { const o = { t: s, d: d * BEAT, m, w }; s += o.d; return o; }); }
export const TUNE = [lay(32, VERSE), lay(40, CHORUS), lay(48, VERSE2), lay(56, CHORUS)];
export const MELODY = [...VERSE, ...CHORUS];         // what your taps play
export const LINES = TUNE.flatMap(n => [n.slice(0, 14), n.slice(14)]).map((n, i) => ({ t0: n[0].t - .25, t1: n[13].t + n[13].d - .3, notes: n, cue: i === 4 ? 'Now cross your arms' : '' }));

const C = COL, G = C.gold;
const PAL = [[C.strontium, G], [C.copper, C.magnesium], [C.purple, C.pink], [C.barium, C.lemon], [C.aqua, C.copper], [C.pink, C.magnesium], [C.calcium, C.sodium], [C.magnesium, C.strontium]];

export function choreograph() {
  const L = [], r = rand(31122026); let seed = 100;
  const add = b => { b.seed = ++seed * 7; L.push(b); return b; };
  const shell = (t, kind, x, y, z, pal, o = {}) => { const p = Array.isArray(pal[0]) ? pal : [pal, pal], bz = o.from ?? BARGE.reduce((a, b) => Math.abs(b - z) < Math.abs(a - z) ? b : a); return add({ t, kind, x, y, z, c1: p[0], c2: p[1], lift: { x: BX, y: 2, z: bz, d: o.d || 1.5 + y / 260 }, ...o }); };
  const mine = (t, z, col, o = {}) => add({ t, kind: 'mine', x: BX, y: 3, z, c1: col, c2: o.c2 || G, U: o.U || [0, 1, 0], R: [1, 0, 0], ...o });
  const comets = (t, col, tilt = 0, zs = BARGE) => zs.forEach((z, i) => add({ t: t + Math.abs(i - (zs.length - 1) / 2) * .05, kind: 'comet', x: BX, y: 3, z, c1: col, c2: G, U: V.norm([0, 1, tilt * (i - (zs.length - 1) / 2)]), R: [1, 0, 0] }));
  const wheel = (t, dur, c1, c2, o = {}) => add({ t, kind: 'wheel', x: EYE[0], y: EYE[1], z: EYE[2], c1, c2, R: [0, 0, 1], U: [0, 1, 0], dur, spin: o.spin ?? .5, swirl: o.swirl ?? 0, ...o });
  const fall = (t, dur) => { for (const s of [-1, 1]) add({ t, kind: 'waterfall', x: -116, y: 9, z: s * 13.6, to: [116, 9, s * 13.6], c1: C.magnesium, c2: G, dur }); };
  const say = (t, row, x, y, z, scale, c1, c2, o = {}) => add({ t, kind: 'text', rowName: row, x, y, z, scale, c1, c2, n: 1100, ...o });
  const rx = (a, b) => lerp(a, b, r()), pick = a => a[r() * a.length | 0];

  // ── midnight: 2, the Eye itself for the nought, 2, 7 ──
  wheel(0, 9, G, C.ember, { count: 1.2, bright: 1.15, spin: .9 });
  say(.12, '2', EYE[0], 74, -455, 128, [1, .80, .46], G, { hold: 5.4, bright: 1.25 }); say(.12, '2b', EYE[0], 74, -198, 128, [1, .80, .46], G, { hold: 5.4, bright: 1.25 }); say(.12, '7', EYE[0], 74, -98, 128, [1, .80, .46], G, { hold: 5.4, bright: 1.25 });
  BARGE.forEach((z, i) => { mine(0, z, C.magnesium, { size: 1.2 }); mine(1.2, z, PAL[i][0], { size: 1.1 }); });
  for (let i = 0; i < 7; i++) shell(.35 + i * .13, i % 2 ? 'brocade' : 'chrys', 30 + rx(0, 40), 235 + rx(-15, 45), -560 + i * 95, i % 2 ? [G, C.ember] : PAL[i], { size: 1.05, d: 1.1 });
  // ── twelve strokes, each one bigger than the last ──
  for (let b = 1; b < 12; b++) {
    const t = bar(b), n = 3 + (b * .75 | 0), pal = PAL[(b * 3) % 8], pal2 = PAL[(b * 5 + 1) % 8];
    for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) - .5 : 0; shell(t + Math.abs(f) * .16, ['peony', 'chrys', 'dahlia', 'twotone', 'ring', 'palm', 'crossette', 'willow', 'strobe', 'brocade', 'peony', 'chrys'][b], 10 + rx(-30, 45), 165 + (1 - Math.abs(f) * 2) * 55 + rx(-14, 14), -325 + f * (250 + b * 14), i % 2 ? pal2 : pal, { size: .85 + b * .025 }); }
    comets(t, pal[0], .10); if (b >= 4) for (let q = 1; q < 4; q++) mine(t + q * BEAT, BARGE[(q * 2 + b) % 5], PAL[(q + b) % 8][0], { size: .8 + b * .02 });
    if (b >= 6) for (let q = 0; q < 4; q++) shell(t + (q + .5) * BEAT, pick(['peony', 'ring', 'crackle']), rx(-40, 60), rx(105, 165), rx(-480, -170), PAL[(b + q) % 8], { size: .62 });
  }
  for (let k = 0; k < 16; k++) mine(bar(11) + 1.2 + k * .075, BARGE[k % 5], pick(PAL)[0], { size: .7 + k * .03 });
  // ── the chime becomes the anthem: every hook note is a break, height follows pitch ──
  const Y = m => 120 + (m - 71) * 11;
  for (let b = 12; b < 28; b++) {
    const t = bar(b), i = b - 12, h = HOOK[i % 4], pal = PAL[(i >> 1) % 8], two = i >= 8, sweep = i % 2 ? -1 : 1;
    if (b < 27) h.forEach((m, k) => {
      const z = -325 + sweep * (k - 1.5) * 88; shell(t + HB[k] * BEAT, two ? ['dahlia', 'chrys', 'twotone', 'crossette'][i % 4] : ['peony', 'twotone', 'chrys', 'ring'][i % 4], 15 + rx(-25, 40), Y(m) + (two ? 26 : 0), z, k % 2 ? [pal[1], pal[0]] : pal, { size: .82 + (k === 0 ? .2 : 0) });
      if (two) shell(t + HB[k] * BEAT + .02, 'peony', 15 + rx(-25, 40), Y(m) - 34, -325 - sweep * (k - 1.5) * 88, PAL[(k + i) % 8], { size: .6 });
    });
    if (i % 2 === 0) comets(t, pal[0], .16); else BARGE.forEach((z, j) => mine(t + j * BEAT / 4, z, PAL[(j + i) % 8][0]));
    for (let q = 0; q < 4; q++) if (b < 27) mine(t + (q + .5) * BEAT, BARGE[(q * 3 + b) % 5], pal[1], { size: .62 });
    if (i % 4 === 3 && b < 27) for (let k = 0; k < 3; k++) shell(t + 1.5 * BEAT + k * .1, 'crackle', rx(-20, 50), 215 + rx(-10, 30), -445 + k * 120, [G, C.magnesium], { size: 1.05 });
  }
  wheel(bar(12), 4.6, C.pink, C.purple, { spin: -.8 }); wheel(bar(16), 9, C.aqua, C.copper, { spin: 1.1, swirl: 1.3 }); wheel(bar(20), 9, G, C.strontium, { spin: -1.1, swirl: -1.3 }); wheel(bar(24), 6.8, C.magnesium, C.pink, { spin: 1.6, swirl: 2 });
  fall(bar(20), 11); 
  for (let k = 0; k < 14; k++) shell(bar(27) + k * .11, 'strobe', rx(-60, 90), rx(150, 260), rx(-540, -110), k % 2 ? C.magnesium : G, { size: .8 });
  // ── the hush: one gold willow, then your words ──
  shell(bar(28) + .1, 'brocade', 20, 215, -300, [G, C.ember], { size: 1.55, d: 1.8, bright: .9 });
  // (the message is added at bar 29 by message(), once we know the screen)
  // ── Auld Lang Syne, written across the sky as it's sung ──
  TUNE[0].forEach((n, i) => { const f = ((n.t - bar(32) + BEAT) % (BAR * 4)) / (BAR * 4); shell(n.t, n.d > 1.2 ? 'willow' : 'dahlia', 20, 100 + (n.m - 59) * 9.5, -325 + lerp(-250, 250, f), n.d > 1.2 ? [G, C.ember] : i % 2 ? [C.magnesium, G] : [G, C.sodium], { size: n.d > 1.2 ? .95 : .55, d: 1.7 }); });
  TUNE[1].forEach((n, i) => { const f = ((n.t - bar(40) + BEAT) % (BAR * 4)) / (BAR * 4), p = PAL[(i * 3) % 8]; shell(n.t, n.d > 1.2 ? 'chrys' : 'peony', 20, 108 + (n.m - 59) * 9.5, -325 + lerp(-250, 250, f), p, { size: n.d > 1.2 ? 1.05 : .7, d: 1.7 }); if (n.d > .5) mine(n.t, BARGE[i % 5], p[0], { size: .8 }); });
  for (let k = 0; k < 4; k++) add({ t: bar(43) + k * BEAT, kind: 'shape', rowName: 'heart', x: 20, y: 190 + (k % 2) * 34, z: -475 + k * 100, c1: C.pink, c2: C.strontium, scale: 62, n: 480, lift: { x: BX, y: 2, z: -325, d: 1.8 } });
  for (let k = 0; k < 10; k++) mine(bar(47) + .6 + k * .17, BARGE[k % 5], G, { size: .7 + k * .05 });
  // ── and again, with everything ──
  TUNE[2].forEach((n, i) => { const p = PAL[(i * 5) % 8], big = n.d > .5; shell(n.t, ['chrys', 'crossette', 'twotone', 'palm', 'dahlia'][i % 5], rx(-60, 70), 135 + (n.m - 59) * 8, -325 + Math.sin(i * 1.9) * 170, p, { size: big ? 1 : .7 }); if (big) { shell(n.t + .02, 'peony', rx(-60, 70), 115 + (n.m - 59) * 8, -325 - Math.sin(i * 1.9) * 170, [p[1], p[0]], { size: .75 }); mine(n.t, BARGE[i % 5], p[0]); } });
  wheel(bar(48), 9, C.strontium, G, { spin: 1.3, swirl: 1 }); wheel(bar(52), 9, C.copper, C.magnesium, { spin: -1.3, swirl: -1 }); fall(bar(52), 9);
  for (let k = 0; k < 3; k++) { add({ t: bar(51) + k * BEAT, kind: 'shape', rowName: 'smile', x: 20, y: 200, z: -465 + k * 140, c1: C.sodium, c2: C.calcium, scale: 66, n: 560, lift: { x: BX, y: 2, z: -325, d: 1.8 } }); add({ t: bar(55) + k * BEAT, kind: 'shape', rowName: 'star', x: 20, y: 205, z: -465 + k * 140, c1: C.lemon, c2: C.aqua, scale: 68, n: 480, lift: { x: BX, y: 2, z: -325, d: 1.8 } }); }
  TUNE[3].forEach((n, i) => { const p = PAL[(i * 3 + 2) % 8], k = clamp(i / 27), m = 2 + (k * 2.4 | 0); for (let j = 0; j < m; j++) shell(n.t + j * .03, pick(['chrys', 'brocade', 'peony', 'crackle', 'twotone', 'dahlia']), rx(-90, 80), 130 + (n.m - 59) * 7 + rx(-24, 34), -325 + (j / (m - 1) - .5) * (240 + 200 * k) + rx(-20, 20), j % 2 ? PAL[(i + j) % 8] : p, { size: .8 + k * .35 }); mine(n.t, BARGE[i % 5], p[0], { size: 1.1 }); });
  for (let b = 56; b < 63; b++) { comets(bar(b), PAL[b % 8][0], .2); BARGE.forEach((z, j) => mine(bar(b) + 2 * BEAT + j * .04, z, PAL[(b + j) % 8][0], { size: 1.1 })); }
  wheel(bar(56), 9.4, C.magnesium, C.pink, { spin: 2, swirl: 1.6 }); wheel(bar(60), 9, G, C.magnesium, { spin: -2.4, swirl: -1.8 }); fall(bar(57), 14);
  for (let k = 0; k < 46; k++) { const f = k / 46; shell(bar(62) + 4.6 * Math.pow(f, .8), pick(['peony', 'crackle', 'strobe', 'chrys', 'crossette']), rx(-100, 100), rx(120, 280), rx(-600, -60), pick(PAL), { size: .7 + f * .5 }); }
  for (let k = 0; k < 5; k++) shell(FINALE + 7.4 + k * 1.15, 'willow', rx(-30, 40), 175 + rx(-20, 30), -325 + [0, -150, 140, -60, 80][k], [G, C.ember], { size: .8, bright: .8 });
  // The last chord: gold, from bank to bank, falling for six seconds.
  for (let k = 0; k < 13; k++) { const f = k / 12 - .5; shell(FINALE + Math.abs(f) * .5, 'brocade', rx(-40, 50), 235 + (1 - Math.abs(f) * 2) * 70 + rx(-12, 12), -325 + f * 640, [G, C.ember], { size: 1.55, life: 1.25, bright: .95, d: 1.9 }); }
  BARGE.forEach(z => mine(FINALE, z, C.magnesium, { size: 1.5 })); wheel(FINALE, 6, G, C.ember, { spin: 0, count: 1.1 });
  for (let k = 0; k < 40; k++) shell(FINALE + 3.2 + k * .06, 'strobe', rx(-120, 120), rx(120, 260), rx(-620, -40), C.magnesium, { size: .55, bright: .7 });
  // Shells are written as (depth, height, position along the line). Turn that line so it
  // always runs across the picture, and stretch it to fill the lens of the moment.
  for (const b of L) if (b.lift) {
    const s = shotAt(b.t + .4), fx = s.look[0] - s.eye[0], fz = s.look[2] - s.eye[2], q = Math.hypot(fx, fz) || 1, D = Math.max(200, Math.hypot(20 - s.eye[0], -310 - s.eye[2]));
    const k = clamp(Math.tan(s.h * Math.PI / 360) * D * .66 / 270, .45, 1.35), u = (b.z + 325) * k, d = (b.x - BX) * .9, x = 14 - fz / q * u + fx / q * d, z = -318 + fx / q * u + fz / q * d;
    b.lift = { ...b.lift, x: lerp(BX, x, .6), z: lerp(b.lift.z, z, .6) }; b.x = x; b.z = z;
  }
  L.forEach(b => b.from = b.lift ? b.t - b.lift.d : b.t);
  return L.sort((a, b) => a.from - b.from);
}

// ── cameras ──  [start, eye, look, hfov°] then where it drifts to by the next cut.
const B = [BEN[0], 58, BEN[2]], E = EYE;
export const SHOTS = [
  [START, [92, 13, 344], [-62, 76, -120], 62, [80, 12, 312], [-62, 84, -140], 62],
  [-21.5, [-92, 40, 128], [-172, 57, 38], 40, [-108, 47, 108], [-174, 58, 36], 34],
  [-10.8, [46, 11, 236], [-12, 104, -160], 62, [30, 10, 205], [-12, 112, -160], 62],
  [-.05, [-385, 88, -276], [E[0], 88, -276], 58, [-452, 104, -276], [E[0], 98, -276], 60],
  [bar(3), [84, 9, 330], [-74, 120, -200], 66, [60, 9, 282], [-74, 128, -220], 68],
  [bar(5), [-96, 34, -668], [-10, 104, -230], 64, [-60, 44, -640], [-16, 112, -220], 62],
  [bar(7), [60, 4, -40], [4, 140, -330], 74, [40, 5, -80], [4, 160, -330], 76],
  [bar(9), [-262, 62, 172], [-70, 98, -210], 58, [-236, 78, 150], [-40, 122, -240], 60],
  [bar(12), 'orbit', 370, 175, 0, 5.0, 66],
  [bar(18), [-30, 5, 420], [0, 110, -200], 62, [-20, 46, 70], [10, 150, -330], 70],
  [bar(22), [250, 120, -20], [-10, 120, -330], 66, [262, 96, -210], [-20, 130, -340], 72],
  [bar(25), [-20, 330, -60], [15, 120, -330], 68, [30, 372, -260], [15, 90, -340], 78],
  [bar(28), [40, 10, 250], [2, 128, -220], 62, [22, 9, 214], [2, 134, -220], 62],
  [bar(32) - .7, [40, 9, 300], [-44, 126, -240], 66, [20, 9, 236], [-34, 134, -240], 68],
  [bar(40) - .7, [-120, 30, -690], [0, 120, -260], 64, [-20, 36, -650], [0, 128, -260], 64],
  [bar(44) - .7, [-60, 24, 168], [-10, 128, -260], 66, [30, 24, 152], [-10, 136, -260], 66],
  [bar(48) - .1, 'orbit', 400, 120, 3.4, -3.6, 68],
  [bar(54), [104, 7, 120], [-20, 132, -270], 72, [40, 7, 96], [-10, 146, -290], 74],
  [bar(56) - .1, [-420, 120, 90], [-10, 130, -300], 66, [-360, 128, -40], [-6, 142, -310], 68],
  [bar(60) - .1, [66, 20, 560], [-6, 140, -240], 66, [30, 34, 470], [-6, 158, -260], 70],
  [FINALE - .02, [30, 34, 470], [-6, 158, -260], 70, [10, 150, 720], [0, 178, -300], 74],
  [END, [10, 150, 720], [0, 178, -300], 74, [10, 150, 720], [0, 178, -300], 74],
];
export function shotAt(T) {
  let i = 0; while (i < SHOTS.length - 1 && SHOTS[i + 1][0] <= T) i++;
  const s = SHOTS[i], t1 = i < SHOTS.length - 1 ? SHOTS[i + 1][0] : END, k = clamp((T - s[0]) / (t1 - s[0]));
  if (s[1] === 'orbit') { const [, , R, y, a0, a1, f] = s, a = a0 + (a1 - a0) * k * .55 + 2.6; return { eye: [E[0] * .3 + Math.cos(a) * R, y + Math.sin(k * 3.1) * 34, -315 + Math.sin(a) * R], look: [20, 112, -325], h: f, cut: i }; }
  const q = k * .75 + smooth(0, 1, k) * .25; return { eye: V.mix(s[1], s[4], q), look: V.mix(s[2], s[5], q), h: lerp(s[3], s[6], q), cut: i };
}

// The drones: what they draw, and when. [T, shape, colour top, colour bottom, size]
const WHITE = [.75, .88, 1], ICE = [.2, .55, 1], HOT = [1, .32, .45];
export const DRONES = [[-60, 'cloud', ICE, WHITE, 62], [-27, 'clock', WHITE, [1, .75, .4], 92], [-10.5, '10', WHITE, ICE, 84], ...Array.from({ length: 9 }, (_, i) => [-9.42 + i, String(9 - i), i > 5 ? HOT : WHITE, i > 5 ? [1, .6, .2] : ICE, 88])];
export function dronesAt(T, rows) {
  if (T > .02) return null; let i = 0; while (i < DRONES.length - 1 && DRONES[i + 1][0] <= T) i++;
  const d = DRONES[i], p = DRONES[Math.max(0, i - 1)], slow = i <= 2 ? 3.2 : .42, k = clamp((T - d[0]) / slow);
  return { a: rows[p[1]].row, b: rows[d[1]].row, k, o: [-12, 112, -120], size: lerp(p[4], d[4], k), c1: V.mix(p[3], d[3], k), c2: V.mix(p[2], d[2], k), gain: 2.6, fly: smooth(START, START + 5, T) };
}

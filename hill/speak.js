/* speak.js — a small formant synthesiser. A buzzing source and a hissing source go through
   resonators tuned to where a mouth would resonate for each sound. No samples, no libraries. */
(function (G) {
'use strict';
const { VOW, CON, V } = G.Sounds;
const SR = 22050, FR = 0.005; // sample rate, control frame (s)
// formants 1-3 for vowels
const F = { i: [280, 2250, 2950], y: [285, 1850, 2250], u: [310, 860, 2250], e: [400, 2050, 2650], 'ø': [400, 1600, 2250], o: [430, 830, 2400], 'ə': [500, 1430, 2480], 'ɛ': [560, 1800, 2560], 'ɔ': [600, 930, 2450], 'æ': [700, 1700, 2450], a: [760, 1240, 2550] };
// consonants: formant targets, voicing, noise level, noise bands [centre, bandwidth, gain], base length in ms
const K = {
  p: { f: [220, 850, 2150], burst: [[900, 900, .5]], len: 85, asp: .5 }, b: { f: [200, 850, 2150], bar: 1, burst: [[800, 900, .3]], len: 70 },
  t: { f: [220, 1750, 2700], burst: [[4300, 1700, 1.1]], len: 85, asp: .55 }, d: { f: [200, 1700, 2650], bar: 1, burst: [[3900, 1700, .5]], len: 65 },
  k: { f: [220, 0, 0], velar: 1, burst: [[0, 500, 1.3]], len: 90, asp: .6 }, g: { f: [200, 0, 0], velar: 1, bar: 1, burst: [[0, 500, .6]], len: 70 },
  f: { f: [250, 1000, 2150], n: .30, bands: [[1500, 2500, .5], [7000, 4000, .8]], len: 105 }, v: { f: [240, 1000, 2150], v: .42, n: .12, bands: [[1500, 2500, .5], [6500, 4000, .6]], len: 70 },
  'θ': { f: [260, 1450, 2600], n: .30, bands: [[5600, 2600, .8], [2000, 2500, .25]], len: 105 }, 'ð': { f: [260, 1400, 2600], v: .5, n: .09, bands: [[5600, 2600, .7]], len: 60 },
  s: { f: [260, 1700, 2650], n: 1.0, bands: [[5600, 1100, 1], [7600, 1800, .9]], len: 115 }, z: { f: [250, 1700, 2650], v: .4, n: .55, bands: [[5600, 1100, 1], [7600, 1800, .8]], len: 85 },
  'ʃ': { f: [270, 1850, 2550], n: 1.0, bands: [[2650, 500, 1.1], [3700, 900, .8]], len: 120 }, 'ʒ': { f: [260, 1850, 2550], v: .4, n: .55, bands: [[2650, 500, 1.1], [3700, 900, .7]], len: 85 },
  x: { f: [280, 0, 0], velar: 1, n: .75, bands: [[0, 450, 1.3], [3400, 1500, .25]], len: 105 }, 'ɣ': { f: [280, 0, 0], velar: 1, v: .5, n: .22, bands: [[0, 450, 1]], len: 65 },
  h: { h: 1, len: 70 }, 'ɬ': { f: [330, 1350, 2700], n: .7, bands: [[2900, 700, 1], [4600, 1600, .7]], len: 110 },
  m: { f: [270, 1050, 2150], v: .62, nas: 1, len: 78 }, n: { f: [270, 1500, 2550], v: .62, nas: 1, len: 72 }, 'ɲ': { f: [270, 2150, 2850], v: .62, nas: 1, len: 85 }, 'ŋ': { f: [270, 1850, 2300], v: .6, nas: 1, len: 80 },
  l: { f: [350, 1250, 2750], v: .78, len: 66 }, r: { f: [340, 1180, 1620], v: .74, len: 62 }, j: { f: [270, 2250, 3000], v: .8, len: 62 }, w: { f: [300, 640, 2200], v: .78, len: 66 },
};
// measured, then trimmed so each hiss sits at a natural level against a vowel (s about 9 dB down, f about 19)
const TRIM = { 's': 0.00320, 'ʃ': 0.00500, 'f': 0.01023, 'θ': 0.01216, 'x': 0.02851, 'z': 0.00412, 'v': 0.05957, 'ʒ': 0.01841, 'ɬ': 0.01380, 'ð': .02, 'ɣ': .03 };
const AFF = { 'tʃ': ['t', 'ʃ'], 'dʒ': ['d', 'ʒ'], ts: ['t', 's'], 'kʷ': ['k', 'w'], 'gʷ': ['g', 'w'] };

function units(w) { // split affricates, attach timing
  const out = []; w.forEach(s => { if (AFF[s.p]) AFF[s.p].forEach((p, i) => out.push({ p, l: 0, s: 0, aff: i + 1 })); else out.push({ p: s.p, l: s.l, s: s.s }); });
  return out;
}

function speak(words, voice = {}) {
  const pitch = voice.pitch || 112, tract = voice.tract || 1, rate = voice.rate || 1;
  const fr = []; // frames: {f1,f2,f3,v,h,n,bands,nas}
  const segs = []; words.forEach((w, wi) => { if (wi) segs.push({ p: '_', len: 45 }); units(w).forEach(u => segs.push(u)); });
  const nextVowel = i => { for (let k = i + 1; k < segs.length; k++) if (F[segs[k].p]) return F[segs[k].p]; return null; };
  const prevVowel = i => { for (let k = i - 1; k >= 0; k--) if (F[segs[k].p]) return F[segs[k].p]; return null; };
  segs.forEach((s, i) => { if ((s.p === 'j' || s.p === 'w') && segs[i - 1] && F[segs[i - 1].p] && !(segs[i + 1] && F[segs[i + 1].p])) s.off = 1; });
  // velars take their colour from the vowel next door
  segs.forEach((s, i) => { if (F[s.p]) { s.f = F[s.p]; return; } if (s.off) { s.f = s.p === 'j' ? [370, 2080, 2650] : [430, 900, 2350]; return; } const k = K[s.p]; if (!k) return; let f = (k.f || [500, 1500, 2500]).slice(); if (k.velar) { const v = nextVowel(i) || prevVowel(i) || F['ə']; const f2 = Math.max(1000, Math.min(2350, v[1] * .92 + 220)); f = [k.f[0], f2, Math.max(f2 + 280, 2150)]; } if (k.h) f = (nextVowel(i) || F['ə']).slice(); s.f = f; });
  const total = segs.length; let tMs = 0; const marks = [];
  segs.forEach((s, i) => {
    const k = K[s.p], nx = segs[i + 1], pv = segs[i - 1], last = !nx;
    let len; if (s.p === '_') len = s.len; else if (F[s.p]) { len = s.s === 1 ? 135 : s.s === 2 ? 115 : s.p === 'ə' ? 62 : 82; if (s.l) len *= 1.65; if (last) len *= 1.45; if (nx && K[nx.p] && !K[nx.p].v && !K[nx.p].bar) len *= .88; } else if (s.off) { len = 85 * (last ? 1.4 : 1); } else { len = k.len; if (s.aff === 1) len *= .72; if (last) len *= 1.15; if (pv && !F[pv.p] && pv.p !== '_') len *= .85; }
    len /= rate; const n = Math.max(3, Math.round(len / 1000 / FR)); marks.push([tMs, s]);
    for (let q = 0; q < n; q++) {
      const u = q / n; const fm = { f: s.f || [500, 1500, 2500], v: 0, h: 0, n: 0, bands: null, nas: 0, s: s.s === 1 };
      if (s.p === '_') { /* silence */ }
      else if (F[s.p]) { fm.v = s.s ? 1 : .78; if (last) fm.v *= u > .55 ? Math.max(.05, 1 - (u - .55) / .45) : 1; }
      else if (s.off) { fm.v = last ? Math.max(.05, .9 * (1 - u)) : .85; fm.s = pv.s === 1; }
      else if (k.burst) {
        const rel = Math.max(1, Math.round((k.bar ? 12 : s.aff ? 8 : 40) / 1000 / FR)); const closed = q < n - rel;
        if (closed) { fm.v = k.bar ? .20 : 0; fm.shut = 1; } else { const a = q - (n - rel); if (a < 2) { fm.n = (a ? .5 : 1) * .012; fm.bands = k.burst.map(b => [b[0] || s.f[1], b[1], b[2]]); } if (!k.bar && !s.aff) fm.h = (k.asp || 0) * (nx && F[nx.p] && nx.s ? 1 : .6); if (k.bar) fm.v = .4; }
      } else { fm.v = k.v || 0; fm.n = (k.n || 0) * (TRIM[s.p] || 0) * Math.min(1, u * 4 + .25, (1 - u) * 4 + .25); fm.bands = k.bands && k.bands.map(b => [b[0] || s.f[1], b[1], b[2]]); fm.nas = k.nas ? 1 : 0; if (k.h) fm.h = .8; if (s.p === 'r' && pv && nx && F[pv.p] && F[nx.p]) fm.v *= (u > .3 && u < .7) ? .45 : 1; if (last) fm.v *= 1 - u * .6; }
      fr.push(fm);
    }
    s.end = fr.length;
  });
  for (let i = 0; i < 8; i++) fr.push({ f: fr[fr.length - 1].f, v: 0, h: 0, n: 0, bands: null, nas: 0 });
  // glide the formants: smooth across boundaries, ~35 ms either way
  const smooth = (get, r) => { const a = fr.map(get), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let s = 0, w = 0; for (let k = -r; k <= r; k++) { const j = Math.min(a.length - 1, Math.max(0, i + k)), g = 1 + Math.cos(k / (r + 1) * Math.PI); s += a[j] * g; w += g; } o[i] = s / w; } return o; };
  const f1 = smooth(x => x.f[0], 6), f2 = smooth(x => x.f[1], 7), f3 = smooth(x => x.f[2], 7), av = smooth(x => x.v, 2), ah = smooth(x => x.h, 2), na = smooth(x => x.nas, 3);
  // melody: rise into the stressed syllable, fall away after it
  const si = fr.findIndex(x => x.s), pk = si < 0 ? 5 : si + 8; const f0 = new Float32Array(fr.length); for (let i = 0; i < fr.length; i++) { const d = i - pk; f0[i] = pitch * (1 + .24 * Math.exp(-(d * d) / (2 * (d < 0 ? 180 : 500))) - .20 * i / fr.length); }

  const per = Math.round(SR * FR), N = fr.length * per, out = new Float32Array(N);
  const res = () => ({ a: 0, b: 0, c: 0, y1: 0, y2: 0 }); const set = (r, f, bw) => { const c = -Math.exp(-2 * Math.PI * bw / SR), b = 2 * Math.exp(-Math.PI * bw / SR) * Math.cos(2 * Math.PI * Math.min(f, SR * .47) / SR); r.a = 1 - b - c; r.b = b; r.c = c; }; const run = (r, x) => { const y = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = y; return y; };
  const R = [res(), res(), res(), res(), res()], glot = res(), np = res(), B = [res(), res()]; set(glot, 0, 130); set(np, 270, 90);
  let ph = 0, seed = 12345, prevG = 0, prevN = 0; const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  let vPrev = 0, hPrev = 0, nPrev = 0, jit = 1;
  for (let i = 0; i < fr.length; i++) {
    const sh = fr[i].shut ? 1.6 : 1; set(R[0], f1[i] * tract, 60 + na[i] * 60 + (ah[i] > .2 ? 150 : 0)); set(R[1], f2[i] * tract, 85 + na[i] * 160 * 1); set(R[2], f3[i] * tract, 130 + na[i] * 120); set(R[3], 3450 * tract, 240); set(R[4], 4300 * tract, 320);
    if (fr[i].bands) fr[i].bands.forEach((b, k) => { if (B[k]) { set(B[k], b[0] * (b[0] > 2400 ? 1 : tract), b[1]); B[k].g = b[2]; } }); const nb = fr[i].bands ? fr[i].bands.length : 0;
    for (let q = 0; q < per; q++) {
      const t = q / per, v = vPrev + (av[i] - vPrev) * t, h = hPrev + (ah[i] - hPrev) * t, nz = nPrev + (fr[i].n - nPrev) * Math.min(1, t * 3);
      ph += f0[i] * jit / SR; let imp = 0; if (ph >= 1) { ph -= 1; imp = 1; jit = 1 + noise() * .012; }
      const g = run(glot, imp * 34), dg = g - prevG; prevG = g; const wn = noise(), hp = wn - prevN * .6; prevN = wn;
      let x = dg * v * 1.0 + wn * h * .055 + (v > .3 ? wn * .006 * v : 0);
      let y = x; if (na[i] > .05) y = x * (1 - na[i] * .35) + run(np, x) * na[i] * .5; for (let k = 4; k >= 0; k--) y = run(R[k], y);
      let z = 0; for (let k = 0; k < nb && k < 2; k++) z += run(B[k], hp) * B[k].g;
      out[i * per + q] = y * 1.0 / sh + z * nz * .42;
    }
    vPrev = av[i]; hPrev = ah[i]; nPrev = fr[i].n;
  }
  let mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(out[i])); const gn = mx ? .82 / mx : 1; for (let i = 0; i < N; i++) out[i] *= gn * Math.min(1, i / 120, (N - i) / 400);
  return { data: out, rate: SR, parts: { f1, f2, f3, av, fr } };
}
G.Speak = { speak, SR };
})(typeof window !== 'undefined' ? window : globalThis);

/* audio.js: every sound, made in the browser. Only the radio call is a recording (test/audio/voice.sh). */
(GP => {
  const CALL = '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';
  const { PI, sin, cos, exp, min, max, abs, round, sqrt, tanh } = Math, TAU = PI*2, RATE = 44100, BEAT = .625, hz = m => 440*2**((m - 69)/12), clamp = x => min(1, max(0, x));
  let seed = 27; const rnd = () => (seed = seed*16807 % 0x7fffffff)/0x7fffffff, hiss = () => rnd()*2 - 1;   // always the same
  const buffer = (numberOfChannels, length, sampleRate = RATE) => { const b = new AudioBuffer({ numberOfChannels, length, sampleRate }); [b.L, b.R] = [0, numberOfChannels - 1].map(i => b.getChannelData(i)); return b; };

  /* -- instruments -- */
  /* Draw a spectrum, give each line a random phase, turn it into sound (inverse FFT). Every line fits the loop, so there is no seam. */
  function loop(bits, fills, rate) {
    const n = 1 << bits, out = buffer(2, n, rate), A = new Float32Array(n/2), re = new Float64Array(n), im = new Float64Array(n), rev = k => { let r = 0; for (let b = bits; b--; k >>= 1) r = 2*r + (k & 1); return r; }; for (const f of fills) f(A, out.sampleRate/n);
    for (let k = 1; k < n/2; k++) if (A[k]) { const p = rnd()*TAU, q = rnd()*TAU, x = A[k]*cos(p), y = A[k]*sin(p), u = A[k]*cos(q), v = A[k]*sin(q), i = rev(k), j = rev(n - k); re[i] = x - v; im[i] = y + u; re[j] = x + v; im[j] = u - y; }
    for (let h = 1; h < n; h *= 2) for (let k = 0; k < h; k++) { const c = cos(PI*k/h), s = sin(PI*k/h); for (let a = k; a < n; a += 2*h) { const b = a + h, x = re[b]*c - im[b]*s, y = re[b]*s + im[b]*c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
    let e = 0; for (const a of [re, im]) for (const x of a) e += x*x; e = .186/sqrt(e/2/n); for (let i = 0; i < n; i++) out.L[i] = e*(re[i] + .4*im[i]), out.R[i] = e*(im[i] + .4*re[i]); return out;
  }
  const bump = (f, c, w) => exp(-(((f - c)/w)**2)), air = fn => (A, df) => { for (let k = 28/df | 0; k < A.length; k++) A[k] += fn(k*df); };
  /* Many players on one note: each harmonic smeared a few cents. */
  const many = (f0, cents, shape) => (A, df) => { for (let h = 1, f = f0; f < 11e3; f = ++h*f0) { const w = f0*h**.8*cents/1731/df, c = f/df, g = shape(h, f)/sqrt(w); for (let k = max(1, c - 3*w | 0); k < c + 3*w; k++) A[k] += g*bump(k, c, w); A[round(c)] += g*1.5*sqrt(w); } };
  /* Something you strike: ringing modes [pitch, level, seconds]. */
  function struck(m, sec, modes, knock = 0, soft = .2, wide = .5) {
    const n = sec*RATE | 0, b = buffer(2, n), both = [b.L, b.R]; let p = 0, l = 0;
    for (const [r, a, tau] of modes) both.forEach((d, i) => { const q = exp(-1/(tau*RATE)), w = TAU*(hz(m)*r + i*wide)/RATE, k = 2*q*cos(w); let y = 0, z = a*q*sin(w); for (i = 0; i < n; i++) { d[i] += y; const t = k*z - q*q*y; y = z; z = t; } });
    for (let i = 0; i < n; i++) { l += (hiss() - l)*soft; for (const d of both) { d[i] = (d[i] + knock*l*exp(-i/700))*min(1, i/60, (n - i)/3e3); p = max(p, abs(d[i])); } }
    for (const d of both) for (let i = 0; i < n; i++) d[i] *= .8/p; return b;
  }
  const drawn = (sec, f) => { const b = buffer(1, sec*RATE | 0), n = b.length; for (let i = 0; i < n; i++) b.L[i] = f(i/RATE)*min(1, i/170, (n - i)/1500); return b; };
  const NOTES = { strings: [46,60,74], choir: [60,69], piano: [45,57,69,81], pluck: [54,66], bell: [81], glint: [81], drum: [38] };
  const recipes = {
    strings: m => loop(17, [many(hz(m), 16, (h, f) => (1 + .9*bump(f, 1e3, 350) + 1.2*bump(f, 2700, 700))/h/(1 + (f/3300)**2))]),
    choir: m => loop(17, [many(hz(m), 24, (h, f) => h**-.35*(.05 + bump(f, 640, 170) + .5*bump(f, 1120, 190) + .16*bump(f, 2750, 380) + .5*(h < 2)))]),
    air: () => loop(18, [air(f => f**-.5)]), jet: () => loop(17, [many(88, 9, h => h**-1.5*(h < 9)), many(1180, 14, h => .016*(h < 3))]),
    piano: m => { const f = hz(m), M = []; for (let k = 1; k < 13 && k*f < 7e3; k++) { const a = exp(-k*f/1500)*abs(sin(k*2.75))/k**.7, t = 2.6*(220/f)**.45/(1 + .3*k); M.push([k*sqrt(1 + 4e-4*k*k), a, t*.4], [k*1.0006, a*.5, t*1.5]); } return struck(m, m < 60 ? 5 : 4, M, .5, .05, .25); },
    pluck: m => struck(m, 1.1, [1,2,3,4,5,6,7,8].map(h => [h, h**-1.15*(h % 2 ? 1 : .7), .34/h**.7]), .8, .12),
    bell: m => struck(m, 3.2, [[1,1,.95], [2,.42,.6], [3,.2,.3], [4.02,.22,.32], [5.43,.07,.14], [.5,.1,.7]], .25, .3, .7), glint: m => struck(m, 1.4, [[4,1,.34], [6.02,.5,.2], [8.1,.32,.13], [2,.3,.4]], .3, .6, 1.4),
    drum: () => { let ph = 0, l = 0, m = 0; return drawn(2.2, t => { l += (hiss() - l)*(.02 + .16*exp(-t/.012)); m += (l - m)*.3; ph += TAU*(73.4 + 90*exp(-t/.03))/RATE; return .8*tanh(1.5*(sin(ph)*exp(-t/.36) + .5*sin(ph*1.5)*exp(-t/.12) + 3.4*m*exp(-t/.11))); }); },
    tyre: () => { let ph = 0, s = 0; return drawn(.3, t => { s += (hiss() - s)*.02; ph += TAU*(1150 + 1100*exp(-t/.06) + 2600*s)/RATE; return (.5*sin(ph) + .3*hiss())*exp(-t/.055); }); },
    hum: () => {   // drifts in whole cycles, so the 24-second loop never shows
      const b = loop(19, [air(f => (1 + sqrt(f/900)/2)/(1 + (f/95)**1.25)), many(82, 5, h => [0,50,34,12,6][h] || 0)], 22050), n = b.length;
      [b.L, b.R].forEach((d, c) => { let y = d[n - 1]; for (let i = 0; i < n; i++) { const p = TAU*i/n, x = d[i]; d[i] = (1 + .1*sin(2*p + c))*(x + (1.3 + .7*sin(3*p + 2*c) + .4*sin(7*p - c))*(x - y)); y = x; } }); return b; },
    done: () => struck(81, 1, [[1,1,.34], [2,.16,.2], [3.98,.1,.09], [.5,.2,.3]], .12, .2, .8), start: () => struck(74, 1.6, [[1,1,.5], [2,.2,.3], [3,.06,.16], [.5,.12,.4]]),
    add: () => struck(90, .09, [[1,1,.012], [.5,.6,.016]], .6, .4), nope: () => struck(49, .3, [[1,1,.05], [1.5,.5,.035], [3,.12,.012]], 1.2, .06),
  };
  const made = {}, bank = k => made[k] ??= (NOTES[k] || [0]).map(m => [m, recipes[k](m)]), one = k => bank(k)[0][1];
  const radio = async c => { try { return made.call ??= await c.decodeAudioData(Uint8Array.from(atob(CALL), x => x.charCodeAt(0)).buffer); } catch {} };

  /* -- playing them, live or into the score -- */
  const gain = (v, to) => { const g = new GainNode(to.context, { gain: v }); g.connect(to); return g; }, aim = (p, v, t, k) => p.setTargetAtTime(v, t, k);
  const filt = (type, frequency, Q, to) => { const f = new BiquadFilterNode(to.context, { type: type + 'pass', frequency, Q }); f.frequency.automationRate = 'k-rate'; f.connect(to); return f; };
  /* One sound: attack, hold d (or let it ring), release, rate, start offset, loop. */
  function hit(buffer, to, t, g, { a = 0, d, r = .3, rate = 1, off = 0, loop } = {}) {
    const s = new AudioBufferSourceNode(to.context, { buffer, loop, playbackRate: rate }); s.start(t, off);
    if (!a && d == null && !loop) { s.connect((to.taps ??= {})[g = round(g*50)/50] ??= gain(g, to)); return s; }   // shared gains
    const e = gain(0, to), v = s.env = e.gain; s.connect(e); v.setValueAtTime(0, t); v.linearRampToValueAtTime(g, t + a); if (d != null) aim(v, 0, t + d, r/4), s.stop(t + d + r*1.5); return s;
  }
  const chirps = (to, t, g) => [0, .09].forEach(d => hit(one('tyre'), to, t + d, g - d, { rate: 1 + d }));
  function call(to, t, g, voice) {   // the clip is stored at double speed to save space
    if (!voice) return; const d = voice.duration*2, b = filt('band', 1500, .8, to); hit(voice, to, t, g, { rate: .5 });
    for (const [x, v, hold] of [[-.1,.9,.03], [-.1, .1, d + .14], [d + .05, 1.1, .05]]) hit(one('air'), b, t + x, g*v, { a: .002, d: hold, r: .04, off: hold });
  }

  /* -- the score: 96 to the minute, D major -- */
  // bass, an extra note a finished job may land on, strings; then two beats a letter
  const SHAPES = { D: [38,2,50,57,64,66], d: [38,4,50,57,62,66,69], a: [37,11,49,57,61,64,69], B: [35,2,47,57,62,66], b: [35,9,47,59,62,66,71], G: [31,9,43,59,62,66], g: [31,9,43,59,62,67,71], f: [30,4,42,57,62,66,74], s: [33,11,45,57,62,64,74], A: [33,11,45,57,61,64,76], _: [0,9] };
  const CHORDS = [...'D.a.B.G.s...d.a.b.g.f.sA_...d.a.b.g.fAD.._'].flatMap((k, i) => k === '.' ? [] : [[i*2*BEAT, ...SHAPES[k]]]), chordAt = t => CHORDS.filter(c => c[0] <= t + .02).pop(), fits = (m, [, , extra, ...v]) => m % 12 === extra || v.some(n => (n - m) % 12 === 0);
  // [beat,note, beat,note...] The theme glides down, then lifts; at the end it gets home, and a cello climbs to meet it
  const THEME = [2,81, 3.5,78, 4,76, 8,74, 12,83, 14,81, 16], HOME = [0,81, 2.5,78, 4,76, 8,74, 10,76, 11,78, 12,83, 14,81, 16,78, 18,76, 20,74, 23.5], CELLO = [50,54,57,61,62,59,55,59,62,61,57];
  const LAST = [[0,38,.5], [0,57,.3], [1,69,.42], [2.5,66,.36], [3,64,.4], [3,45,.3], [5,38,.42], [5,50,.3], [5.05,57,.26], [5.1,62,.4], [6,86,.14]], tune = (a, t, f) => { for (let i = 0; i < a.length - 1; i += 2) f(a[i + 1], t + a[i]*BEAT, (a[i + 2] - a[i])*BEAT, i); };
  /* Each finished job gets a note that fits its chord, climbing as the list goes on. */
  function melody(rows) {
    rows = rows.filter(Number.isFinite).sort((a, b) => a - b).slice(0, 24); const n = rows.length, span = min(22, 4*(n - 1)); let last = 0;
    return rows.map((t, i) => { const k = n > 1 ? i/(n - 1) : .5, want = 84 - span/2 + span*k + (i < n - 1 && [0,2.5,1,-1.5][i % 4]); let m = 0; for (let x = 66; x < 100; x++) if (x !== last && fits(x, chordAt(t)) && abs(x - want) < abs(m - want)) m = x; return { t, m: last = m, k }; });
  }

  async function renderScore({ rows = [], calm = false, lite = false } = {}, rate = RATE) {
    for (const k in recipes) if (k !== 'hum') bank(k), await new Promise(r => setTimeout(r));
    const c = new OfflineAudioContext(4, 54*rate, rate), voice = await radio(c), join = new ChannelMergerNode(c, { numberOfInputs: 4 }), bus = {}, todo = []; join.connect(c.destination);
    const path = (p, a, curve = 'exponential') => a.forEach((t, i) => i % 2 || (i ? p[curve + 'RampToValueAtTime'](a[i + 1], t) : p.setValueAtTime(a[1], t)));
    // channels 1 and 2 are dry, 3 and 4 go to the hall; the cloud shuts it all out and one beat opens it again
    const [[out, cloud], [, mist]] = [[0,26], [2,130]].map(([i, f]) => { const s = new ChannelSplitterNode(c), o = filt('high', f, .6, s), l = filt('low', 16e3, .5, o); s.connect(join, 0, i); s.connect(join, 1, i + 1); path(l.frequency, [0,16e3, 10,16e3, 11.3,2600, 14.5,340, 15,340, 15.5,16e3]); return [o, l]; });
    for (const [k, v, wet, ...tone] of [['choir', .34, .8], ['piano', .25, .7], ['bell', .25, .5], ['drum', .32, .2], ['bass', .12, 0], ['work', .26, .5], ['pluck', .23, .3, 15,900, 22.5,1500, 30,3800, 35,3400, 47.5,900],
      ['strings', 1, .45, 0,900, 4,1900, 7,1200, 10,2e3, 15,2400, 22,3200, 29.9,5500, 30,2600, 34.9,1800, 35,8e3, 41,5500, 47.5,2600, 52,900]]) { const f = filt('low', 16e3, .4, cloud); f.connect(gain(wet, mist)); path(f.frequency, tone); bus[k] = gain(v, f); }
    path(bus.strings.gain, [0,.38, 11.4,.36, 11.8,.25, 14.9,.3, 15,.32, 30,.44, 35,.44, 40,.4, 47,.32]);
    // notes join just before they sound, so only those you can hear cost anything
    const feed = t => { while (todo[0]?.[0] < t) todo.shift()[1](); }, note = (k, m, t, g, o) => todo.push([t, () => { const [b, s] = bank(k).reduce((a, b) => abs(b[0] - m) < abs(a[0] - m) ? b : a); hit(s, o?.to || bus[k], t, g, { rate: 2**((m - b)/12), ...o }); }]);
    const held = (k, m, t, d, g, a, r) => note(k, m, t, g, { a, d, r, loop: true, off: rnd()*1.4 }), drum = (t, g, m = 38) => g && note('drum', m, t, calm ? g*.4 : g), bells = (t, step, g, a) => a.forEach((m, i) => note('bell', m, t + i*step, g));
    const low = new OscillatorNode(c, { type: 'triangle' }), bass = gain(0, bus.bass), lean = (...a) => aim(bass.gain, ...a); low.connect(bass); low.start(); path(bass.gain, [0,0, 2,.22, 10,.25, 14.6,.5, 14.95,.2], 'linear');

    CHORDS.forEach(([t, b, , ...v], i) => {
      if (!b) return; aim(low.frequency, hz(b), t, .008); const d = CHORDS[i + 1][0] - t, hero = t === 15 || t === 35, big = t > 34 && t < 47, still = t < 15 || t > 47;
      v.slice(0, lite ? 4 : 5).forEach((m, j) => held('strings', m, t, d, (j ? .2 : still ? .28 : .42)*(big ? 1.35 : 1), hero ? calm ? .5 : .07 : still ? 1.1 : .3, still ? 2.4 : 1.1));
      if (still ? t !== 10 : hero || big) [69,62,57].slice(lite*2).forEach(m => held('choir', m + [0,-1,1,2,-2].find(x => fits(m + x, CHORDS[i])), t, d, big ? .4 : hero ? .3 : .11, hero ? .25 : .8, 1.6));
    });
    // the approach, growing every two bars
    drum(15, 1.3); drum(15, .9, 26); calm || bells(15, .07, .4, [74,81,86]);
    for (let i = 0; i < 48; i++) {
      const t = 15 + i*BEAT/2, e = i % 8, bar = i >> 3, [, b, , ...v] = chordAt(t); lean(e ? i % 2 ? .6 : .72 : .95, t, .012); lean(.42, t + .12, .08); if (lite && i % 2) continue;
      note('pluck', v[[0,2,1,3,2,4,3,1][e]], t, (.5 + i/96)*(e % 3 ? .6 : 1)); drum(t, (e ? e === 4 ? .34 : bar > 1 && e % 4 === 3 ? .22 : bar > 3 ? .13 : 0 : i && .66)*(1 + bar*.08), e % 4 ? b + 12 : b);
    }
    // the flare: one high note held like a breath, and a heartbeat
    held('strings', 81, 30, 4, .13, .5, .6); for (const t of [30,32.5]) drum(t, .5, 33), drum(t + .4, .28, 33);
    // touchdown, and the theme comes home
    for (const a of [[0,30,.15], [1,35,calm ? .15 : .01], [.7,35.6,.5], [.36,47.5,.5], [0,51,.5]]) lean(...a); drum(35, 1.9); drum(35, 1.3, 26); calm || bells(35, .07, .6, [74,78,81,86,90,93,98]);
    for (let i = 0; i < 40; i++) { const t = 35 + i*BEAT/2, e = i % 8, fade = 1 - i/60, [, b, , ...v] = chordAt(t); e % 3 || note('pluck', v[e/3 + 1], t, .8*fade); drum(t, (i && [1.1,0,0,.5,.6,0,0,.46][e])*fade, e % 4 ? b + 12 : b); }
    tune(HOME, 35, (m, t, d) => { const k = t > 47 ? .4 : 1; held('strings', m, t, d, .5*k, .09, .7); note('piano', m, t, .8*k); lite || note('piano', m - 12, t, .5*k); }); CELLO.forEach((m, i) => held('strings', m, 35 + i*1.25, 1.25, i > 9 ? .16 : .42, .14, .8));
    tune(THEME, 0, (m, t, d, i) => { note('piano', m, t, .7); i % 4 || note('piano', m - 24, t + 1.25, .22); }); for (const [b, m, g] of LAST) note('piano', m, 47.5 + b*BEAT, g);
    // their work, as a tune
    const side = [-.35,.35].map(x => { const p = new StereoPannerNode(c, { pan: x }); p.connect(bus.work); return p; });
    melody(rows).forEach(({ t, m, k }, i) => { const o = { to: side[i % 2] }; note('bell', m, t, .7 + .3*k, o); note('glint', m, t, .1 + .3*k, o); lite || note('pluck', m - 12, t, .4, o); });
    // cabin hush, cloud, riser, throttle back, reverse thrust
    const wind = (type, q, tone, g, k = 'air', rate) => { const f = filt(type, tone[1], q, out), s = hit(one(k), f, g[0], 0, { loop: true, off: rnd()*2, rate }); s.stop(g[g.length - 2]); path(f.frequency, tone); path(s.env, g, 'linear'); return s.playbackRate; };
    wind('low', .3, [0,420, 10,600], [0,0, .6,.09, 8,.07, 13,0]); wind('band', .7, [9.5,260, 13,620, 14.9,900], [9.5,0, 12.4,.11, 14.7,.2, 15.25,0]); wind('low', .6, [9.5,90, 15,130], [9.5,0, 13.8,.34, 15.3,0], 'air', .5);
    if (!calm) { wind('band', 1.1, [12,700, 14.95,5200], [12,0, 13.6,.025, 14.9,.15, 15.02,0]); for (const [t, g] of [[15,.09], [35,.2]]) wind('high', .4, [t,2300, t + 3,5600], [t,g, t + .6,g*.42, t + 3.2,0]); }
    wind('band', .6, [29.6,500, 33,380, 35,300], [29.6,0, 30.6,.13, 33,.05, 34.7,.008, 35.1,0]); wind('low', .5, [35.2,180, 36.3,1e3, 37.3,800, 39.2,160], [35.2,0, 36.3,.3, 37.2,.24, 39.3,0]);
    path(wind('low', .3, [29,1600], [29.7,0, 30.5,.17, 32,.1, 34.3,.006, 35.3,.006, 36.3,.14, 37.4,.09, 39.4,0], 'jet'), [29.7,1.1, 31,1.05, 34.6,.55, 35.3,.6, 36.4,1.2, 39.4,.5]);
    chirps(out, 35, calm ? .12 : .42); call(out, 11.4, .34, voice);

    todo.sort((a, b) => a[0] - b[0]); if (c.suspend) for (let t = 1; t < 54; t++) c.suspend(t).then(() => { feed(t + 1.1); c.resume(); }); feed(c.suspend ? 1.1 : 99);
    return finish(await c.startRendering());
  }
  /* The hall: eight delay lines feeding each other, darker each time round: far cheaper than a convolver. Then the fades and a look-ahead limiter. */
  function finish(src) {
    const rate = src.sampleRate, N = src.length, b = buffer(2, N, rate), { L, R } = b, [l, r, X, Y] = [0,1,2,3].map(i => src.getChannelData(i)), M = 16383, damp = min(.9, .42*RATE/rate);
    const [A, B, D] = [[347,113,577,911], [389,131,617,859], [2053,2411,2797,3181,3613,4001,4421,4903]].map(a => a.map(x => ({ n: x*rate/RATE | 0, w: new Float32Array(M + 1), g: 10**(-x/48500), z: 0, v: 0 })));
    const smear = (a, x, i) => { for (const { n, w } of a) { const y = w[i - n & M], z = w[i & M] = x + .62*y; x = y - .62*z; } return x; };
    for (let i = 0; i < N; i++) {
      const x = smear(A, X[i], i), y = smear(B, Y[i], i), t = i/rate, f = min(1, t*3)*clamp((53.9 - t)/2)**2; let s = 0, p = 0, q = 0;
      D.forEach((o, k) => { o.z += (o.w[i - o.n & M] - o.z)*damp; s += o.v = o.z*o.g; const v = k < 4 ? o.v : -o.v; k & 1 ? q += v : p += v; });
      D.forEach((o, k) => o.w[i & M] = o.v - s/4 + (k & 1 ? y : x)); L[i] = f*(l[i] + .36*p); R[i] = f*(r[i] + .36*q);
    }
    const n = Math.ceil(N/64), g = new Float32Array(n + 1).fill(1), cap = (i, x) => { if (x < g[i]) g[i] = x; }; for (let i = 0; i < N; i++) { const p = .84/max(.84, abs(L[i]), abs(R[i])); if (p < 1) cap(i >> 6, p), cap((i >> 6) + 1, p); }
    for (let i = n; i--;) cap(i, g[i + 1] + .05); for (let i = 1; i <= n; i++) cap(i, g[i - 1] + .004); for (let i = 0; i < N; i++) { const j = i >> 6, h = g[j] + (g[j + 1] - g[j])*(i/64 - j); L[i] *= h; R[i] *= h; } return b;
  }

  /* -- live -- */
  let ctx, vol, desk, silent, timer, until = 0, hums, eng, film, muted = false; const busy = () => hums || !document.hidden && (eng || film);
  /* An iPhone on silent mutes Web Audio unless a media element plays too, so a silent one runs while there is something to hear. */
  const now = () => ctx.currentTime, nil = () => {};
  function wake(sec = 1) { if (!ctx) return false; until = max(until, Date.now() + (sec + (document.hidden ? .5 : 20))*1e3); ctx.resume().catch(nil); muted || silent.play().catch(nil); rest(); return true; }
  function rest(at) { clearTimeout(timer); const left = busy() ? 2e4 : (at ?? until) - Date.now(); if (left > 0) timer = setTimeout(() => rest(), left + 50); else silent.pause(), ctx.suspend().catch(nil); }
  function unlock() {
    if (ctx) return busy() && wake();
    ctx = new AudioContext(); vol = gain(+!muted, ctx.destination); const lim = new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 8 }); lim.connect(vol); desk = gain(1, lim); try { navigator.audioSession.type = 'playback'; } catch {}
    silent = new Audio('data:audio/wav;base64,UklGRl4RAABXQVZFZm10IBAAAAABAAEARKwAAESsAAABAAgAZGF0YToRAACA' + 'gICA'.repeat(1470)); silent.loop = true; wake(); document.addEventListener('visibilitychange', () => document.hidden ? hums || rest(0) : busy() && wake());
  }
  const mute = m => { muted = !!m; if (!ctx) return; aim(vol.gain, +!m, now(), .05); m ? silent.pause() : wake(); };
  const drop = (s, sec) => { const t = now(), e = s.env, v = e.value; e.cancelScheduledValues(t); e.setValueAtTime(v, t); aim(e, 0, t, sec/4); s.stop(t + sec*1.5); wake(sec); };
  // [sound, when, level, semitones]. 'done' is the theme's first two notes, so each finished job hums the start of its own landing.
  const CHIMES = { done: [['done', 0, .14], ['done', .17, .16, -3], ['done', .17, .06, -19]], add: [['add', 0, .1]], start: [['start', 0, .18]], nope: [['nope', 0, .3], ['nope', .13, .2, -1]] };
  const chime = kind => { if (!muted && wake(1.6)) for (const [k, d, g, m = 0] of CHIMES[kind] || []) hit(one(k), desk, now() + .015 + d, g, { rate: 2**(m/12) }); };
  const hum = (on, fade = 2) => { if (!ctx || !on === !hums) return; if (on) hums = hit(one('hum'), desk, now(), .42, { a: fade, loop: true }), wake(fade); else drop(hums, fade), hums = null; };
  function playScore(buf, from = 0) { stopScore(.05); if (!ctx || !buf) return false; const t = now() + .03, s = film = hit(buf, vol, t, 1, { a: .01, off: from }); s.from = from; s.zero = t - from; s.onended = () => { if (film === s) film = null; }; return wake(); }
  const stopScore = (fade = .6) => { film && drop(film, fade); film = null; };
  /* Null: not playing, or not allowed to start yet, so run on your own clock. */
  const scoreTime = () => film && now() - film.zero > film.from ? max(film.from, now() - film.zero - min(.3, ctx.outputLatency || ctx.baseLatency || 0)) : null;
  function touch(hard = .5) {
    if (!wake(3)) return; hard = clamp(hard); const t = now(); chirps(desk, t, .1 + .22*hard); hit(one('drum'), desk, t, .2 + .7*hard, { rate: 1 - .3*hard });
    aim(hit(one('air'), filt('low', 240 + 500*hard, .5, desk), t, .25 + .5*hard, { a: .04, d: .35, r: 2.2 }).playbackRate, .5, t, .9);
  }
  function engine(on, power = .5, speed = .5) {
    if (!ctx || !on && !eng) return; const p = clamp(power), v = clamp(speed); if (!on) { for (const e of eng) drop(e[3], .6); eng = null; return; }
    if (!eng) wake(), eng = [['air', 'low'], ['air', 'band'], ['jet', 'low']].map(([k, type], i) => { const f = filt(type, 400, .5, desk), s = hit(one(k), f, now(), 0, { loop: true, off: i }); return [f.frequency, s.env, s.playbackRate, s]; });
    [[160 + 620*p, .12 + .3*p, 1], [320 + 900*v, .02 + .26*v*v, 1], [1800, .07 + .16*p, .6 + .7*p]].forEach((to, i) => to.forEach((x, j) => aim(eng[i][j], x, now(), .09)));
  }
  const voice = async () => { if (!muted && wake(4)) call(desk, now() + .15, .34, await radio(ctx)); };

  GP.audio = { get muted() { return muted; }, set muted(m) { mute(m); }, get ready() { return !!ctx; }, mute, unlock, chime, hum, renderScore, playScore, stopScore, scoreTime, touch, engine, voice, melody, bank };
})(globalThis.GP ??= {});

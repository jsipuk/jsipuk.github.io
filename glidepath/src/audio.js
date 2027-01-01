/* audio.js: every sound in the app, made in the browser. Only the radio call is a recording (test/audio/voice.sh). */
(GP => {
  const CALL = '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';
  const { PI, sin, cos, exp, min, max, abs, round, sqrt } = Math, TAU = PI*2, RATE = 44100, BEAT = .625, hz = m => 440*2**((m - 69)/12), clamp = x => min(1, max(0, x));
  let seed = 27; const rnd = () => (seed = seed*16807 % 2147483647)/2147483647, hiss = () => rnd()*2 - 1;   // the same every time
  const buffer = (chans, n, rate = RATE) => { const b = new AudioBuffer({ length: n, numberOfChannels: chans, sampleRate: rate }); b.L = b.getChannelData(0); b.R = b.getChannelData(chans - 1); return b; };

  /* ── instruments ── */
  function fft(re, im) {
    const n = re.length, c = new Float64Array(n/2), s = new Float64Array(n/2); for (let i = 0; i < n/2; i++) c[i] = cos(TAU*i/n), s[i] = sin(TAU*i/n);
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) for (const a of [re, im]) { const t = a[i]; a[i] = a[j]; a[j] = t; } }
    for (let h = 1; h < n; h *= 2) for (let i = 0; i < n; i += 2*h) for (let a = i, w = 0; a < i + h; a++, w += n/2/h) { const b = a + h, x = re[b]*c[w] - im[b]*s[w], y = re[b]*s[w] + im[b]*c[w]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
  }
  /* Draw a spectrum, give each line a random phase, turn it into sound: a stereo loop with no seam, since every line fits it exactly. */
  function loop(bits, fills, rate) {
    const n = 1 << bits, b = buffer(2, n, rate), A = new Float32Array(n/2), re = new Float64Array(n), im = new Float64Array(n); for (const f of fills) f(A, b.sampleRate/n);
    for (let k = 1; k < n/2; k++) if (A[k]) { const p = rnd()*TAU, q = rnd()*TAU, x = A[k]*cos(p), y = A[k]*sin(p), u = A[k]*cos(q), v = A[k]*sin(q); re[k] = x - v; im[k] = y + u; re[n - k] = x + v; im[n - k] = u - y; }
    fft(re, im); let e = 0; for (const a of [re, im]) for (const x of a) e += x*x; e = .186/sqrt(e/2/n); for (let i = 0; i < n; i++) b.L[i] = e*(re[i] + .4*im[i]), b.R[i] = e*(im[i] + .4*re[i]); return b;
  }
  const bump = (f, c, w) => exp(-(((f - c)/w)**2)), air = fn => (A, df) => { for (let k = 28/df | 0; k < A.length; k++) A[k] += fn(k*df); };
  /* Many players on one note: each harmonic smeared a few cents around a steady core. */
  const many = (f0, cents, shape) => (A, df) => { for (let h = 1, f = f0; f < 11e3; f = ++h*f0) { const w = f0*h**.8*cents/1731/df, c = f/df, g = shape(h, f)/sqrt(w); for (let k = max(1, c - 3*w | 0); k < c + 3*w; k++) A[k] += g*bump(k, c, w); A[round(c)] += g*1.5*sqrt(w); } };
  /* Something you strike: ringing modes [pitch, level, seconds], the right side a hair sharp. */
  function struck(m, sec, modes, knock = 0, soft = .2, wide = .5) {
    const n = sec*RATE | 0, b = buffer(2, n), both = [b.L, b.R]; let p = 0, l = 0;
    for (const [r, a, tau] of modes) both.forEach((d, i) => { const q = exp(-1/(tau*RATE)), w = TAU*(hz(m)*r + i*wide)/RATE, k = 2*q*cos(w); let y = 0, z = a*q*sin(w); for (i = 0; i < n; i++) { d[i] += y; const t = k*z - q*q*y; y = z; z = t; } });
    for (let i = 0; i < n; i++) { l += (hiss() - l)*soft; for (const d of both) { d[i] = (d[i] + knock*l*exp(-i/700))*min(1, i/60, (n - i)/3e3); p = max(p, abs(d[i])); } }
    for (const d of both) for (let i = 0; i < n; i++) d[i] *= .8/p; return b;
  }
  const drawn = (sec, f) => { const b = buffer(1, sec*RATE | 0), n = b.length; for (let i = 0; i < n; i++) b.L[i] = f(i/RATE)*min(1, i/170, (n - i)/1500); return b; };
  const NOTES = { strings: [46, 60, 74], choir: [60, 69], piano: [45, 57, 69, 81], pluck: [54, 66], bell: [81], glint: [81], drum: [38] };
  const recipes = {
    strings: m => loop(17, [many(hz(m), 16, (h, f) => (1 + .9*bump(f, 1e3, 350) + 1.2*bump(f, 2700, 700))/h/(1 + (f/3300)**2))]),
    choir: m => loop(17, [many(hz(m), 24, (h, f) => h**-.35*(.05 + bump(f, 640, 170) + .5*bump(f, 1120, 190) + .16*bump(f, 2750, 380) + .5*(h < 2)))]),
    air: () => loop(18, [air(f => f**-.5)]), jet: () => loop(17, [many(88, 9, h => h**-1.5*(h < 9)), many(1180, 14, h => .016*(h < 3))]),
    piano: m => { const f = hz(m), M = []; for (let k = 1; k < 13 && k*f < 7e3; k++) { const a = exp(-k*f/1500)*abs(sin(k*2.75))/k**.7, t = 2.6*(220/f)**.45/(1 + .3*k); M.push([k*sqrt(1 + 4e-4*k*k), a, t*.4], [k*1.0006, a*.5, t*1.5]); } return struck(m, m < 60 ? 5 : 4, M, .5, .05, .25); },
    pluck: m => struck(m, 1.1, [1, 2, 3, 4, 5, 6, 7, 8].map(h => [h, h**-1.15*(h % 2 ? 1 : .7), .34/h**.7]), .8, .12),
    bell: m => struck(m, 3.2, [[1, 1, .95], [2, .42, .6], [3, .2, .3], [4.02, .22, .32], [5.43, .07, .14], [.5, .1, .7]], .25, .3, .7), glint: m => struck(m, 1.4, [[4, 1, .34], [6.02, .5, .2], [8.1, .32, .13], [2, .3, .4]], .3, .6, 1.4),
    drum: () => { let ph = 0, l = 0, m = 0; return drawn(2.2, t => { l += (hiss() - l)*(.02 + .16*exp(-t/.012)); m += (l - m)*.3; ph += TAU*(73.4 + 90*exp(-t/.03))/RATE; return .8*Math.tanh(1.5*(sin(ph)*exp(-t/.36) + .5*sin(ph*1.5)*exp(-t/.12) + 3.4*m*exp(-t/.11))); }); },
    tyre: () => { let ph = 0, l = 0, s = 0; return drawn(.3, t => { const w = hiss(); l += (w - l)*.35; s += (w - s)*.02; ph += TAU*(1150 + 1100*exp(-t/.06) + 2600*s)/RATE; return (.5*sin(ph) + .35*w - .05*l)*exp(-t/.055); }); },
    hum: () => {   // cabin noise; its level and brightness drift in whole cycles, so the 24-second loop never shows
      const b = loop(19, [air(f => (1 + sqrt(f/900)/2)/(1 + (f/95)**1.25)), many(82, 5, h => [0, 50, 34, 12, 6][h] || 0)], 22050), n = b.length;
      [b.L, b.R].forEach((d, c) => { let y = d[n - 1]; for (let i = 0; i < n; i++) { const p = TAU*i/n, x = d[i]; d[i] = (1 + .1*sin(2*p + c))*(x + (1.3 + .7*sin(3*p + 2*c) + .4*sin(7*p - c))*(x - y)); y = x; } }); return b; },
    done: () => struck(81, 1, [[1, 1, .34], [2, .16, .2], [3.98, .1, .09], [.5, .2, .3]], .12, .2, .8), start: () => struck(74, 1.6, [[1, 1, .5], [2, .2, .3], [3, .06, .16], [.5, .12, .4]]),
    add: () => struck(90, .09, [[1, 1, .012], [.5, .6, .016]], .6, .4), nope: () => struck(49, .3, [[1, 1, .05], [1.5, .5, .035], [3, .12, .012]], 1.2, .06),
  };
  const made = {}, bank = k => made[k] ??= (NOTES[k] || [0]).map(m => [m, recipes[k](m)]), one = k => bank(k)[0][1];
  const radio = async c => made.call ??= await new Promise(ok => { setTimeout(ok, 1500); try { c.decodeAudioData(Uint8Array.from(atob(CALL), x => x.charCodeAt(0)).buffer, ok, () => ok())?.catch?.(() => ok()); } catch { ok(); } });

  /* ── playing them, live or into the score ── */
  const gain = (c, v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filt = (c, type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type + 'pass'; b.frequency.value = f; b.Q.value = q; b.frequency.automationRate = 'k-rate'; b.connect(to); return b; };
  /* One sound: a attack, d hold (left out, it rings), r release, rate pitch, off start point, lp loop. */
  function hit(c, buf, to, t, g, { a = 0, d, r = .3, rate = 1, off = 0, lp = false } = {}) {
    const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; s.loop = lp; s.start(t, off);
    if (!a && d == null && !lp) { s.connect((to.taps ??= {})[g = round(g*50)/50] ??= gain(c, g, to)); return s; }   // plain notes share gains
    const e = gain(c, 0, to), v = s.env = e.gain; s.connect(e); v.setValueAtTime(0, t); v.linearRampToValueAtTime(g, t + a); if (d != null) aim(v, 0, t + d, r/4), s.stop(t + d + r*1.5); return s;
  }
  const aim = (p, v, t, k) => p.setTargetAtTime(v, t, k), chirps = (c, to, t, g) => { hit(c, one('tyre'), to, t, g); hit(c, one('tyre'), to, t + .09, g*.75, { rate: 1.12 }); };
  function call(c, to, t, g, voice) {   // click, voice over static, click
    if (!voice) return; const d = voice.duration, b = filt(c, 'band', 1500, .8, to); hit(c, voice, to, t, g);
    for (const [x, v, hold] of [[-.1, .9, .03], [-.1, .1, d + .14], [d + .05, 1.1, .05]]) hit(c, one('air'), b, t + x, g*v, { a: .002, d: hold, r: .04, off: hold });
  }

  /* ── the score: 96 to the minute, D major ── */
  // bass, one extra note a finished job may land on, then the strings; played two beats a letter: sky, cloud, approach, flare, home
  const SHAPES = { D: [38, 2, 50, 57, 64, 66], d: [38, 4, 50, 57, 62, 66, 69], a: [37, 11, 49, 57, 61, 64, 69], B: [35, 2, 47, 57, 62, 66], b: [35, 9, 47, 59, 62, 66, 71], G: [31, 9, 43, 59, 62, 66], g: [31, 9, 43, 59, 62, 67, 71], f: [30, 4, 42, 57, 62, 66, 74], s: [33, 11, 45, 57, 62, 64, 74], A: [33, 11, 45, 57, 61, 64, 76], _: [0, 9] };
  const CHORDS = [...'D.a.B.G.' + 's...' + 'd.a.b.g.f.sA' + '_...' + 'd.a.b.g.fAD.._'].flatMap((k, i) => k === '.' ? [] : [[i*2*BEAT, ...SHAPES[k]]]), chordAt = t => CHORDS.filter(c => c[0] <= t + .02).pop(), fits = (m, [, , extra, ...v]) => m % 12 === extra || v.some(n => (n - m) % 12 === 0);
  // [beat, note, beat, note...] The theme glides down, then lifts. At the end it finds its way home, and a cello climbs to meet it.
  const THEME = [2, 81, 3.5, 78, 4, 76, 8, 74, 12, 83, 14, 81, 16], HOME = [0, 81, 2.5, 78, 4, 76, 8, 74, 10, 76, 11, 78, 12, 83, 14, 81, 16, 78, 18, 76, 20, 74, 23.5], CELLO = [50, 54, 57, 61, 62, 59, 55, 59, 62, 61, 57];
  const LAST = [[0, 38, .5], [0, 57, .3], [1, 69, .42], [2.5, 66, .36], [3, 64, .4], [3, 45, .3], [5, 38, .42], [5, 50, .3], [5.05, 57, .26], [5.1, 62, .4], [6, 86, .14]], tune = (a, t, f) => { for (let i = 0; i < a.length - 1; i += 2) f(a[i + 1], t + a[i]*BEAT, (a[i + 2] - a[i])*BEAT, i); };
  /* Each finished job gets a note that fits its chord, climbing as the list goes on. */
  function melody(rows) {
    rows = rows.filter(Number.isFinite).sort((a, b) => a - b).slice(0, 24); const n = rows.length, span = min(24, 4*(n - 1)); let last = 0;
    return rows.map((t, i) => { const k = n > 1 ? i/(n - 1) : .5, want = 81 - span/2 + span*k + (i < n - 1 && [0, 2.5, 1, -1.5][i % 4]); let m = 0; for (let x = 62; x < 100; x++) if (x !== last && fits(x, chordAt(t)) && abs(x - want) < abs(m - want)) m = x; return { t, m: last = m, k }; });
  }
  const rowTimes = n => Array.from({ length: n }, (_, i) => 16.25 + round(i*min(4, 43/(n - 1)))*BEAT/2);   // on the eighths, so the work plays in time

  async function renderScore({ rows = [], calm = false, lite = false } = {}, rate = RATE) {
    for (const k in recipes) if (k !== 'hum') { bank(k); await new Promise(r => setTimeout(r)); }
    const c = new (globalThis.OfflineAudioContext || webkitOfflineAudioContext)(4, 54*rate, rate), voice = await radio(c);
    const path = (p, a, curve = 'exponential') => a.forEach((t, i) => i % 2 || (i ? p[curve + 'RampToValueAtTime'](a[i + 1], t) : p.setValueAtTime(a[1], t)));   // [time, value, time, value...]
    // dry sound leaves on channels 1 and 2, the hall's share on 3 and 4; the cloud shuts everything out and one beat opens it again
    const four = c.createChannelMerger(4); four.connect(c.destination);
    const [out, hall] = [[0, 26], [2, 130]].map(([i, f]) => { const s = c.createChannelSplitter(2); s.connect(four, 0, i); s.connect(four, 1, i + 1); return filt(c, 'high', f, .6, s); });
    const [cloud, mist] = [out, hall].map(o => { const f = filt(c, 'low', 16e3, .5, o); path(f.frequency, [0, 16e3, 10, 16e3, 11.3, 2600, 14.5, 340, 15, 340, 15.5, 16e3]); return f; });
    const bus = {}; for (const [k, v, wet, ...tone] of [['choir', .34, .8], ['piano', .25, .7], ['bell', .25, .5], ['drum', .34, .2], ['bass', .12, 0], ['work', .27, .5], ['pluck', .25, .3, 15, 900, 22.5, 1500, 30, 3800, 35, 3400, 47.5, 900],
      ['strings', 1, .45, 0, 900, 4, 1900, 7, 1200, 10, 2e3, 15, 2400, 22, 3200, 29.9, 5500, 30, 2600, 34.9, 1800, 35, 8e3, 41, 5500, 47.5, 2600, 52, 900]]) { const f = filt(c, 'low', 16e3, .4, cloud); f.connect(gain(c, wet, mist)); path(f.frequency, tone); bus[k] = gain(c, v, f); }
    path(bus.strings.gain, [0, .38, 11.4, .38, 11.8, .27, 14.9, .34, 15, .35, 30, .48, 35, .44, 40, .38, 47, .3]);
    // notes are added just before they sound, so only the ones you can hear cost anything
    const todo = [], feed = t => { while (todo[0]?.[0] < t) todo.shift()[1](); }, note = (k, m, t, g, o) => todo.push([t, () => { const [b, s] = bank(k).reduce((a, b) => abs(b[0] - m) < abs(a[0] - m) ? b : a); hit(c, s, o?.to || bus[k], t, g, { rate: 2**((m - b)/12), ...o }); }]);
    const held = (k, m, t, d, g, a, r) => note(k, m, t, g, { a, d, r, lp: true, off: rnd()*1.4 }), drum = (t, g, m = 38) => note('drum', m, t, calm ? g*.45 : g, { a: calm ? .03 : 0 }), bells = (t, step, g, a) => a.forEach((m, i) => note('bell', m, t + i*step, g));

    CHORDS.forEach(([t, , , ...v], i) => {
      const d = CHORDS[i + 1]?.[0] - t, big = t >= 35 && t < 47, far = t < 15 || t > 47, hero = t === 15 || t === 35;
      v.slice(0, lite ? 4 : 5).forEach((m, j) => held('strings', m, t, d, (j ? .2 : t < 15 ? .28 : .42)*(big ? 1.35 : 1), hero ? calm ? .5 : .07 : far ? 1.1 : .3, far ? 2.4 : 1.1));
      if (v[0] && (far && t !== 10 || hero || big)) (lite ? [69] : [57, 62, 69]).forEach(m => held('choir', m + [0, -1, 1, 2, -2].find(x => fits(m + x, CHORDS[i])), t, d, big ? .4 : hero ? .3 : .11, hero ? .25 : .8, 1.6));
    });
    // bass
    const low = gain(c, 0, bus.bass), lean = (...a) => aim(low.gain, ...a); path(low.gain, [0, 0, 2, .22, 10, .25, 14.6, .5, 14.95, .2], 'linear');
    for (const [type, up, g] of [['sine', 0, 1], ['triangle', 12, .24]]) { const o = c.createOscillator(); o.type = type; o.connect(gain(c, g, low)); for (const [t, b] of CHORDS) b && aim(o.frequency, hz(b + up), t, .008); o.start(0); o.stop(53); }
    // breakout and approach, growing every two bars
    drum(15, 1.3); drum(15, .9, 26); calm || bells(15, .07, .4, [74, 81, 86]);
    for (let i = 0; i < 48; i++) {
      const t = 15 + i*BEAT/2, e = i % 8, bar = i >> 3, [, b, , ...v] = chordAt(t); lean(e ? i % 2 ? .6 : .72 : .95, t, .012); lean(.42, t + .12, .08); if (lite && i % 2) continue;
      note('pluck', v[[0, 2, 1, 3, 2, 4, 3, 1][e]], t, (.5 + i/96)*(e % 3 ? .6 : 1)); const g = e ? e === 4 ? .36 : bar > 1 && e % 4 === 3 ? .24 : bar > 3 ? .14 : 0 : i && .7; g && drum(t, g*(1 + bar*.08), e % 4 ? b + 12 : b);
    }
    // the flare: one high note, held like a breath, and a heartbeat
    held('strings', 81, 30, 4, .13, .5, .6); held('strings', 69, 30, 3, .07, .7, 1); for (const t of [30, 32.5]) drum(t, .5, 33), drum(t + .4, .28, 33);
    // touchdown, and the theme comes home
    lean(0, 30, .15); lean(1, 35, calm ? .15 : .01); lean(.7, 35.6, .5); lean(.36, 47.5, .5); lean(0, 51, .5); drum(35, 1.9); drum(35, 1.3, 26); calm || bells(35, .07, .6, [74, 78, 81, 86, 90, 93, 98]); lite || bells(37.5, 2.5, .34, [88, 86, 90, 93, 86]);
    for (let i = 0; i < 40; i++) { const t = 35 + i*BEAT/2, e = i % 8, fade = 1 - i/60, [, b, , ...v] = chordAt(t), g = i && [1.1, 0, 0, .5, .6, 0, 0, .46][e]; e % 3 || note('pluck', v[e/3 + 1], t, .8*fade); g && drum(t, g*fade, e % 4 ? b + 12 : b); }
    tune(HOME, 35, (m, t, d) => { const k = t > 47 ? .4 : 1; held('strings', m, t, d, .5*k, .09, .7); note('piano', m, t, .8*k); lite || note('piano', m - 12, t, .5*k); }); CELLO.forEach((m, i) => held('strings', m, 35 + i*1.25, 1.25, i > 9 ? .16 : .42, .14, .8));
    tune(THEME, 0, (m, t, d, i) => { note('piano', m, t, .7); i % 4 || note('piano', m - 24, t + 1.25, .22); }); for (const [b, m, g] of LAST) note('piano', m, 47.5 + b*BEAT, g);
    // their work, as a tune
    const side = [-.35, .35].map(x => { const p = c.createStereoPanner(); p.pan.value = x; p.connect(bus.work); return p; });
    melody(rows).forEach(({ t, m, k }, i) => { const o = { to: side[i % 2] }; note('bell', m, t, .7 + .3*k, o); note('glint', m, t, .1 + .3*k, o); lite || note('pluck', m - 12, t, .4, o); });
    // outside: cabin hush, cloud, riser, engines easing off, reverse thrust
    const wind = (type, q, tone, g, k = 'air', rate) => { const f = filt(c, type, tone[1], q, out), s = hit(c, one(k), f, g[0], 0, { lp: true, off: rnd()*2, rate }); s.stop(g[g.length - 2]); path(f.frequency, tone); path(s.env, g, 'linear'); return s; };
    wind('low', .3, [0, 420, 10, 600], [0, 0, .6, .09, 8, .07, 13, 0]); wind('band', .7, [9.5, 260, 13, 620, 14.9, 900], [9.5, 0, 12.4, .11, 14.7, .2, 15.25, 0]); wind('low', .6, [9.5, 90, 15, 130], [9.5, 0, 13.8, .34, 15.3, 0], 'air', .5);
    if (!calm) { wind('band', 1.1, [12, 700, 14.95, 5200], [12, 0, 13.6, .025, 14.9, .15, 15.02, 0]); for (const [t, g] of [[15, .09], [35, .2]]) wind('high', .4, [t, 2300, t + 3, 5600], [t, g, t + .6, g*.42, t + 3.2, 0]); }
    wind('band', .6, [29.6, 500, 33, 380, 35, 300], [29.6, 0, 30.6, .13, 33, .05, 34.7, .008, 35.1, 0]); wind('low', .5, [35.2, 180, 36.3, 1e3, 37.3, 800, 39.2, 160], [35.2, 0, 36.3, .3, 37.2, .24, 39.3, 0]);
    path(wind('low', .3, [29, 1600], [29.7, 0, 30.5, .17, 32, .1, 34.3, .006, 35.3, .006, 36.3, .14, 37.4, .09, 39.4, 0], 'jet').playbackRate, [29.7, 1.1, 31, 1.05, 34.6, .55, 35.3, .6, 36.4, 1.2, 39.4, .5]);
    chirps(c, out, 35, calm ? .12 : .42); call(c, out, 11.4, .34, voice);

    todo.sort((a, b) => a[0] - b[0]); if (c.suspend) for (let t = 1; t < 54; t++) c.suspend(t).then(() => { feed(t + 1.1); c.resume(); }); feed(c.suspend ? 1.1 : 99);
    return finish(await new Promise((ok, no) => { c.oncomplete = e => ok(e.renderedBuffer); c.startRendering()?.catch?.(no); }), lite ? 1.9 : 3.3);
  }
  /* The hall: eight delay lines feeding each other, darker each time round (far cheaper than a convolver). Then the fades, and a look-ahead limiter so nothing clips. */
  function finish(four, sec) {
    const rate = four.sampleRate, N = four.length, b = buffer(2, N, rate), { L, R } = b, [l, r, X, Y] = [0, 1, 2, 3].map(i => four.getChannelData(i)), M = 16383, line = x => [x*rate/RATE | 0, new Float32Array(M + 1)];
    const W = [2053, 2411, 2797, 3181, 3613, 4001, 4421, 4903].map(line), G = W.map(w => 10**(-3*w[0]/rate/sec)), lp = W.map(() => 0), v = [...lp], damp = min(.9, .42*RATE/rate), A = [347, 113, 577, 911].map(line), B = [389, 131, 617, 859].map(line);
    const smear = (ps, x, i) => { for (const [n, w] of ps) { const y = w[i - n & M], z = w[i & M] = x + .62*y; x = y - .62*z; } return x; };
    for (let i = 0; i < N; i++) {
      const x = smear(A, X[i], i), y = smear(B, Y[i], i), t = i/rate, f = min(1, t*3)*clamp((53.9 - t)/2)**2; let s = 0; for (let k = 0; k < 8; k++) { const [n, w] = W[k]; lp[k] += (w[i - n & M] - lp[k])*damp; s += v[k] = lp[k]*G[k]; }
      for (let k = 0; k < 8; k++) W[k][1][i & M] = v[k] - s/4 + (k & 1 ? y : x); L[i] = f*(l[i] + .36*(v[0] + v[2] - v[4] - v[6])); R[i] = f*(r[i] + .36*(v[1] + v[3] - v[5] - v[7]));
    }
    const n = Math.ceil(N/64), g = new Float32Array(n + 1).fill(1), cap = (i, x) => { if (x < g[i]) g[i] = x; }; for (let i = 0; i < N; i++) { const p = max(abs(L[i]), abs(R[i])); if (p > .84) cap(i >> 6, .84/p), cap((i >> 6) + 1, .84/p); }
    for (let i = n; i--;) cap(i, g[i + 1] + .05); for (let i = 1; i <= n; i++) cap(i, g[i - 1] + .004); for (let i = 0; i < N; i++) { const j = i >> 6, h = g[j] + (g[j + 1] - g[j])*(i/64 - j); L[i] *= h; R[i] *= h; } return b;
  }

  /* ── live ── */
  let ctx, vol, desk, silent, timer, until = 0, hums, eng, film, muted = false; const busy = () => hums || !document.hidden && (eng || film);
  /* An iPhone on silent mutes Web Audio unless a media element plays too, so a silent one runs alongside, but only while there is something to hear. */
  const now = () => ctx.currentTime, nil = () => {};
  function wake(sec = 1) { if (!ctx) return false; until = max(until, Date.now() + (sec + (document.hidden ? .5 : 20))*1e3); ctx.resume().catch(nil); muted || silent.play().catch(nil); rest(); return true; }
  function rest(at) { clearTimeout(timer); const left = busy() ? 2e4 : (at ?? until) - Date.now(); if (left > 0) timer = setTimeout(() => rest(), left + 50); else silent.pause(), ctx.suspend().catch(nil); }
  function unlock() {
    if (ctx) { if (busy()) wake(); return; } const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ctx = new AC(); vol = gain(ctx, +!muted, ctx.destination); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.connect(vol); desk = gain(ctx, 1, lim); try { navigator.audioSession.type = 'playback'; } catch {}
    silent = new Audio('data:audio/wav;base64,UklGRl4RAABXQVZFZm10IBAAAAABAAEARKwAAESsAAABAAgAZGF0YToRAACA' + 'gICA'.repeat(1470)); silent.loop = true; silent.setAttribute('playsinline', ''); wake(); document.addEventListener('visibilitychange', () => document.hidden ? hums || rest(0) : busy() && wake());
  }
  const mute = m => { muted = !!m; if (!ctx) return; aim(vol.gain, +!m, now(), .05); m ? silent.pause() : busy() && wake(); };
  const drop = (s, sec) => { const t = now(), e = s.env, v = e.value; e.cancelScheduledValues(t); e.setValueAtTime(v, t); aim(e, 0, t, sec/4); s.stop(t + sec*1.5); wake(sec); };
  // [sound, when, level, semitones]. 'done' is the theme's first two notes: every finished job hums the start of its own landing.
  const CHIMES = { done: [['done', 0, .14, 0], ['done', .17, .16, -3], ['done', .17, .06, -19]], add: [['add', 0, .1, 0]], start: [['start', 0, .18, 0]], nope: [['nope', 0, .3, 0], ['nope', .13, .2, -1]] };
  const chime = kind => { if (!muted && wake(1.6)) for (const [k, d, g, m] of CHIMES[kind] || []) hit(ctx, one(k), desk, now() + .015 + d, g, { rate: 2**(m/12) }); };
  const hum = (on, fade = 2) => { if (!ctx || !on === !hums) return; if (on) hums = hit(ctx, one('hum'), desk, now(), .42, { a: fade, lp: true }), wake(fade); else drop(hums, fade), hums = null; };
  function playScore(buf, from = 0) { stopScore(.05); if (!ctx || !buf) return false; const t = now() + .03, s = hit(ctx, buf, vol, t, 1, { a: .01, off: from }), me = film = { s, t, from }; s.onended = () => { if (film === me) film = null; }; return wake(); }
  const stopScore = (fade = .6) => { if (film) drop(film.s, fade); film = null; };
  /* Null: nothing is playing, or the browser hasn't let it start, so run on your own clock. */
  const scoreTime = () => film && now() > film.t ? film.from + max(0, now() - film.t - min(.3, ctx.outputLatency || ctx.baseLatency || 0)) : null;
  function touch(hard = .5) {
    if (!wake(3)) return; hard = clamp(hard); const t = now() + .01; chirps(ctx, desk, t, .1 + .22*hard); hit(ctx, one('drum'), desk, t, .2 + .7*hard, { rate: 1 - .3*hard });
    aim(hit(ctx, one('air'), filt(ctx, 'low', 240 + 500*hard, .5, desk), t, .25 + .5*hard, { a: .04, d: .35, r: 2.2 }).playbackRate, .5, t, .9);
  }
  function engine(on, power = .5, speed = .5) {
    if (!ctx || !on && !eng) return; const t = now(), p = clamp(power), v = clamp(speed); if (!on) { for (const e of eng) drop(e.s, .6); eng = null; return; }
    if (!eng) { eng = [['air', 'low'], ['air', 'band'], ['jet', 'low']].map(([k, type], i) => { const f = filt(ctx, type, 400, .5, desk); return { f: f.frequency, s: hit(ctx, one(k), f, t, 0, { lp: true, off: i }) }; }); wake(); }
    [[160 + 620*p, .12 + .3*p, 1], [320 + 900*v, .02 + .26*v*v, 1], [1800, .07 + .16*p, .6 + .7*p]].forEach((to, i) => { const { f, s } = eng[i]; [f, s.env, s.playbackRate].forEach((x, j) => aim(x, to[j], t, .09)); });
  }
  const voice = async () => { if (!muted && wake(4)) call(ctx, desk, now() + .15, .34, await radio(ctx)); };

  GP.audio = { get muted() { return muted; }, set muted(m) { mute(m); }, get ready() { return !!ctx; }, mute, unlock, chime, hum, renderScore, playScore, stopScore, scoreTime, touch, engine, voice, rowTimes, melody, bank };
})(globalThis.GP ??= {});

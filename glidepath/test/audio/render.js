/* Renders the score in Chromium, writes WAVs and measures them. Node and ffmpeg only.
     node test/audio/render.js [outDir]            everything: 14 rows, none, 20, calm, lite, hum and the small sounds
     node test/audio/render.js [outDir] quick      just the 14-row score
     node test/audio/render.js [outDir] stems      each layer on its own, for balancing                                       */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync, spawnSync } = require('child_process');
const out = path.resolve(process.argv[2] || path.join(require('os').tmpdir(), 'glidepath-audio')), mode = process.argv[3] || 'all', src = f => path.join(__dirname, '../../src', f); fs.mkdirSync(out, { recursive: true });
const dB = x => x > 1e-9 ? 20 * Math.log10(x) : -180, f1 = x => x.toFixed(1).padStart(6);
let fails = 0; const check = (ok, what) => { if (!ok) fails++; console.log((ok ? '  ok    ' : '  FAIL  ') + what); };

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(); p.on('pageerror', e => { console.log('PAGE ERROR', e.message); fails++; }); p.on('console', m => console.log('  page:', m.text()));
  await p.route('http://blank.test/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' })); await p.goto('http://blank.test/');
  for (const f of ['core.js', 'audio.js']) await p.addScriptTag({ path: src(f) });
  await p.evaluate(() => {
    window.nodes = 0; for (const k of Object.getOwnPropertyNames(BaseAudioContext.prototype).filter(k => /^create(?!Buffer$|PeriodicWave)/.test(k))) { const f = BaseAudioContext.prototype[k]; BaseAudioContext.prototype[k] = function (...a) { if (this instanceof OfflineAudioContext) window.nodes++; return f.apply(this, a); }; }
    window.pack = (chans) => { const n = chans[0].length, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { o[2 * i] = chans[0][i]; o[2 * i + 1] = (chans[1] || chans[0])[i]; } const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
    window.both = b => b.numberOfChannels > 1 ? [b.getChannelData(0), b.getChannelData(1)] : [b.getChannelData(0)];
  });
  const wav = (name, b64, rate) => { const f32 = Buffer.from(b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + f32.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(f32.length, 40); const file = path.join(out, name + '.wav'); fs.writeFileSync(file, Buffer.concat([h, f32])); return { file, d: new Float32Array(f32.buffer.slice(f32.byteOffset, f32.byteOffset + f32.length)), rate }; };
  const score = async (name, opts, rate = 44100) => { const r = await p.evaluate(async ([o, rate]) => { window.nodes = 0; const t = performance.now(), b = await GP.audio.renderScore(o, rate), ms = performance.now() - t; return { ms, nodes: window.nodes, len: b.duration, a: pack(both(b)) }; }, [opts, rate]); return { name, ...r, ...wav(name, r.a, rate) }; };
  const rms = (w, a, z) => { let e = 0, i = Math.round(a * w.rate) * 2, n = Math.round(z * w.rate) * 2; const c = n - i; for (; i < n; i++) e += w.d[i] ** 2; return dB(Math.sqrt(e / c)); }, peak = w => { let m = 0; for (const x of w.d) if (Math.abs(x) > m) m = Math.abs(x); return m; }, dc = w => { let s = 0; for (const x of w.d) s += x; return s / w.d.length; };
  const ebur = w => { const t = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', w.file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1e9 }).stderr.toString(), s = t.slice(t.lastIndexOf('Summary')); return { I: +/I:\s+(-?[\d.]+)/.exec(s)[1], LRA: +/LRA:\s+(-?[\d.]+)/.exec(s)[1], TP: +/Peak:\s+(-?[\d.]+|-inf)/.exec(s)[1], M: [...t.matchAll(/t:\s*([\d.]+)\s+TARGET.*?M:\s*(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]) }; };
  const picture = (w, extra = '') => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w.file, '-lavfi', `${extra}showspectrumpic=s=1600x700:mode=combined:scale=log:fscale=log:drange=80:start=30:stop=14000:legend=1`, w.file.replace('.wav', '.png')]);
  const band = (w, t, d, f) => { const n = d * w.rate | 0, i0 = t * w.rate | 0, k = 2 * Math.cos(2 * Math.PI * f / w.rate); let a = 0, c = 0; for (let i = 0; i < n; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * i / n), x = (w.d[2 * (i0 + i)] + w.d[2 * (i0 + i) + 1]) / 2 * h + k * a - c; c = a; a = x; } return dB(Math.sqrt(Math.max(0, a * a + c * c - k * a * c)) * 4 / n); };
  const report = (s, shape = true) => {
    const e = ebur(s), pk = dB(peak(s)); console.log(`\n${s.name}: render ${s.ms.toFixed(0)} ms, ${s.nodes} nodes, peak ${pk.toFixed(2)} dBFS, true peak ${e.TP}, ${e.I} LUFS, range ${e.LRA} LU, DC ${dc(s).toExponential(1)}`);
    const S = { sky: [1, 10], cloud: [12, 14.9], breakout: [15, 17.5], approach1: [15, 20], approach2: [20, 25], approach3: [25, 30], flare: [30, 33.5], breath: [33.5, 34.9], touch: [35, 40], home: [40, 47.5], settle: [47.5, 51], end: [53.92, 54] }, L = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, rms(s, ...v)])); console.log('  ' + Object.entries(L).map(([k, v]) => k + f1(v)).join('  '));
    check(s.len === 54, '54 seconds'); check(pk < -1, 'peak below -1 dBFS'); check(Math.abs(dc(s)) < 1e-3, 'no DC'); check(L.end < -80, 'silent at the end');
    if (shape) { check(e.I >= -19 && e.I <= -16, 'loudness -19 to -16 LUFS'); check(L.breakout > L.cloud + 5, 'breakout well above the cloud'); let q = 99; for (let t = .5; t < 33.4; t += .2) q = Math.min(q, rms(s, t, t + 1.4)); check(L.breath < q, `33.5-34.9 the quietest since the start (next quietest ${q.toFixed(1)})`); check(['approach1', 'approach2', 'approach3', 'home'].every(k => L.touch > L[k]), '35-40 the loudest'); }
    return e;
  };
  const rows = n => p.evaluate(n => GP.audio.rowTimes(n), n), r14 = await rows(14);
  const s = await score('score14', { rows: r14 }), e = report(s); picture(s); for (let t = 0; t < 54; t += 9) console.log('  M ' + String(t).padStart(2) + 's ' + e.M.filter(m => m[0] >= t && m[0] < t + 9).filter((_, i) => i % 5 === 0).map(m => f1(m[1])).join(''));
  { // does each job's note stand clear of the bed? compare its pitch with the same render without rows
    const bed = await score('bed', { rows: r14, mix: { rows: 0 } }), mel = await p.evaluate(r => GP.audio.melody(r), r14), hz = m => 440 * 2 ** ((m - 69) / 12); console.log('\nrow notes: time, midi, level at its pitch with and without the row, the lift'); let low = 99;
    console.log(mel.map(n => { const a = band(s, n.t + .01, .25, hz(n.m)), z = band(bed, n.t + .01, .25, hz(n.m)); low = Math.min(low, a - z); return `  ${n.t.toFixed(2)} ${n.m} ${f1(a)} ${f1(z)} +${(a - z).toFixed(0)}`; }).join('\n')); check(low > 6, `every row note at least 6 dB clear at its own pitch (least ${low.toFixed(1)})`); check(mel.at(-1).m - mel[0].m >= 12, 'the tune climbs an octave or more');
  }
  if (mode === 'stems') for (const k of ['strings', 'choir', 'piano', 'pluck', 'bell', 'drums', 'bass', 'rows', 'fx']) { const w = await score('stem-' + k, { rows: r14, mix: { all: 0, [k]: 1 } }); console.log(k.padEnd(8), [[1, 10], [10, 13], [13, 15], [15, 20], [20, 25], [25, 30], [30, 33.5], [33.5, 34.9], [35, 36], [36, 40], [40, 47.5], [47.5, 52]].map(x => f1(rms(w, ...x))).join(' ')); }
  if (mode === 'all') {
    report(await score('score0', { rows: [] })); report(await score('score20', { rows: await rows(20) })); report(await score('score1', { rows: [20] })); const c = await score('calm', { rows: r14, calm: true }); report(c, false); picture(c);
    check(rms(c, 35, 35.3) < rms(s, 35, 35.3) - 3, 'calm: softer touchdown'); report(await score('lite', { rows: r14, lite: true })); report(await score('lite24k', { rows: r14, lite: true }, 24000), false);
    // hum: levels, and the seam against the rest of it
    const h = await p.evaluate(() => { const t = performance.now(), b = GP.audio.bank('hum')[0][1]; return { ms: performance.now() - t, rate: b.sampleRate, a: pack(both(b)) }; }), w = wav('hum', h.a, h.rate), n = w.d.length / 2; let big = 0, sum = 0; for (let i = 1; i < n; i++) { const d = Math.abs(w.d[2 * i] - w.d[2 * i - 2]); sum += d; big = Math.max(big, d); } const seam = Math.abs(w.d[0] - w.d[2 * n - 2]);
    const lv = Array.from({ length: n / w.rate | 0 }, (_, i) => rms(w, i, i + 1)); console.log(`\nhum: made in ${h.ms.toFixed(0)} ms, ${(n / w.rate).toFixed(1)} s, peak ${dB(peak(w)).toFixed(1)}, level ${Math.min(...lv).toFixed(1)} to ${Math.max(...lv).toFixed(1)} dB`); check(seam < 4 * sum / n && seam <= big, `seam step ${seam.toFixed(4)}, average step ${(sum / n).toFixed(4)}, largest ${big.toFixed(4)}`); check(Math.max(...lv) - Math.min(...lv) < 3.5, 'hum is steady'); picture(w);
    for (const k of ['done', 'done2', 'start', 'add', 'nope', 'tyre', 'drum', 'bell', 'pluck']) { const c = await p.evaluate(k => { const b = GP.audio.bank(k)[0][1]; return { rate: b.sampleRate, sec: b.duration, a: pack(both(b)) }; }, k), w = wav('fx-' + k, c.a, c.rate); console.log(`  ${k.padEnd(6)} ${c.sec.toFixed(2)} s, peak ${dB(peak(w)).toFixed(1)}`); }
  }
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exitCode = fails ? 1 : 0;
})();

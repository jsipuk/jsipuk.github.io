/* Drives the live half of audio.js in Chromium: unlock, small sounds, hum, game sounds, playing a score, going to sleep. node test/audio/live.js */
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(); let bad = 0; p.on('pageerror', e => { bad++; console.log('PAGE ERROR', e.message); });
  await p.route('http://blank.test/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' })); await p.goto('http://blank.test/');
  await p.evaluate(() => { const A = AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.ctx = this; } }; const E = Audio; window.Audio = function (s) { return window.hushed = new E(s); }; const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (to === window.ctx?.destination && !window.meter) { window.meter = new AnalyserNode(ctx, { fftSize: 8192 }); c.call(this, window.meter); } return c.call(this, to, ...a); };
    window.level = async ms => { let m = 0; const d = new Float32Array(8192), end = performance.now() + ms; while (performance.now() < end) { await new Promise(r => setTimeout(r, 40)); meter.getFloatTimeDomainData(d); for (const x of d) m = Math.max(m, Math.abs(x)); } return +(20 * Math.log10(m + 1e-9)).toFixed(1); }; });
  await p.addScriptTag({ path: path.join(__dirname, '../../src/audio.js') });
  const r = await p.evaluate(async () => {
    const A = GP.audio, o = {}, wait = ms => new Promise(r => setTimeout(r, ms)); A.chime('done'); A.hum(true); A.stopScore(); A.engine(true); A.touch(1); o.beforeUnlock = A.ready; A.unlock(); A.unlock(); o.ready = A.ready; await wait(300); o.silence = await level(200);
    for (const k of ['done', 'add', 'start', 'nope']) { A.chime(k); o[k] = await level(700); await wait(900); } A.chime('nonsense');
    for (const h of [0, 1]) { A.touch(h); o['touch' + h] = await level(1200); await wait(1500); } A.voice(); o.voice = await level(3600); A.engine(true, .2, .2); o.engineLow = await level(900); A.engine(true, 1, 1); o.engineHigh = await level(900); A.engine(false); await wait(1500);
    A.hum(true, .3); A.hum(true); o.hum = await level(1500); A.mute(true); await wait(700); o.muted = await level(300); A.mute(false); A.hum(false, .3); await wait(900); o.humOff = await level(300);
    const s = await A.renderScore({ rows: [17, 20], lite: true }, 24000); o.play = A.playScore(s, 34.5); await wait(1000); o.time = +A.scoreTime().toFixed(2); o.score = await level(1000); A.stopScore(.2); o.stopped = A.scoreTime(); A.playScore(s, 53.5); await wait(1000); o.ended = A.scoreTime(); o.awake = ctx.state + ' ' + !hushed.paused; return o; });
  console.log(r); await p.waitForTimeout(24000); const z = await p.evaluate(() => ctx.state + ' ' + hushed.paused); console.log('after 24 quiet seconds:', z);
  const again = await p.evaluate(async () => { GP.audio.chime('done'); return [await level(600), ctx.state]; }); console.log('next chime:', again);
  const ok = !bad && !r.beforeUnlock && r.ready && r.silence < -80 && r.muted < -60 && r.humOff < -60 && r.stopped === null && r.ended === null && r.time > 35 && r.time < 36 && z === 'suspended true' && again[0] > -40 && again[1] === 'running'; console.log(ok ? 'all passed' : 'FAILED'); process.exitCode = ok ? 0 : 1; await b.close();
})();

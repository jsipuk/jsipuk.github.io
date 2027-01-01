// node test/film.js: films the demo, frame by frame, from the real page with the clock in our hands. Needs Playwright and ffmpeg.
//   SCORE=mix.wav node test/film.js   everything, to demo.mp4 (mix.wav: 93 s of sound, landing score from 46 s)          node test/film.js still 12 40 61     a few frames, to look at
const { chromium } = require('playwright'), { execFileSync, spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const root = path.join(__dirname, '..'), out = path.join(root, 'film'), FPS = 30, W = 1280, H = 720, GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--lang=en-GB'];

/* The tour. Each step: when (seconds), and what happens. `to` moves the pointer there over .8 s first. */
const say = t => ({ say: t }), tap = s => ({ tap: s }), LAND = 46;
const CUE = [
  [0, say('Each plane is a project. Closest is due first.')], [4.2, say('The yellow sign is the one thing to do next.')],
  [7.6, { drag: '#ahead', to: 5, over: 3.2 }], [7.8, say('Drag to look ahead. Marlowe Bank has more work than time.')], [12.2, { release: '#ahead' }],
  [13.6, tap('#top [data-tab=add]')], [14.2, say('Type it how you’d say it.')], [14.8, { type: 'Chase Priya for the diagram by Fri', over: 2.2 }], [18.2, tap('#sheet .main')],
  [20.2, tap('#top [data-tab=week]')], [20.5, say('It plans the week around your meetings.')],
  [25.6, tap('#top [data-tab=follow]')], [25.9, say('It knows who’s gone quiet.')], [28.4, tap('main .proj')], [28.8, say('And writes the chaser.')], [32.6, tap('#sheet [data-do=close]')],
  [33.6, tap('#top [data-tab=update]')], [33.9, say('Your manager’s update is already written.')],
  [38.8, tap('#top [data-tab=now]')], [39.2, say('Finish the last job on a project…')], [41.4, tap('.sign [data-do=done]')], [43, say('…and it’s ready to land.')], [LAND, tap('.sign [data-do=land]')], [LAND, say('')]
], END = LAND + 47;

async function shoot(from, to, step = 1, name = n => `${n}.jpg`) {
  const s = http.createServer((q, a) => { a.writeHead(200, { 'content-type': 'text/html' }); a.end(fs.readFileSync(path.join(root, 'index.html'))); }); await new Promise(r => s.listen(0, r));
  const b = await chromium.launch({ args: GL, env: { ...process.env, LANGUAGE: 'en_GB', LANG: 'en_GB.UTF-8' } }), c = await b.newContext({ viewport: { width: W, height: H }, locale: 'en-GB', timezoneId: 'Europe/London', colorScheme: 'light' }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  await p.clock.install({ time: new Date('2027-01-04T09:45:00') }); await p.goto('http://localhost:' + s.address().port); await p.waitForFunction(() => GP.app?.next); await p.evaluate(() => document.fonts.ready); await p.clock.pauseAt(new Date('2027-01-04T09:45:10'));
  await p.evaluate(() => { GP.model.settings(GP.store.S).sound = false; const sc = GP.stage.scene, draw = sc.draw; sc.draw = v => { if (window.__draw) draw.call(sc, v); }; const d = document.createElement('div'); d.id = 'demo'; d.innerHTML = `<style>button:focus-visible{outline:none!important}#demo{position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:B612,Verdana,sans-serif}#demo p{position:absolute;right:20px;bottom:84px;margin:0;max-width:560px;background:#0c0d0e;color:#fff;font-size:23px;line-height:1.35;padding:12px 18px;border-radius:4px}#demo p:empty{display:none}#demo svg{position:absolute;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}html[data-tab=follow] #demo p,html[data-tab=week] #demo p,html[data-tab=update] #demo p,html[data-tab=projects] #demo p{right:auto;left:50%;transform:translateX(-50%);bottom:34px;white-space:nowrap}</style><p></p><svg width="30" height="30" viewBox="0 0 24 24"><path d="M5 2.500l14 12.500-6.600.6 3.700 7-2.700 1.300-3.600-7.200L5 21z" fill="#0c0d0e" stroke="#fff" stroke-width="1.500"/></svg>`; document.body.append(d); window.__ = { pop: () => { for (const o of document.querySelectorAll('dialog[open]')) if (!o.contains(d)) o.append(d); if (!d.isConnected) document.body.append(d); if (!document.querySelector('dialog[open]') && d.parentNode !== document.body) document.body.append(d); } }; });
  let at = [640, 600], next = 0, move = null, typing = null, drag = null; const box = s => p.evaluate(s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2, r.left, r.width]; }, s), ease = k => k * k * (3 - 2 * k), frames = Math.round(to * FPS); 
  for (let n = 0; n < frames; n++) {
    const t = n / FPS, keep = n >= from * FPS && n % step === 0;
    for (const [w, q] of CUE) if (q.tap && Math.abs(w - .8 - t) < .5 / FPS) { const r = await box(q.tap); if (r) move = { a: at, b: [r[0], r[1]], t, d: .7 }; } else if (q.drag && Math.abs(w - .8 - t) < .5 / FPS) { const r = await box(q.drag); move = { a: at, b: [r[2] + 12, r[1]], t, d: .7 }; }
    while (next < CUE.length && CUE[next][0] <= t + 1e-6) { const q = CUE[next++][1]; if ('say' in q) await p.evaluate(s => { document.querySelector('#demo p').textContent = s; }, q.say); if (q.tap) await p.evaluate(s => { const e = document.querySelector(s); if (!e) console.error('no ' + s); e?.click(); }, q.tap); if (q.type) typing = { s: q.type, t, d: q.over }; if (q.drag) drag = { s: q.drag, v: q.to, t, d: q.over }; if (q.release) { await p.evaluate(s => { const e = document.querySelector(s); e.value = 0; e.dispatchEvent(new Event('input', { bubbles: true })); }, q.release); drag = null; } }
    if (typing) { const k = Math.min(1, (t - typing.t) / typing.d); await p.evaluate(v => { const e = document.querySelector('#sheet textarea'); if (e && e.value !== v) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, typing.s.slice(0, Math.round(k * typing.s.length))); if (k >= 1) typing = null; }
    if (drag) { const k = ease(Math.min(1, (t - drag.t) / drag.d)), v = Math.round(k * drag.v), r = await box(drag.s); await p.evaluate(([s, v]) => { const e = document.querySelector(s); if (+e.value !== v) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, [drag.s, v]); const max = await p.evaluate(s => +document.querySelector(s).max, drag.s); at = [r[2] + 12 + (r[3] - 24) * v / max, r[1]]; }
    if (move) { const k = Math.min(1, (t - move.t) / move.d), e = ease(k); at = [0, 1].map(i => move.a[i] + (move.b[i] - move.a[i]) * e); if (k >= 1) move = null; }
    if (!keep && t > LAND + 1 && from > t + .2) { const skip = Math.floor((from - t - .1) * FPS); await p.clock.fastForward(skip * 1000 / FPS); n += skip - 1; continue; }
    await p.evaluate(k => { window.__draw = k; }, keep);
    await p.clock.runFor(Math.round((n + 1) * 1000 / FPS) - Math.round(n * 1000 / FPS));
    await p.evaluate(([x, y, hide]) => { window.__.pop(); const s = document.querySelector('#demo svg'); s.style.transform = `translate(${x - 6}px,${y - 3}px)`; s.style.display = hide ? 'none' : ''; for (const a of document.getAnimations()) { if (a.playState !== 'paused') { a.pause(); a.currentTime = 0; } a.currentTime = +a.currentTime + 1000 / 30; if (a.currentTime >= (a.effect?.getComputedTiming().endTime || 0)) a.finish(); } }, [...at, t > LAND + .3]);
    if (keep) await p.screenshot({ path: path.join(out, name(n)), type: 'jpeg', quality: 93 });
  }
  await b.close(); s.close();
}
module.exports = { LAND, END, FPS };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true }); const a = process.argv.slice(2);
  if (a[0] === 'still') { for (const t of a.slice(1).map(Number)) await shoot(t, t + 1 / FPS, 1, () => `still-${t}.jpg`); return; }
  if (a[0] === 'part') return shoot(+a[1], +a[2], 1, n => `f${String(n).padStart(5, '0')}.jpg`);
  const cuts = [0, 20, LAND, LAND + 17, LAND + 33, END], run = i => new Promise(r => spawn(process.execPath, [__filename, 'part', cuts[i], cuts[i + 1]], { stdio: 'inherit' }).on('exit', r)), q = cuts.slice(1).map((_, i) => i); await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); }));
  const score = process.env.SCORE; execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(out, 'f%05d.jpg'), ...(score ? ['-i', score] : []), '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', ...(score ? ['-c:a', 'aac', '-b:a', '160k'] : []), '-t', String(END), '-movflags', '+faststart', path.join(root, 'demo.mp4')], { stdio: 'inherit' }); console.log('demo.mp4', Math.round(fs.statSync(path.join(root, 'demo.mp4')).size / 1e5) / 10, 'MB');
})();

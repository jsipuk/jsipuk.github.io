// Record trailer clips from the released game, one frame at a time.
//   node scripts/trailer/record.mjs <out-dir> <clip> [--fps 60] [--sheet]
// Writes <out>/<clip>/0001.jpg…, <clip>.pcm (48 kHz stereo) and <clip>.json.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clips } from './clips.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out, name] = process.argv.slice(2);
const flag = (f, d) => (process.argv.includes(f) ? Number(process.argv[process.argv.indexOf(f) + 1]) : d);
const sheet = process.argv.includes('--sheet');
const clip = clips[name];
const fps = flag('--fps', sheet ? 4 : 60);
const seconds = flag('--seconds', clip.seconds);
const skip = flag('--skip', clip.skip ?? 0);
const site = fileURLToPath(new URL('../../../', import.meta.url));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
const server = createServer((q, r) => {
  let path = new URL(q.url, 'http://x').pathname;
  if (path.endsWith('/')) path += 'index.html';
  try {
    let body = readFileSync(join(site, path));
    // Draw at the video's full 1080 px, and let a clip choose how close the camera sits.
    if (path.endsWith('.js')) {
      const was = body.toString();
      body = was.replaceAll('devicePixelRatio||1,2', 'devicePixelRatio||1,5').replace(/(\/224\),)1\.25,3\)/, '$1window.__zoom||1.25,4)');
      if (body === was || !body.includes('__zoom')) throw new Error('the camera line has moved');
    }
    r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch (e) {
    r.writeHead(404).end(String(e));
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/lowbridge/`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: clip.tall ? 740 : 640 }, deviceScaleFactor: sheet ? 1 : clip.scale ?? 3, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(`window.__zoom=${clip.zoom ?? 1.25};localStorage.setItem('lowbridge.settings.v2',JSON.stringify({music:false,tips:2}));window.__day=${JSON.stringify(clip.day ?? '2026-12-26T21:00:00')};`);
await page.addInitScript({ path: fileURLToPath(new URL('./inpage.js', import.meta.url)) });
const wait = async (test) => {
  for (let i = 0; i < 300; i++) {
    if (await page.evaluate(test)) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`waited too long: ${test}`);
};
await page.goto(url);
await wait(() => !!window.lowbridge?.snapshot());
if (clip.save) {
  await page.evaluate(async (env) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('lowbridge', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('saves', 'readwrite');
    tx.objectStore('saves').put(env, 'current');
    await new Promise((r) => (tx.oncomplete = r));
  }, clip.save());
  await page.reload();
  await wait(() => !!window.lowbridge?.snapshot());
}
await page.addStyleTag({ content: `#tip,#caption,#boost-key,.hint{display:none!important}${clip.hud ? '' : '#hud,#pad-zone,.controls,#toast{opacity:0!important}'}${clip.css ?? ''}` });
await new Promise((r) => setTimeout(r, 400));
const tapOn = (sel) => page.evaluate((q) => {
  const e = document.querySelector(q);
  const r = e.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 3, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  e.dispatchEvent(new PointerEvent('pointerdown', o));
  e.dispatchEvent(new PointerEvent('pointerup', o));
  e.click();
}, sel);
const settle = (n = 6) => page.evaluate(async (k) => {
  // Saves are real promises; give them real time between steps.
  for (let i = 0; i < k; i++) {
    reel.step(1000 / 60);
    await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  }
}, n);
const kit = { page, tapOn, settle, run: (fn, arg) => page.evaluate(fn, arg), snap: () => page.evaluate(() => window.lowbridge.snapshot()) };
if (!clip.title) {
  await tapOn(clip.daily ? '#title-daily' : '#title-play');
  await wait(() => document.getElementById('title').hidden);
}
await page.evaluate(() => reel.freeze());
await settle(4);
await clip.ready?.(kit);

if (skip) await page.evaluate((n) => (reel.until((_, end = (window.__t ??= reel.now() + n)) => reel.now() >= end - 1, 60)), skip * 1000);
const dir = join(out, name);
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const from = await page.evaluate(() => reel.now());
const total = Math.round(seconds * fps);
const log = [];
const cues = [...(clip.cues ?? [])];
for (let i = 0; i < total; i++) {
  while (cues.length && i / fps >= cues[0][0] - 1e-6) await cues.shift()[1](kit);
  // Always simulate at 60 a second, whatever the frame rate of the pictures.
  await page.evaluate((n) => reel.step(1000 / 60, n), 60 / fps);
  await page.screenshot({ path: join(dir, `${String(i + 1).padStart(4, '0')}.jpg`), type: 'jpeg', quality: sheet ? 80 : 95 });
  if (sheet || i % 6 === 0) {
    const s = await kit.snap();
    const v = s.vehicle ?? s.player;
    log.push({ t: +(i / fps).toFixed(2), x: Math.round(v.x), y: Math.round(v.y), v: Math.round(v.speed ?? 0), mode: s.mode, p: s.pursuit && Math.round(Math.hypot(s.pursuit.x - v.x, s.pursuit.y - v.y)), left: s.daily?.left.length, tide: s.tide && +s.tide.level.toFixed(2), boost: s.boost.on });
  }
}
const to = await page.evaluate(() => reel.now());
if (!sheet) {
  const pcm = await page.evaluate(([a, b]) => reel.sound(a, b), [from, to]);
  if (pcm) writeFileSync(join(out, `${name}.pcm`), Buffer.from(pcm, 'base64'));
}
writeFileSync(join(out, `${name}.json`), JSON.stringify({ fps, total, errors, log }));
console.log(`${name}: ${total} frames, errors ${errors.length ? errors.join('; ') : 0}`);
if (sheet) for (const l of log) console.log(JSON.stringify(l));
await browser.close();
server.close();

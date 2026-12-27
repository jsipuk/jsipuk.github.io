// Cut the recorded clips into the trailer.
//   node scripts/trailer/cut.mjs <reel-dir> sound                 writes sound.f32
//   node scripts/trailer/cut.mjs <reel-dir> stills 0.1,1.5,24.8   writes stills/
//   node scripts/trailer/cut.mjs <reel-dir> frames 0 450          writes cut/ (run a few ranges side by side)
//   node scripts/trailer/cut.mjs <reel-dir> encode <file.mp4>
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [reel, job, a, b] = process.argv.slice(2);
const here = fileURLToPath(new URL('./', import.meta.url));
const src = fileURLToPath(new URL('../../src/', import.meta.url));

if (job === 'encode') {
  const ff = (...args) => {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' });
    if (r.status) throw new Error(r.stderr.slice(-1500));
    return r.stderr;
  };
  const raw = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', join(reel, 'sound.f32')];
  // Set it to the level phones and social apps expect: -14 LUFS, peaks held under -1.5 dB.
  const loud = (af) => Number(ff(...raw, '-af', `${af}ebur128`, '-f', 'null', '-').match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:\s+-?[\d.]+ LUFS)/)[1]);
  const limit = 'alimiter=limit=0.74:attack=2:release=80:level=false';
  let gain = -14 - loud('');
  for (let i = 0; i < 4; i++) gain += -14 - loud(`volume=${gain}dB,${limit},`);
  const level = `volume=${gain}dB,${limit}`;
  ff(
    '-framerate', '60', '-i', join(reel, 'cut', '%04d.jpg'), ...raw,
    '-vf', 'scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-maxrate', '8M', '-bufsize', '16M', '-profile:v', 'high', '-level', '4.2', '-g', '120',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-af', level, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', '30', '-movflags', '+faststart', '-metadata', 'title=Lowbridge After Dark', a,
  );
  console.log(`sound turned by ${gain.toFixed(1)} dB; wrote ${a}`);
  process.exit(0);
}

const { chromium } = createRequire(import.meta.url)('playwright');
const types = { '.js': 'text/javascript', '.ts': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const page0 = `<!doctype html><style>
@font-face{font-family:"Barlow Condensed";font-weight:600;src:url(/src/fonts/barlow-condensed-600.woff2)}
@font-face{font-family:"Barlow Condensed";font-weight:800;src:url(/src/fonts/barlow-condensed-800.woff2)}</style>`;
const server = createServer((q, r) => {
  const path = new URL(q.url, 'http://x').pathname;
  try {
    if (path === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end(page0);
    const file = path.startsWith('/reel/') ? join(reel, path.slice(6)) : path.startsWith('/src/') ? join(src, path.slice(5)) : join(here, path);
    let body = readFileSync(file);
    if (path.endsWith('.ts')) body = stripTypeScriptTypes(body.toString());
    r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch (e) {
    r.writeHead(404).end(String(e));
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
if (job === 'sound') {
  const s = await page.evaluate(async () => (await import('/sound.js')).render());
  writeFileSync(join(reel, 'sound.f32'), Buffer.from(s, 'base64'));
} else {
  await page.evaluate(async () => {
    window.pic = await import('/picture.js');
    await window.pic.ready;
  });
  const dir = join(reel, job === 'stills' ? 'stills' : 'cut');
  mkdirSync(dir, { recursive: true });
  const list = job === 'stills' ? a.split(',').map((t) => Math.round(Number(t) * 60)) : Array.from({ length: b - a }, (_, i) => Number(a) + i);
  for (const n of list) {
    const s = await page.evaluate((k) => window.pic.jpeg(k), n);
    writeFileSync(join(dir, `${String(job === 'stills' ? n : n + 1).padStart(4, '0')}.jpg`), Buffer.from(s, 'base64'));
  }
}
await browser.close();
server.close();
console.log(`${job} done`);

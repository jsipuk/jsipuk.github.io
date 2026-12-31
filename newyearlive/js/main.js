import { initGL, gl, noiseTexture, V, M, clamp, smooth, lerp, rand } from './gl.js';
import { Earth, midnightIn } from './earth.js';
import { City, EYE, BEN } from './city.js';
import { Fireworks, COL } from './fireworks.js';
import { Renderer, camera } from './render.js';
import { choreograph, shotAt, dronesAt, LINES, MELODY, START, END, FINALE, BAR, BEAT } from './show.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), body = document.body, view = $('view');
const store = { get: k => { try { return localStorage.getItem('midnight.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('midnight.' + k, v); } catch {} } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── which midnight ──
const today = new Date(), YEAR = today.getMonth() === 0 && today.getDate() < 3 ? today.getFullYear() : today.getFullYear() + 1;
const OPENED = Date.now(), LOCAL = new Date(YEAR, 0, 1).getTime();                       // midnight on this device's own clock
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London', PLACE = ZONE.includes('/') && !/^Etc/.test(ZONE) ? ZONE.split('/').pop().replace(/_/g, ' ') : 'your time zone';

let state = 'loading', t = 0, T = START, last = performance.now(), cam = null, prevT = -99, cursor = 0, score = [], shake = 0;
let earth, city, fw, R, noise, dive = 0, rise = 0, real = false, message = '', freeze = false, seeded = false;
let intro = 0, world = Date.now(), scrubbing = false, home = 12, drag = null, steer = [0, 0], idle = 0, played = 0, firstTap = false, finished = false;
let rung = false, manual = false;
let kind = 'any', noteAt = 0, pal = 0, touches = new Map(), smokes = [], nextIdle = 0, wheelA = 0, adapt = 1;

function setState(s) { state = s; body.dataset.state = s; $('kit').inert = s !== 'play'; $('orbit').inert = s !== 'orbit'; idle = 0; delete body.dataset.idle; }
function sorry(m) { $('sorry').textContent = m; $('sorry').hidden = false; $('orbit').inert = true; }

// ── size and quality ──
const Q = { scale: Math.min(devicePixelRatio || 1, 2), level: 0 };
function fit() {
  const w = innerWidth, h = innerHeight, cap = Math.sqrt(2.6e6 / (w * h)); const s = Math.min(Q.scale, cap);
  view.width = Math.max(2, Math.round(w * s)); view.height = Math.max(2, Math.round(h * s)); R.resize(view.width, view.height);
}
const took = [];
function pace(ms) {      // the median, so one hitch while a shader compiles doesn't cost you the picture
  if (freeze || ms > 400) return; took.push(ms); if (took.length < 40) return; const a = took.sort((x, y) => x - y)[20]; took.length = 0;
  if (a > 23 && Q.level < 6) { Q.level++; Q.scale = Math.max(.5, Math.min(Q.scale, Math.sqrt(2.6e6 / (innerWidth * innerHeight))) * .84); fw.density = Math.max(.45, fw.density * .85); if (Q.level >= 2) R.q.msaa = 2, R.q.puffs = .5; if (Q.level >= 4) R.q.msaa = 0, R.q.ref = .35; fit(); }
}

// ── the world clock ──
const two = n => String(n).padStart(2, '0'), hhmm = ms => { const d = new Date(ms); return two(d.getHours()) + ':' + two(d.getMinutes()); };
const names = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
let shown = '', newsKey = '';
function tellTime() {
  const now = Date.now(), left = LOCAL - now, h = $('count');
  let s; if (left > 0) { const q = Math.ceil(left / 1000), d = Math.floor(q / 86400); s = d > 0 ? d + ':' + two(Math.floor(q / 3600) % 24) + ':' + two(Math.floor(q / 60) % 60) + ':' + two(q % 60) : Math.floor(q / 3600) + ':' + two(Math.floor(q / 60) % 60) + ':' + two(q % 60); } else s = String(YEAR);
  if (s !== shown) {
    shown = s; h.innerHTML = [...s].map(c => c === ':' ? '<b>:</b>' : `<i>${c}</i>`).join(''); h.classList.toggle('long', s.length > 8); $('mini').textContent = left > 0 ? s : '';
    if (state === 'orbit') $('until').textContent = left > 0 ? `until ${YEAR} in ${PLACE}` : `has reached ${PLACE}. Happy New Year.`;
  }
  const done = earth.cities.filter(c => c.at <= world), next = earth.cities.find(c => c.at > world), k = done.length + '|' + (next ? next.at : 0) + scrubbing;
  if (k !== newsKey && state === 'orbit' && intro >= 1) {
    newsKey = k; const at = next && names(earth.cities.filter(c => c.at === next.at).slice(0, 3).map(c => c.name));
    const newest = [...new Set(done.slice(-3).reverse().map(c => c.name))];
    $('news').textContent = !done.length ? `Kiritimati, in the Pacific, gets there first, at ${hhmm(earth.first)} your time.` : next ? `It's already ${YEAR} in ${names(newest)}. Next: ${at}, at ${hhmm(next.at)} your time.` : `It's ${YEAR} everywhere on Earth.`;
  }
}
const spanA = () => earth.first - 1800e3;
function scrubTo(ms) { const s = $('scrub'), v = clamp((ms - spanA()) / 60000, 0, 1560); s.value = v; s.style.setProperty('--at', v / 15.6 + '%'); }

// ── going places ──
function begin(realTime = false) {
  if (state === 'dive' || state === 'show' && !realTime) return; real = realTime; finished = false;
  message = ($('message').value.trim() || 'Happy New Year').slice(0, 26); store.set('words', $('message').value.trim());
  audio.decode().catch(() => {}); audio.stop(); fw.clear(); smokes = [];
  fw.gentle = $('gentle').checked; lyric(null); cue('');
  if (state === 'play' || state === 'show') { startShow(realTime ? (Date.now() - LOCAL) / 1000 : START + 4); return; }
  dive = 0; dived = { lat: earth.lat, lon: earth.lon, dist: earth.dist, off: [...earth.off] }; diveTo = 'show'; setState('dive'); keepAwake();
}
let dived = null, diveTo = 'show';
function freeplay() { if (state !== 'orbit') return; audio.decode().catch(() => {}); fw.gentle = $('gentle').checked; fw.clear(); smokes = []; dive = 0; dived = { lat: earth.lat, lon: earth.lon, dist: earth.dist, off: [...earth.off] }; diveTo = 'play'; setState('dive'); keepAwake(); }
function arrive() { if (diveTo === 'play') { setState('play'); played = t; firstTap = false; noteAt = 0; nextIdle = t + 1.5; cue('Tap the sky. Each tap plays the next note of Auld Lang Syne.', 6500); } else startShow(real ? (Date.now() - LOCAL) / 1000 : START); }
function startShow(at) { setState('show'); fw.clear(); smokes = []; T = at; prevT = at - .001; LINES.forEach(l => l.told = false); rewind(); if (audio.ready) audio.play(T, .6); }
function rewind() { cursor = 0; seeded = false; fw.clear(); while (cursor < score.length && score[cursor].from < T) { const b = score[cursor++]; if (b.t + 8 > T) fw.add({ ...b, heard: b.t < T }); } fw.prune(T); smokes = score.filter(b => b.t > T - 13 && b.t < T).map(puffs); }
function leave() { audio.stop(1.2); lyric(null); cue(''); fw.clear(); toOrbit(false); }
function toOrbit(fromShow) { finished = fromShow; rise = 0; const [d, off] = framing(); dived = { lat: 40, lon: 10, dist: d, off }; world = Date.now(); intro = 1; earth.lat = 51.5; earth.lon = -.12; earth.dist = 1.03; earth.off = [0, 0]; setState('rise'); }
const framing = () => innerWidth / innerHeight < 1 || innerWidth < 700 ? [lerp(7.0, 4.6, clamp((innerWidth / innerHeight - .45) / .55)), [0, .50]] : [3.75, [.36, .06]];

// ── words ──
function say(text, at, C) {
  text = text.replace(/\s+/g, ' ').trim().toUpperCase(); if (!text) return []; const asp = C.asp; let lines = [text];
  if (asp < .9 && text.length > 7 && text.includes(' ')) { const w = text.split(' '); let best = 1e9; const max = text.length > 15 && w.length > 2 ? 3 : 2; const cut = (i, acc, n) => { if (i === w.length) { const m = Math.max(...acc.map(a => a.length)); if (m < best) best = m, lines = acc.slice(); return; } if (acc.length < n) cut(i + 1, [...acc, w[i]], n); if (acc.length) cut(i + 1, [...acc.slice(0, -1), acc[acc.length - 1] + ' ' + w[i]], n); }; cut(0, [], max); }
  else if (text.length > 17 && text.includes(' ')) { const m = text.length / 2; let k = -1; for (let i = 0; i < text.length; i++) if (text[i] === ' ' && Math.abs(i - m) < Math.abs(k - m)) k = i; lines = [text.slice(0, k), text.slice(k + 1)]; }
  const z = -230, dist = Math.hypot(C.eye[0], C.eye[2] - z), half = Math.tan(C.fovy / 2) * dist, wide = half * asp * 2 * .86, rows = lines.map((l, i) => fw.glyph('w' + (say.n = (say.n || 0) + 1) + i, l));
  const cap = Math.min(...rows.map(r => wide / r.w), 62, half * .7 / lines.length), mid = C.eye[1] + (C.look[1] - C.eye[1]) * dist / Math.max(1, Math.hypot(C.look[0] - C.eye[0], C.look[2] - C.eye[2])) + half * (asp < 1 ? .30 : .36), P = [[COL.magnesium, COL.gold], [COL.gold, COL.pink], [COL.magnesium, COL.aqua]];
  return lines.map((l, i) => ({ t: at + i * .22, kind: 'text', x: 0, y: Math.max(cap * .8 + 26, mid) + ((lines.length - 1) / 2 - i) * cap * 1.42, z, scale: cap, row: rows[i].row, n: 1600, c1: P[i][0], c2: P[i][1], hold: 4.4, seed: 900 + i + say.n * 3, lift: { x: 12, y: 2, z: -255, d: 1.5 } }));
}
let lineNow = null;
function lyric(line, at) {
  const el = $('lyric'); if (!line) { if (lineNow) { lineNow = null; el.classList.remove('show'); } return; }
  if (line !== lineNow) { lineNow = line; el.textContent = ''; let word = null; line.spans = line.notes.map((n, i) => { const s = document.createElement('span'); s.textContent = n.w.replace(/-$/, ''); el.append(s); if (n.w && !n.w.endsWith('-') && i < line.notes.length - 1) el.append(' '); return s; }); el.classList.add('show'); }
  line.notes.forEach((n, i) => { const on = at >= n.t - .02, cur = on && at < n.t + n.d; const s = line.spans[i]; let c = cur ? 'now' : on ? 'sung' : ''; if (s.className !== c) s.className = c; if (cur && !n.w && i) line.spans[i - 1].className = 'now'; });
}
let cueT = 0; function cue(m, ms = 4200) { const c = $('cue'); if (m) c.textContent = m; c.classList.toggle('show', !!m); clearTimeout(cueT); if (m) cueT = setTimeout(() => c.classList.remove('show'), ms); }

// ── one frame ──
const puffs = b => { const s = b.size || 1, up = b.k ? b.k.mode === 3 : b.kind === 'mine' || b.kind === 'comet' || b.kind === 'gerb', wide = b.kind === 'waterfall', wh = b.kind === 'wheel'; return { t: b.t, x: wide ? 0 : b.x, y: up ? 28 : b.y, z: b.z, r: up ? 26 * s : wide ? 60 : wh ? 80 : b.kind === 'text' ? 40 : 66 * s, n: up ? 2 : s > .85 ? 6 : 4, a: up ? .8 : 1, seed: (b.seed || 1) % 997 }; };
function launch(b) { fw.add(b); return b; }
function voice(b, level) {
  const d = Math.hypot(cam.eye[0] - b.x, cam.eye[1] - b.y, cam.eye[2] - b.z), pan = V.dot(cam.x, V.norm([b.x - cam.eye[0], b.y - cam.eye[1], b.z - cam.eye[2]])) * 1.2; audio.bang(b.kind, b.size || 1, d, pan, level);
}
function lens(shot) { const asp = view.width / view.height, h = shot.h * Math.PI / 180; const fy = asp >= 1 ? 2 * Math.atan(Math.tan(h / 2) / Math.max(asp, 1.45)) : Math.min(1.32, 2 * Math.atan(Math.tan(h / 2) / Math.max(asp, .62))); return [asp, fy]; }
function clockHands(ms) { const d = new Date(ms), m = d.getMinutes() + d.getSeconds() / 60, h = d.getHours() % 12 + m / 60; return [h / 12 * 2 * Math.PI, m / 60 * 2 * Math.PI]; }

function london(dt, shot, time, music) {
  const [asp, fy] = lens(shot); let eye = shot.eye, look = shot.look;
  if (asp < 1.2 && V.len(V.sub(look, eye)) > 260) look = V.mix(look, [30, look[1], -300], clamp((1.2 - asp) * 1.2) * .85);      // tall screens frame the wheel, wide ones the tower too
  if (shot.cut === 3 && asp < 1.2) {        // on a tall screen, step back until all of 2027 fits either side of the wheel
    const back = Math.max(0, 276 / (Math.tan(fy / 2) * asp) - (EYE[0] - eye[0])); eye = [eye[0] - back, eye[1] + back * .34, eye[2] + 9]; look = [look[0], look[1] + back * .5, look[2] + 9];
  }
  const hand = calm ? .15 : 1; eye = [eye[0] + Math.sin(t * .43) * .5 * hand, eye[1] + Math.sin(t * .61) * .22 * hand, eye[2]]; look = [look[0] + Math.sin(t * .37) * 1.6 * hand + steer[0], look[1] + Math.cos(t * .31) * 1.1 * hand + steer[1], look[2]];
  if (shake > .01 && !calm) { look = [look[0] + (Math.random() - .5) * shake * 5, look[1] + (Math.random() - .5) * shake * 5, look[2]]; shake *= Math.exp(-dt * 7); }
  cam = camera(eye, look, fy, asp, Math.sin(t * .29) * .006 * hand);
  fw.prune(time); smokes = smokes.filter(s => s.t > time - 13); if (smokes.length > 70) smokes.splice(0, smokes.length - 70);
  const L = fw.lights(time), amb = [0, 0, 0]; for (const l of L) for (let i = 0; i < 3; i++) amb[i] += l.c[i] * l.i * .007;
  const lum = amb[0] + amb[1] + amb[2]; adapt += (1 / (1 + lum * .55) - adapt) * (freeze ? 1 : Math.min(1, dt * 5));
  const beat = music ? Math.pow(1 - (time / BEAT % 1 + 1) % 1, 3) : .25 + .25 * Math.sin(t * 1.4), bar = Math.floor(time / BAR);
  let led = [.16, .34, 1], led2 = [.55, .7, 1], dark = 1, phones = .5;
  if (music && time >= 0) { const W = [[1, .3, .08], [1, .1, .35], [.45, .12, 1], [.06, .4, 1], [.05, .95, .6], [1, .62, .12]]; led = W[(bar % 6 + 6) % 6]; led2 = W[((bar + 2) % 6 + 6) % 6]; phones = 1; if (time > 28 * BAR && time < 40 * BAR) led = [1, .55, .16], led2 = [1, .8, .5], phones = 1.7; if (time > FINALE) led = [1, .55, .16], led2 = [1, .75, .4]; }
  else if (music) { phones = smooth(-14, -4, time); if (time > -10) { const n = Math.floor(time) & 1; led = n ? [1, .12, .1] : [.9, .92, 1]; led2 = n ? [.9, .92, 1] : [1, .12, .1]; } dark = time > -1.05 ? .10 : 1; }
  if (music && time >= 0 && time < .5) dark = .1 + time * 1.8;
  wheelA += dt * .02;
  const S = { t: time, lights: L, amb, stars: 1 - clamp(amb[1] * 3), pulse: music ? beat : beat * .4, dark, led, led2, clock: clockHands(music && !real ? LOCAL + time * 1000 : Date.now()), wheel: wheelA, phones, smoke: smokes, drones: music ? dronesAt(time, fw.rows) : null };
  R.london(S, cam, city, fw); return S;
}

function frame(now) {
  if (manual) return; if (!freeze) requestAnimationFrame(frame); const raw = now - last; last = now; const dt = freeze ? 0 : Math.min(.08, raw / 1000); t += dt; if (gl.isContextLost()) return; pace(raw); step(dt);
}
function step(dt) {
  const clock = Date.now(); let fade = [0, 0, 0, 0], blur = 0, exposure = 1;
  // The real thing: if this page is open at 23:59:22, it goes on its own. It cuts in on a show you started
  // too early, and if your phone was asleep at midnight it joins the display part-way through.
  if (!freeze && !manual && !rung && OPENED < LOCAL - 6000 && clock < LOCAL + 120000 && (state === 'orbit' ? clock > LOCAL - 38200 : (state === 'play' || state === 'show') && clock > LOCAL - 32500)) {
    rung = true; begin(true); if (audio.ctx?.state !== 'running') cue('Tap for sound', 9000);
  }
  if (!lock && clock > lockAt) { lockAt = clock + 20000; keepAwake(); }

  if (state === 'loading' || state === 'orbit' || state === 'dive' || state === 'rise') {
    const [D, off] = framing();
    if (state === 'dive') {
      dive += dt / (calm ? 2.6 : 4.8); const k = smooth(0, 1, Math.min(1, dive)), lon = dived.lon + ((-.12 - dived.lon + 540) % 360 - 180) * smooth(0, .62, dive); earth.lat = lerp(dived.lat, 51.5, smooth(0, .62, dive)); earth.lon = lon;
      earth.dist = 1 + Math.exp(lerp(Math.log(dived.dist - 1), Math.log(.016), Math.pow(k, .92))); earth.off = V.mix([...dived.off, 0], [0, 0, 0], k).slice(0, 2); earth.roll = Math.sin(k * 3.14) * .35; blur = smooth(.35, 1, dive) * .32; const w = smooth(.74, .97, dive); fade = [.10, .085, .10, w];
      if (dive >= 1) { earth.roll = 0; arrive(); return step(0); }
    } else if (state === 'rise') {
      rise += dt / 4.6; const k = smooth(0, 1, Math.min(1, rise)); earth.lat = lerp(51.5, dived.lat, k); earth.lon = lerp(-.12, dived.lon, k); earth.dist = 1 + Math.exp(lerp(Math.log(.03), Math.log(dived.dist - 1), k)); earth.off = [dived.off[0] * k, dived.off[1] * k]; blur = (1 - smooth(0, .5, rise)) * .25; fade = [.10, .085, .10, 1 - smooth(0, .26, rise)];
      if (rise >= 1) { setState('orbit'); home = earth.lon; shown = newsKey = ''; if (finished) { $('startText').textContent = 'Play it again'; cue('Happy New Year', 7000); } }
    } else {
      earth.dist += (D - earth.dist) * Math.min(1, dt * 3); if (earth.fresh === undefined) { earth.fresh = 1; earth.dist = D; earth.off = off; } earth.off = [lerp(earth.off[0], off[0], Math.min(1, dt * 3)), lerp(earth.off[1], off[1], Math.min(1, dt * 3))];
      const live = Date.now(); if (intro < 1) { intro = state === 'loading' && !earth.loaded ? 0 : Math.min(1, intro + dt / (calm ? .1 : 12)); const a = spanA(); world = live > a ? lerp(a, live, 1 - Math.pow(1 - intro, 1.35)) : live; if (intro >= 1) home = earth.lon; }
      else if (!scrubbing) world = live;
      const front = (Date.UTC(YEAR, 0, 1) - world) / 86400000 * 360, aim = clamp(front, -178, 178) - 14;
      if (drag) {} else if (Math.abs(earth.vx) + Math.abs(earth.vy) > .01) { earth.lon += earth.vx * dt * 60; earth.lat = clamp(earth.lat + earth.vy * dt * 60, -75, 75); earth.vx *= Math.exp(-dt * 2.4); earth.vy *= Math.exp(-dt * 2.4); }
      else if (intro < 1 || scrubbing) { const d = (aim - earth.lon + 540) % 360 - 180; earth.lon += d * Math.min(1, dt * (scrubbing ? 3 : 2.2)); earth.lat += (22 - earth.lat) * Math.min(1, dt); }
      else earth.lon += dt * .55;
      if (!scrubbing) scrubTo(world);
    }
    earth.tick(world, t, dt, state !== 'orbit'); tellTime(); earth.draw(R, t); label(); exposure = 1.25;
  } else if (state === 'show') {
    const at = audio.time(); if (!freeze) { if (at !== null) { T += dt; const e = at - T; T += Math.abs(e) > .12 ? e : e * .12; } else { T += dt; if (real) { const e = (Date.now() - LOCAL) / 1000 - T; T += Math.abs(e) > .12 ? e : e * .12; } if (audio.ready && audio.ctx?.state === 'running' && !audio.zero) audio.play(T); } }
    while (cursor < score.length && score[cursor].from <= T) launch({ ...score[cursor++] });
    let shot = shotAt(T); const drop = 1 - smooth(START, START + 5.5, T);
    if (!seeded && T > 29 * BAR - 1.8 && T < 30 * BAR) { seeded = true; const [asp, fy] = lens(shotAt(29.5 * BAR)), s = shotAt(29.5 * BAR); say(message, Math.max(T + .2, 29 * BAR - .1), { eye: s.eye, look: s.look, asp, fovy: fy }).forEach(launch); }
    if (drop > 0) shot = { eye: V.add(shot.eye, [-300 * drop * drop, 2300 * drop * drop * drop, 700 * drop * drop]), look: V.add(shot.look, [0, -60 * drop, 60 * drop]), h: shot.h };
    fade = [.10, .085, .10, 1 - smooth(START, START + 1.7, T)];
    for (const b of fw.live) if (!b.heard && b.t <= T) { b.heard = true; if (b.t > prevT - .3 && !freeze) voice(b, .42); smokes.push(puffs(b)); }
    if (prevT < 0 && T >= 0 || prevT < FINALE && T >= FINALE) shake = 1;
    const S = london(dt, shot, T, true); prevT = T;
    const g = fw.gentle ? .25 : 1; exposure = 1.08 * adapt + g * (T >= 0 ? 1.2 * Math.exp(-T * 5) : 0) + g * (T >= FINALE ? .8 * Math.exp(-(T - FINALE) * 3.5) : 0);
    const line = LINES.find(l => T >= l.t0 - .3 && T < l.t1 + .25); lyric(line || null, T); if (line && line.cue && !line.told) { line.told = true; cue(line.cue, 5200); }
    const out = smooth(END - 7, END - .4, T); if (out > 0) fade = [.10, .085, .10, out]; if (T >= END) { lyric(null); audio.stop(3); fw.clear(); toOrbit(true); }
  } else if (state === 'play') {
    const drop = 1 - smooth(0, 3.4, t - played); let shot = { eye: [22, 10, 300], look: [2, 128, -300], h: 62 }; if (drop > 0) shot = { eye: V.add(shot.eye, [0, 1500 * drop ** 3, 500 * drop * drop]), look: V.add(shot.look, [0, -90 * drop, 0]), h: 62 }; fade = [.10, .085, .10, 1 - smooth(0, 1.2, t - played)];
    if (!firstTap && t > nextIdle) { nextIdle = t + 1.6 + Math.random() * 2; auto(); }
    for (const b of fw.live) if (!b.heard && b.t <= t) { b.heard = true; voice(b, firstTap ? 1 : .5); smokes.push(puffs(b)); }
    for (const [, p] of touches) if (!p.big && t - p.t > .45) { p.big = true; cue('Let go', 900); }
    london(dt, shot, t, false); exposure = 1.08 * adapt; tellTime(); if (tapLine && t - tapLine.at > 3.5) { lyric(null); }
  }
  steer = [steer[0] * Math.exp(-dt * 1.2), steer[1] * Math.exp(-dt * 1.2)];
  if (state === 'show' && !freeze && (idle += dt) > 3) body.dataset.idle = '';
  R.present({ exposure, glow: state === 'show' || state === 'play' ? .17 : .20, fade, t, blur: calm ? 0 : blur, centre: [.5 + earth.off[0] / 2, .5 + earth.off[1] / 2] });
}

// City names, as their midnights arrive.
const pool = Array.from({ length: 9 }, () => { const s = document.createElement('span'); s.style.opacity = 0; $('labels').append(s); return s; });
function label() {
  const taken = []; pool.forEach((s, i) => { const l = earth.labels[i], a = l ? t - l.t : 99; let on = l && a < 2.6 && (state === 'orbit' || state === 'loading' || state === 'rise'), p = on && earth.project(l.c.n); const x = p ? p[0] * innerWidth + 14 : 0, y = p ? p[1] * innerHeight - 26 : 0; if (p && (taken.some(q => Math.abs(q[0] - x) < 120 && Math.abs(q[1] - y) < 20) || x > innerWidth - 90 || y < 8 || (innerWidth < 700 && y > innerHeight * .34))) p = null; if (p) taken.push([x, y]); s.style.opacity = p ? clamp(a * 6) * clamp((2.6 - a) * 2) : 0; if (p) { if (s.textContent !== l.c.name) s.textContent = l.c.name; s.style.transform = `translate(${x}px,${y}px)`; } });
}

// ── your fireworks ──
const KIT = [['any', 'Surprise', 'M16 6v5M16 21v5M6 16h5M21 16h5M9 9l3.4 3.4M19.6 19.6 23 23M23 9l-3.4 3.4M12.4 19.6 9 23'], ['peony', 'Peony', 'M16 9v.01M16 23v.01M9 16h.01M23 16h.01M11 11h.01M21 21h.01M21 11h.01M11 21h.01M16 16h.01M16 5v.01M16 27v.01M5 16h.01M27 16h.01'], ['willow', 'Willow', 'M16 8c-5 0-9 6-10 17M16 8c5 0 9 6 10 17M16 8c-3 2-4 9-4 17M16 8c3 2 4 9 4 17'], ['palm', 'Palm', 'M16 26c0-6 0-10 0-14M16 12c-3-4-7-4-10-1M16 12c3-4 7-4 10-1M16 12c-4-1-7 2-8 6M16 12c4-1 7 2 8 6'], ['ring', 'Ring', 'M16 7a9 9 0 1 0 .01 0'], ['heart', 'Heart', 'M16 25C4 17 7 8 12 8c2.500 0 4 2 4 3.500C16 10 17.500 8 20 8c5 0 8 9-4 17z'], ['star', 'Star', 'm16 6 3 7 7.500.6-5.700 5 1.800 7.400L16 22l-6.600 4 1.800-7.400-5.700-5L13 13z'], ['smile', 'Smile', 'M16 6a10 10 0 1 0 .01 0M12 13v1M20 13v1M11 18c2 4 8 4 10 0'], ['crackle', 'Crackle', 'm8 8 2 2M24 8l-2 2M8 24l2-2M24 24l-2-2M16 5v3M16 24v3M5 16h3M24 16h3M14 14l4 4M18 14l-4 4'], ['wheel', 'The Eye', 'M16 6a10 10 0 1 0 .01 0M16 6v20M6 16h20M9 9l14 14M23 9 9 23']];
$('shells').innerHTML = KIT.map(([k, n, d]) => `<button type="button" role="radio" data-k="${k}" aria-checked="${k === 'any'}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg>${n}</button>`).join('');
$('shells').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; for (const x of $('shells').children) x.setAttribute('aria-checked', x === b); });
const PALS = [['strontium', 'gold'], ['copper', 'magnesium'], ['purple', 'pink'], ['barium', 'lemon'], ['aqua', 'copper'], ['pink', 'magnesium'], ['calcium', 'sodium'], ['gold', 'ember'], ['magnesium', 'strontium']].map(p => p.map(c => COL[c]));
let tapLine = null;
function fireAt(px, py, o = {}) {
  const now = state === 'show' ? T : t, n = M.xf(cam.inv, [px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, 1]), d = V.norm(V.sub(n, cam.eye)), f = V.norm([cam.look[0] - cam.eye[0], 0, cam.look[2] - cam.eye[2]]);
  const far = state === 'show' ? 420 : 590, k = far / Math.max(.2, V.dot(d, f)); let p = V.add(cam.eye, V.mul(d, k)); const [c1, c2] = PALS[pal = (pal + 1 + (Math.random() * 3 | 0)) % PALS.length], s = o.size || .9;
  let K = kind === 'any' ? ['peony', 'chrys', 'dahlia', 'twotone', 'willow', 'palm', 'crossette', 'ring', 'brocade', 'crackle', 'strobe'][Math.random() * 11 | 0] : kind;
  if (p[1] < 34) { for (let i = -1; i < 2; i++) launch({ t: now, kind: 'mine', x: p[0] + i * 26, y: 3, z: p[2], c1, c2: COL.gold, U: V.norm([i * .16, 1, 0]), R: [0, 0, 1], size: s }); return; }
  if (K === 'wheel') return launch({ t: now, kind: 'wheel', x: EYE[0], y: EYE[1], z: EYE[2], c1, c2, R: [0, 0, 1], U: [0, 1, 0], dur: 3.4, spin: 1.2, swirl: Math.random() < .5 ? 1.4 : -1.4 });
  const shape = ['heart', 'star', 'smile'].includes(K);
  launch({ t: now + (o.d || 0), kind: shape ? 'shape' : K, row: shape ? fw.rows[K].row : 0, scale: shape ? 96 * s : undefined, n: shape ? 620 : undefined, x: p[0], y: p[1], z: p[2], c1: K === 'heart' ? COL.pink : K === 'smile' ? COL.sodium : c1, c2: K === 'willow' || K === 'brocade' ? COL.ember : c2, size: s, lift: o.d ? { x: 12, y: 2, z: -325, d: o.d } : null, seed: Math.random() * 1e6 | 0 });
}
function auto() { const w = innerWidth, h = innerHeight; const k = kind; kind = 'any'; fireAt(w * (.2 + Math.random() * .6), h * (.12 + Math.random() * .34), { size: .85, d: 1.3 }); kind = k; }
function tapNote() {
  const i = noteAt % MELODY.length, seg = Math.floor(i / 14); audio.note(MELODY[i][0]);
  if (!tapLine || tapLine.seg !== seg) tapLine = { seg, notes: MELODY.slice(seg * 14, seg * 14 + 14).map(([m, , w], j) => ({ m, w, t: j, d: 1 })) };
  tapLine.at = t; lyric(tapLine, i % 14 + .5); noteAt++;
}

// ── fingers, mice and keys ──
view.addEventListener('pointerdown', e => {
  sound(); view.setPointerCapture?.(e.pointerId); idle = 0; delete body.dataset.idle; if (document.activeElement !== body) document.activeElement?.blur?.();
  if (state === 'orbit' || (state === 'loading' && earth)) { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; earth.vx = earth.vy = 0; if (intro < 1 && state === 'orbit') intro = 1, home = earth.lon; }
  else if (state === 'play') { if (!firstTap) { firstTap = true; cue(''); } touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t, big: false }); fireAt(e.clientX, e.clientY); tapNote(); }
  else if (state === 'show' && T > 0) { fireAt(e.clientX, e.clientY, { size: .8 }); }
});
view.addEventListener('pointermove', e => {
  idle = 0; if (body.dataset.idle !== undefined) delete body.dataset.idle;
  if (drag && drag.id === e.pointerId) { const s = .22 * (earth.dist - 1) / 2.6 * 700 / innerHeight, dx = (e.clientX - drag.x) * s, dy = (e.clientY - drag.y) * s; earth.lon -= dx; earth.lat = clamp(earth.lat + dy, -75, 75); earth.vx = -dx * .6; earth.vy = dy * .6; drag.x = e.clientX; drag.y = e.clientY; }
  const p = touches.get(e.pointerId); if (p && state === 'play' && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 78) { p.x = e.clientX; p.y = e.clientY; p.t = t + 99; fireAt(p.x, p.y, { size: .62 }); tapNote(); }
});
const lift = e => { if (drag && drag.id === e.pointerId) drag = null; const p = touches.get(e.pointerId); touches.delete(e.pointerId); if (p && p.big && state === 'play') { const s = Math.min(2.1, 1.25 + (t - p.t) * .4), k = kind; if (kind === 'any') kind = 'brocade'; fireAt(p.x, p.y, { size: s }); kind = k; tapNote(); shake = .35; } };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift); view.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.target.matches?.('input:not([type=checkbox]):not([type=range])') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape' && (state === 'show' || state === 'play')) return leave(); if (e.key === 'm') return $('sound').click(); if (e.key === 'f') return $('full').click();
  if (state === 'play' && !e.repeat && !e.target.closest?.('button') && (/^[a-z0-9]$/i.test(e.key) || e.key === ' ')) { e.preventDefault(); audio.unlock(); if (!firstTap) firstTap = true, cue(''); const row = 'qwertyuiop asdfghjkl  zxcvbnm', i = row.indexOf(e.key.toLowerCase()); const c = i < 0 ? Math.random() * 10 : i % 11, r = i < 0 ? 1 : Math.floor(i / 11); fireAt(innerWidth * (.08 + c * .085), innerHeight * (.14 + r * .15)); tapNote(); }
});
$('go').addEventListener('submit', e => { e.preventDefault(); if (state !== 'orbit') return; document.activeElement?.blur?.(); audio.unlock(); begin(false); });
$('free').addEventListener('click', () => { audio.unlock(); freeplay(); });
$('back').addEventListener('click', leave);
$('sound').addEventListener('click', () => { audio.unlock(); const m = !audio.muted; audio.mute(m); $('sound').setAttribute('aria-pressed', m); $('sound').setAttribute('aria-label', m ? 'Unmute' : 'Mute'); });
$('full').addEventListener('click', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { $('full').hidden = true; }); });
$('full').hidden = !document.fullscreenEnabled;
$('write').addEventListener('submit', e => { e.preventDefault(); audio.unlock(); const s = $('sky'), w = s.value.trim() || 'Happy New Year'; s.blur(); firstTap = true; cue(''); lyric(null); say(w, t + 1.6, cam).forEach(launch); audio.whistle(0); });
$('gentle').checked = store.get('soft') === '1' || (calm && store.get('soft') !== '0'); $('gentle').addEventListener('change', e => { store.set('soft', e.target.checked ? '1' : '0'); if (fw) fw.gentle = e.target.checked; });
$('scrub').addEventListener('input', e => { if (!earth) return; if (intro < 1) intro = 1; scrubbing = true; earth.vx = earth.vy = 0; world = spanA() + e.target.value * 60000; e.target.style.setProperty('--at', e.target.value / 15.6 + '%'); $('now').hidden = false; $('scrubText').textContent = `${hhmm(world)} your time, ${new Date(world).toLocaleDateString('en-GB', { weekday: 'long' })}`; });
$('now').addEventListener('click', () => { scrubbing = false; $('now').hidden = true; $('scrubText').textContent = 'Drag midnight round the world'; });
addEventListener('resize', () => R && fit());
document.addEventListener('visibilitychange', () => { audio.hold(document.hidden); last = performance.now(); if (!document.hidden) { keepAwake(); if (state === 'show' && real) { T = (Date.now() - LOCAL) / 1000; prevT = T; rewind(); if (audio.ready) setTimeout(() => audio.play((Date.now() - LOCAL) / 1000), 60); } } });
const sound = () => { audio.unlock(); audio.decode().catch(() => {}); };
// The screen stays on during a show, and all through the last three hours before midnight.
let lock = null, lockAt = 0; async function keepAwake() { try { const left = LOCAL - Date.now(); if (!document.hidden && !lock && (state === 'dive' || state === 'show' || state === 'play' || left > 0 && left < 108e5)) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch {} }

// ── start-up ──
async function boot() {
  if (!initGL(view)) return sorry('This needs WebGL 2, which this browser doesn’t have switched on. Any recent Chrome, Safari, Firefox or Edge will run it.');
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); sorry('The graphics chip dropped out. Reload the page to carry on.'); });
  let word = store.get('words') || ''; try { const h = decodeURIComponent(location.hash.slice(1)).replace(/[-_]+/g, ' ').trim(); if (h) word = h.slice(0, 26); } catch {} $('message').value = word;
  noise = noiseTexture(); R = new Renderer(noise); earth = new Earth(noise, YEAR); fit(); $('scrub').max = 1560;
  requestAnimationFrame(n => { last = n; frame(n); });
  earth.load('assets/').catch(() => {});
  await Promise.race([Promise.all([document.fonts.load('100px "Hammersmith One"'), document.fonts.load('17px Cabin')]), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
  await new Promise(r => setTimeout(r, 30)); fw = new Fireworks(); fw.gentle = $('gentle').checked;
  const y = String(YEAR); fw.glyph('y0', y[0]); fw.glyph('y2', y[2]); fw.glyph('y3', y[3]);
  score = choreograph(); for (const b of score) if (b.rowName) b.row = fw.rows[{ '2': 'y0', '2b': 'y2', '7': 'y3' }[b.kind === 'text' ? b.rowName : ''] || b.rowName].row;
  await new Promise(r => setTimeout(r, 30)); city = new City(noise); $('free').disabled = false;
  if (state === 'loading') setState('orbit'); shown = '';
  const ok = () => { $('start').disabled = false; $('startText').textContent = 'Start the show'; };
  $('message').addEventListener('input', shareable); shareable();
  audio.load('assets/score.mp3', p => $('start').style.setProperty('--load', p)).then(ok, ok).then(() => audio.decode()).catch(() => {});
}
// A link that carries your words. The words sit after the #, so no server ever sees them.
function shareable() { let top = false; try { top = window.top === window; } catch {} $('share').hidden = !top || !$('message').value.trim(); }
$('share').addEventListener('click', async () => {
  const url = location.href.split('#')[0] + '#' + encodeURIComponent($('message').value.trim().replace(/\s+/g, '-')), b = $('share'), say = m => { b.textContent = m; setTimeout(() => b.textContent = 'Send someone these words', 2600); };
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: document.title, url }); else { await navigator.clipboard.writeText(url); say('Link copied'); } } catch (e) { if (e.name !== 'AbortError') say('Couldn’t copy the link'); }
});
// For testing: jump to any moment of the show and draw it, exactly.
window.midnight = { seek(at, w = 'show') { freeze = true; if (state !== w) { dive = 0; diveTo = w; setState(w); message = $('message').value || 'Happy New Year'; } T = at; if (w === 'show') { t = at + 200; wheelA = t * .02; prevT = at; rewind(); if (at > 29 * BAR - 1.8 && at < 29 * BAR + 8) { const s = shotAt(29.5 * BAR), [asp, fy] = lens(s); seeded = true; say(message, 29 * BAR - .1, { eye: s.eye, look: s.look, asp, fovy: fy }).forEach(launch); } } step(0); gl.finish(); }, orbit(ms, la, lo) { freeze = true; intro = 1; scrubbing = true; world = ms; earth.lat = la; earth.lon = lo; earth.ready = 1; for (let i = 0; i < 30; i++) { t += .05; earth.tick(ms, t, .05); } step(0); gl.finish(); }, film() { manual = true; freeze = false; Q.level = 9; }, tick(dt) { t += dt; step(dt); gl.finish(); }, go: begin, score: () => score, camAt: shotAt, get state() { return { state, T, t, scale: Q.scale, level: Q.level, live: fw?.live.length, verts: city?.verts, audio: audio.time() }; }, resume() { if (freeze) { freeze = false; last = performance.now(); requestAnimationFrame(frame); } }, set quality(q) { Object.assign(R.q, q); fit(); } };
boot().catch(e => { console.error(e); sorry('Something went wrong setting up the graphics: ' + e.message); });

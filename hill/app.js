/* app.js — the page: map view, labels, timeline, digging, voices. */
{
'use strict';
const S = Sounds, H2 = Annals, TODAY = 2400;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FIRST = '92';
const store = { get(k) { try { return JSON.parse(localStorage.getItem('hill3:' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hill3:' + k, JSON.stringify(v)); } catch { } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const DAY = { sea: '#0d4754', shelf: '#11525f', shoal: '#1a6470', echo: '#9fd6d2', land: '#fdfcf7', tint: ['#f8cbc1', '#f9e59b', '#cbdef6', '#e6d2f1'], ink: '#18282d', hatch: '#2a2f33', hatchAlpha: .74, water: '#12647a', coast: '#0c2f38', tree: '#4c8a59', treeLit: '#8bbb7c', treeShade: 'rgba(20,50,40,.28)' };
const NIGHT = { sea: '#071f28', shelf: '#0a2833', shoal: '#0e323e', echo: '#5fa7a8', land: '#1b2f35', tint: ['#572b31', '#4d4119', '#1f3e69', '#472a56'], ink: '#dfeceb', hatch: '#e6efee', hatchAlpha: .42, water: '#4aa7bd', coast: '#8fd0d2', tree: '#2f6b46', treeLit: '#58976a', treeShade: 'rgba(0,0,0,.35)' };
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
let pal = dark() ? NIGHT : DAY;

let world, C, T, year = TODAY, sel = null, tab = 'core', planted = [], spot = null, seed = FIRST;
const view = { k: 3, x: 0, y: 0, fit: 3 };

/* ---------- small helpers ---------- */
const kc = l => l < 0 ? 'y' : l;
const paint = (sp, parts) => sp.map(w => { let h = '', cur = null, buf = ''; const flush = () => { if (buf) h += `<i class="k${kc(cur)}">${esc(buf)}</i>`; buf = ''; }; w.forEach(t => { const l = parts[t.m] ? parts[t.m].lang : 0; if (l !== cur) { flush(); cur = l; } buf += t.t; }); flush(); return h; }).join(' ');
const nameHTML = (st, star = true) => `<span class="n">${star && st.star ? '<span title="Nobody wrote it down; this is a reconstruction">*</span>' : ''}${paint(st.sp, st.parts)}</span>`;
const who = k => world.langs[k].people, many = k => { const p = who(k); return /an$/.test(p) ? p + 's' : p; };
const lives = f => [...(f.old || []), f.live].filter(Boolean);
const stageAt = (f, y) => { for (const st of lives(f).slice().reverse()) { if (st.stages[0].year > y) continue; let s = st.stages[0]; for (const q of st.stages) if (q.year <= y) s = q; return s; } return null; };
const num = n => n.toLocaleString('en-GB');
const yr = n => String(n);
const words9 = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const nw = n => words9[n] || String(n);
const THING = H2.THING;
const isle = () => world.F.find(f => f.type === 'mainland');
const byId = id => planted.find(p => p.id === id) || world.feats[id];
const VOICES = [{ pitch: 92, tract: .96, rate: .88 }, { pitch: 122, tract: 1.0, rate: .98 }, { pitch: 168, tract: 1.13, rate: 1 }, { pitch: 108, tract: .98, rate: 1.02 }];

/* ---------- voice ----------
   Names are read by voices already on the device (see tongues.js), or by the robot (speak.js), which
   can say every sound and works anywhere. The robot plays through an ordinary <audio> element, the way a song would. Web Audio is simpler, but
   iPhones mute it when the phone is on silent, and leave it stopped after a call or a screen lock. */
const tape = new Audio(), LEAD = .15, GAP = .22; let tapeURL = '', token = 0; // LEAD: quiet start, so a waking speaker doesn't clip the first sound
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
function light(el) { document.querySelectorAll('.bed .on,#beds .on').forEach(b => { if (b !== el) b.classList.remove('on'); }); if (el) el.classList.add('on'); }
function hush() { token++; tape.pause(); if (synth && (synth.speaking || synth.pending)) synth.cancel(); light(null); rest(); document.querySelectorAll('.nosound').forEach(m => { m.hidden = true; }); }
function wav(takes, rate) { // several takes, one after another, as a 16-bit mono file
  let n = Math.round(LEAD * rate); const starts = takes.map(d => { const at = n; n += d.length + Math.round(GAP * rate); return at; });
  const v = new DataView(new ArrayBuffer(44 + n * 2)), put = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  put(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, n * 2, true);
  takes.forEach((d, k) => { for (let i = 0; i < d.length; i++) v.setInt16(44 + (starts[k] + i) * 2, d[i] * 32767, true); });
  return { blob: new Blob([v.buffer], { type: 'audio/wav' }), starts: starts.map(x => x / rate) };
}
const synth = window.speechSynthesis && window.SpeechSynthesisUtterance ? speechSynthesis : null; let robot = store.get('voice') === 'robot', readers = null, readersFor = '', said = [], hum = '', mute = false; // mute: the device's voices were asked and never spoke
function company() { // which of the device's voices reads for which people
  if (!synth || !world || mute) return null; const vs = synth.getVoices(), key = world.seed + '/' + vs.length; if (key !== readersFor) { readersFor = key; try { readers = Tongues.cast(vs, world.langs.map(L => L.type)); } catch { readers = null; } } return readers;
}
function reader() { const el = $('reader'); if (!el || !sel) return; const c = company(); el.hidden = !c; if (c) el.innerHTML = robot ? 'Read by a robot that can say every sound. <button id="swap">Try a human voice</button>' : `Read by your device’s ${(c[sel.now.lang] || c[0]).land} voice. <button id="swap">Try the robot</button>`; }
if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', reader);
function utter(list) { // [{ words, lang, el }]: say each in turn, lighting its row. Real names also bring codes and text
  const busy = synth && synth.speaking; hush(); const c = !robot && company(); if (!c) return machine(list); const my = token;
  let heard = false; said = list.map((r, k) => { // kept in a variable: browsers forget to finish speech nobody is holding
    const who = r.codes && Tongues.guest(synth.getVoices(), r) || c[r.lang] || c[0], u = new SpeechSynthesisUtterance(who.text || r.words.map(w => Tongues.spell(w, who.code)).join(' ')); u.voice = who.voice; u.lang = who.voice.lang; u.rate = .8; u.pitch = who.pitch;
    u.onstart = () => { if (my !== token) return; heard = true; glow(r, list.length > 1); }; return u;
  });
  tape.loop = true; tape.src = hum = hum || URL.createObjectURL(wav([new Float32Array(Speak.SR)], Speak.SR).blob); tape.play().catch(() => { }); // silence, on repeat: it keeps an iPhone in music mode, so the ring switch doesn't mute the voice
  const go = () => { if (my === token) said.forEach(u => synth.speak(u)); }; if (busy) setTimeout(go, 90); else go(); // some browsers drop speech that follows a cancel too closely
  const t0 = Date.now(), watch = setInterval(() => { if (my !== token) return clearInterval(watch); if (!heard && Date.now() - t0 > 3000) { clearInterval(watch); synth.cancel(); mute = true; reader(); machine(list); } else if (heard && !synth.speaking && !synth.pending) { clearInterval(watch); tape.pause(); light(null); rest(); } }, 150);
}
function glow({ el, on }, roll) { light(el); if (on) on(); else if (el && roll) el.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }
function machine(list) { // the robot
  hush(); tape.loop = false; const my = token, { blob, starts } = wav(list.map(r => Speak.speak(r.words, VOICES[r.lang] || VOICES[0]).data), Speak.SR);
  if (tapeURL) URL.revokeObjectURL(tapeURL); tape.src = tapeURL = URL.createObjectURL(blob);
  tape.play().catch(e => { if (my !== token || e.name === 'AbortError') return; light(null); token++; document.querySelectorAll('.nosound').forEach(m => { m.hidden = false; }); });
  let was = -1; const follow = () => { if (my !== token) return; if (tape.ended) { rest(); return light(null); } let k = 0; while (k + 1 < starts.length && starts[k + 1] <= tape.currentTime) k++; if (k !== was) { was = k; glow(list[k], list.length > 1); } requestAnimationFrame(follow); }; follow();
}

/* ---------- map view ---------- */
const cv = $('map'), svg = $('names'), box = $('sheet');
let vw = 0, vh = 0, dpr = 1, layA = document.createElement('canvas'), layB = document.createElement('canvas'), layV = null, settle = 0;
function size() { vw = box.clientWidth; vh = box.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); for (const c of [cv, layA, layB]) { c.width = vw * dpr; c.height = vh * dpr; } }
function bounds() { let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; const { W, N } = Land; for (let i = 0; i < N; i++) if (!world.land.sea[i]) { const x = i % W, y = i / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; }
function fit() {
  const [x0, y0, x1, y1] = world.bounds || (world.bounds = bounds()); const wide = vw > 760, top = wide ? 34 : 150, bot = wide ? 26 : 22, side = wide ? 40 : 14;
  const base = Math.min((vw - side * 2) / (x1 - x0), (vh - top - bot) / (y1 - y0)); const h = document.querySelector('#sheet header'), hx = h.offsetLeft + h.offsetWidth + 12, hy = h.offsetTop + h.offsetHeight + 10; const { W, N } = Land, land = [];
  for (let i = 0; i < N; i += 1) if (!world.land.sea[i] && (i % W) % 3 === 0 && (i / W | 0) % 3 === 0) land.push([i % W, i / W | 0]);
  let best = null; const lift = wide ? 14 : 8;
  if (!card.hidden && !beside()) { const t = 66, room = vh - t - card.offsetHeight - 22, k = Math.min((vw - 24) / (x1 - x0), room / (y1 - y0)); best = [k, vw / 2 - (x0 + x1) / 2 * k, t + (room - (y1 - y0) * k) / 2 - y0 * k]; }
  for (let g = 1; g > .74 && !best; g -= .04) { const k = base * g, iw = (x1 - x0) * k, ih = (y1 - y0) * k; const xs = [vw / 2 - iw / 2, vw - iw - side * .6], ys = wide ? [vh / 2 - ih / 2, vh - ih - bot, lift] : [Math.max(hy, vh / 2 - ih / 2 + hy * .3), vh - ih - bot]; for (const t of [0, .35, .7, 1]) for (const sy of ys) { if (best) break; const ox = xs[0] + (xs[1] - xs[0]) * t - x0 * k, oy = Math.max(lift, sy) - y0 * k; let bad = 0; for (const [x, y] of land) { const X = x * k + ox, Y = y * k + oy; if ((X < hx && Y < hy) || (X > vw - 66 && Y < 166)) bad++; } if (bad < 2) best = [k, ox, oy]; } }
  if (!best) { const k = base * .82; best = [k, vw - side - x1 * k, vh - bot - y1 * k]; }
  view.panned = false; [view.fit, view.x, view.y] = best; view.k = view.fit;
}
function bake() { // re-ink both still layers for this exact view
  if (!C) return;
  const a = layA.getContext('2d'), b = layB.getContext('2d'), k = view.k * dpr; a.setTransform(1, 0, 0, 1, 0, 0); a.fillStyle = pal.shoal; a.fillRect(0, 0, layA.width, layA.height); a.setTransform(k, 0, 0, k, view.x * dpr, view.y * dpr); Chart.under(a, C, pal);
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, layB.width, layB.height); b.setTransform(k, 0, 0, k, view.x * dpr, view.y * dpr); Chart.ink(b, C, pal); layV = { ...view };
}
function draw() {
  if (!C) return; document.querySelector('#sheet header').classList.toggle('over', Math.abs(view.k / view.fit - 1) > .02 || view.panned === true); const x = cv.getContext('2d'); const r = view.k / layV.k, dx = (view.x - layV.x * r) * dpr, dy = (view.y - layV.y * r) * dpr;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = pal.shoal; x.fillRect(0, 0, cv.width, cv.height); x.setTransform(r, 0, 0, r, dx, dy); x.drawImage(layA, 0, 0);
  const k = view.k * dpr; x.setTransform(k, 0, 0, k, view.x * dpr, view.y * dpr); Chart.washes(x, C, T, year, pal); x.setTransform(r, 0, 0, r, dx, dy); x.drawImage(layB, 0, 0);
}
let queued = 0; const later = (lab = true) => { queued = Math.max(queued, lab ? 2 : 1); if (queued && !later.id) later.id = requestAnimationFrame(() => { later.id = 0; const q = queued; queued = 0; draw(); if (q > 1) labels(); }); };
function moved() { later(); clearTimeout(settle); settle = setTimeout(() => { bake(); draw(); }, 160); }
function zoomAt(px, py, f) { const k = Math.max(view.fit * .8, Math.min(view.fit * 9, view.k * f)), g = k / view.k; view.x = px - (px - view.x) * g; view.y = py - (py - view.y) * g; view.k = k; moved(); }
function show(f) { const [x, y] = Land.xy(f.at), px = x * view.k + view.x, py = y * view.k + view.y; const over = !card.hidden && !beside(), l = !card.hidden && beside() ? card.offsetLeft + card.offsetWidth + 40 : vw > 760 ? 70 : 40, t = vw > 760 ? 60 : over ? 76 : 160, b = over ? card.offsetTop - 14 : vh - 80; if (px < l || px > vw - l || py < t || py > b) { view.x += Math.min(Math.max(vw - l * 2, l + 40), Math.max(Math.min(l * 2, l + 70), px)) - px; view.y += Math.min(b - 20, Math.max(t + 30, py)) - py; moved(); } }

/* ---------- labels ---------- */
const mctx = document.createElement('canvas').getContext('2d'), widths = new Map();
const wide = (s, font) => { const k = font + s; if (!widths.has(k)) { mctx.font = font; widths.set(k, mctx.measureText(s).width); } return widths.get(k); };
const last = new Map(); // remember where each label sat, so scrubbing time doesn't make them hop
const TYPE = { town: [18, 700, 0], village: [15.5, 400, 0], farm: [14, 400, 0], mountain: [16.5, 400, 0], hill: [15, 400, 0], river: [16.5, 400, 1], stream: [14, 400, 1], bay: [15.5, 400, 1], head: [14, 400, 0], island: [15.5, 400, 0], lake: [14, 400, 1], wood: [15, 400, 1], marsh: [14, 400, 1] };
const ORDER = { town: 0, river: 1, mountain: 2, island: 2.4, hill: 3, village: 3.2, bay: 3.6, lake: 3.8, head: 4, stream: 5, wood: 4.4, marsh: 5, farm: 5.5 };
const isWet = (x, y) => { const { W, H } = Land, X = Math.round(x), Y = Math.round(y); return X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 || world.land.h[Y * W + X] <= 0; };
function labels() {
  if (!world) return; const grown = Math.pow(view.k / view.fit, .22) * (vw < 560 ? .94 : 1), boxes = [], out = [], defs = [], night = pal === NIGHT;
  const hd = document.querySelector('#sheet header').getBoundingClientRect(), o = box.getBoundingClientRect(); boxes.push([hd.left - o.left, hd.top - o.top, hd.right - o.left, hd.bottom - o.top], [vw - 64, 0, vw, 160]); [card, $('doors')].forEach(e => { if (!e.hidden) boxes.push([e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]); });
  const hits = b => { for (const q of boxes) if (b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]) return true; return false; };
  const star = pit || sel, list = world.F.filter(f => f.type !== 'mainland').concat(planted, pit || []).map(f => [f, stageAt(f, year), f === star ? -9 : f.planted ? -5 : ORDER[f.type] + f.rank * .7]).filter(q => q[1]).sort((a, b) => a[2] - b[2]);
  const limit = view.k / view.fit < 1.25 ? (vw < 560 ? 4.4 : vw < 800 ? 5.6 : 6.6) : 99;
  for (const [f, st, pr] of list) {
    const [ax, ay] = Land.xy(f.at), px = ax * view.k + view.x, py = ay * view.k + view.y; const near = px > -60 && py > -30 && px < vw + 60 && py < vh + 30;
    const isTown = !!f.near, place = isTown || f.planted; const r = f.type === 'town' ? 4.6 : f.type === 'village' ? 3.4 : 2.5;
    if (pr > limit && f !== star) { if (near && place) out.push([`<circle class="dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(r * .8).toFixed(1)}"/>`, f, '', 0]); continue; } if (!near) continue;
    const [fs0, wt, it] = TYPE[f.type], fs = fs0 * grown * (f === star ? 1.18 : 1), text = st.sp.map(w => w.map(t => t.t).join('')).join(' '); const font = `${it ? 'italic ' : ''}${wt} ${fs.toFixed(1)}px "Gentium Book Plus"`; const w = wide(text, font);
    const spans = st.sp.map((wd, i) => { let s = i ? ' ' : '', cur = null, buf = ''; const fl = () => { if (buf) s += `<tspan class="m${kc(cur)}">${esc(buf)}</tspan>`; buf = ''; }; wd.forEach(t => { const l = st.parts[t.m] ? st.parts[t.m].lang : 0; if (l !== cur) { fl(); cur = l; } buf += t.t; }); fl(); return s; }).join('');
    const attr = `font-size="${fs.toFixed(1)}" font-weight="${wt}"${it ? ' font-style="italic"' : ''}`;
    // rivers: lay the name along the water
    if (f.path) {
      const line = world.land.rivers[f.riv] && C.rivers[f.riv].pts.map(([x, y]) => [x * view.k + view.x, y * view.k + view.y]); let best = null;
      if (line) { const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const tot = cum[cum.length - 1], need = w + 14;
        if (tot > need) for (const a of [.55, .4, .7, .25, .85, .1, .95]) { const s0 = (tot - need) * a, i0 = cum.findIndex(c => c >= s0), i1 = cum.findIndex(c => c >= s0 + need); if (i0 < 0 || i1 < 0) continue; let seg = line.slice(i0, i1 + 1); if (seg.length < 3) continue; if (seg[0][0] > seg[seg.length - 1][0]) seg.reverse(); for (let p = 0; p < 6; p++) seg = seg.map((q, i) => i && i < seg.length - 1 ? [(seg[i - 1][0] + q[0] + seg[i + 1][0]) / 3, (seg[i - 1][1] + q[1] + seg[i + 1][1]) / 3] : q);
          let bend = 0; for (let i = 2; i < seg.length; i++) { const u = Math.atan2(seg[i][1] - seg[i - 1][1], seg[i][0] - seg[i - 1][0]), v = Math.atan2(seg[i - 1][1] - seg[i - 2][1], seg[i - 1][0] - seg[i - 2][0]); bend += Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v))); } if (bend > 2.1) continue;
          const bs = []; let bad = false; for (let i = 0; i < seg.length; i += Math.max(1, Math.floor(seg.length / 8))) { const q = [seg[i][0] - 8, seg[i][1] - fs - 1, seg[i][0] + 8, seg[i][1] + 2]; if (hits(q) || q[0] < 0 || q[2] > vw || q[1] < 0 || q[3] > vh) { bad = true; break; } bs.push(q); } if (!bad) { best = { seg, bs }; break; } } }
      if (best) { best.bs.forEach(b => boxes.push(b)); const id = 'r' + f.id; defs.push(`<path id="${id}" d="M${best.seg.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L')}"/>`); const m = best.seg[best.seg.length >> 1]; out.push([`<path d="M${best.seg.map(q => q[0].toFixed(0) + ' ' + q[1].toFixed(0)).join('L')}" fill="none" stroke="transparent" stroke-width="26"/><text ${attr} dy="-4"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${spans}</textPath></text>`, f, night ? 'night' : '', 1, text]); continue; }
      if (f !== star) continue;
    }
    const pad = place ? r + 4 : 0, hh = fs * .78; const cands = place ? [['start', pad, hh * .42], ['end', -pad, hh * .42], ['middle', 0, -pad - 3], ['middle', 0, pad + hh], ['start', pad - 1, -5], ['end', -pad + 1, -5], ['start', pad - 1, hh + 3], ['end', -pad + 1, hh + 3]] : f.type === 'head' ? [['start', 8, 4], ['end', -8, 4], ['middle', 0, -9], ['middle', 0, hh + 9]] : [['middle', 0, hh * .4], ['middle', 0, -hh], ['middle', 0, hh * 1.7], ['start', 6, 0], ['end', -6, 0], ['middle', 0, -hh * 2], ['middle', 0, hh * 2.6]];
    const keep = last.get(f.id); const seq = keep != null && keep < cands.length ? [keep, ...cands.keys()] : [...cands.keys()]; let done = false;
    for (const ci of seq) { const [an, dx, dy] = cands[ci], x = px + dx, y = py + dy, x0 = an === 'start' ? x : an === 'end' ? x - w : x - w / 2, b = [x0 - 2, y - fs * .8, x0 + w + 2, y + fs * .24]; if (f !== star && (hits(b) || b[0] < 2 || b[2] > vw - 2 || b[1] < 2 || b[3] > vh - 2)) continue; boxes.push(b); if (place) boxes.push([px - r - 1, py - r - 1, px + r + 1, py + r + 1]); last.set(f.id, ci);
      const mx = (x0 + w / 2 - view.x) / view.k, my = (y - fs * .3 - view.y) / view.k, half = w / 2 / view.k; const wet = isWet(mx, my) && isWet(mx - half * .6, my) || (isWet(mx - half * .5, my) && isWet(mx + half * .5, my)); out.push([`${place ? `<circle class="dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r}"/>` : ''}<rect class="hit" x="${(b[0] - 3).toFixed(1)}" y="${(b[1] - 3).toFixed(1)}" width="${(b[2] - b[0] + 6).toFixed(1)}" height="${(b[3] - b[1] + 6).toFixed(1)}"/><text ${attr} x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${an}">${spans}</text>`, f, (wet ? 'wet' : '') + (night ? ' night' : ''), 1, text]); done = true; break; }
    if (!done && place) out.push([`<circle class="dot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(r * .8).toFixed(1)}"/>`, f, '', 0]);
  }
  const drop = tab === 'leave' && spot != null ? (() => { const [x, y] = Land.xy(spot), X = (x * view.k + view.x).toFixed(1), Y = (y * view.k + view.y).toFixed(1); return `<g transform="translate(${X} ${Y})"><path d="M0 0C-3-10-11-14-11-23A11 11 0 0 1 11-23C11-14 3-10 0 0Z" fill="#00b386" stroke="#fff" stroke-width="2"/><circle cy="-23" r="4" fill="#fff"/></g>`; })() : '';
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  svg.innerHTML = `<defs>${defs.join('')}</defs>` + out.reverse().map(([h, f, cls, on, text]) => on ? `<g class="f ${cls}${f === star ? ' sel' : ''}" style="--halo:${/wet/.test(cls) ? (pal === NIGHT ? '#0b2a35' : '#13525f') : pal === NIGHT ? '#1b2f35' : 'rgba(255,255,255,.86)'}" ${f === pit ? 'aria-hidden="true"' : `data-f="${f.id}" tabindex="0" role="button" aria-label="${esc(text)}, ${THING[f.type]}"`}>${h}</g>` : h).join('') + drop;
  if (focus) { const g = svg.querySelector(`[data-f="${focus}"]`); if (g) g.focus({ preventScroll: true }); }
}

/* ---------- pointer ---------- */
const ptr = new Map(); let start = null;
svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.offsetX, e.offsetY]); const t = e.target.closest('[data-f]'); start = { x: e.offsetX, y: e.offsetY, f: t && t.dataset.f, moved: false }; });
svg.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; const r = svg.getBoundingClientRect(), p = [e.clientX - r.left, e.clientY - r.top], q = ptr.get(e.pointerId); if (ptr.size === 1) { if (start && !start.moved && Math.hypot(p[0] - start.x, p[1] - start.y) < 6) return; if (start) start.moved = true; svg.classList.add('drag'); view.x += p[0] - q[0]; view.y += p[1] - q[1]; view.panned = true; moved(); } else if (ptr.size === 2) { const o = [...ptr.entries()].find(([k]) => k !== e.pointerId)[1]; const a = Math.hypot(q[0] - o[0], q[1] - o[1]), b = Math.hypot(p[0] - o[0], p[1] - o[1]); if (start) start.moved = true; if (a > 5) zoomAt((p[0] + o[0]) / 2, (p[1] + o[1]) / 2, b / a); } ptr.set(e.pointerId, p); });
const lift = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); svg.classList.remove('drag'); if (e.type === 'pointerup' && start && !start.moved && world) { if (tab === 'leave') { const { W } = Land, X = Math.round((start.x - view.x) / view.k), Y = Math.round((start.y - view.y) / view.k); const c = Y * W + X; if (start.f == null || !isPlanted(start.f)) { if (X > 0 && Y > 0 && X < W && Y < Land.H && !world.land.sea[c]) { spot = c; where(); later(); } } else pick(byId(+start.f)); } else if (start.f != null) pick(byId(+start.f)); } start = null; };
const isPlanted = id => planted.some(p => p.id === +id);
svg.addEventListener('pointerup', lift); svg.addEventListener('pointercancel', lift);
svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); }, { passive: false });
svg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.f) { e.preventDefault(); pick(byId(+e.target.dataset.f)); } });
$('zin').onclick = () => zoomAt(vw / 2, vh / 2, 1.5); $('zout').onclick = () => zoomAt(vw / 2, vh / 2, 1 / 1.5); $('zfit').onclick = () => { fit(); moved(); };

/* ---------- telling the story ---------- */
const q = s => `“${s}”`;
const partName = p => p.yours ? 'yours' : p.concept[0] === '@' ? 'somebody’s name' : p.concept;
const meaning = parts => parts.map(partName).join(' ');
function note(st, prev, f, life) {
  const L = world.langs[st.lang], P = many(st.lang);
  switch (st.kind) {
    case 'plant': return `${f.gift ? 'Somebody leaves' : 'You leave'} ${esc(q(st.text))} here. This is how the ${P} say it.`;
    case 'coin': { const own = st.parts.filter(p => p.via == null), via = st.parts.find(p => p.via != null); if (via) { const g = world.feats[via.via], gs = stageAt(g, st.year); return own.length ? `The ${P} name it after the ${THING[g.type]} beside it, plus their word for ${own.map(partName).join(' and ')}.` : `The ${P} just call it after the ${THING[g.type]} beside it.`; } return st.parts.length === 1 ? (/^(water|river|stream|hill|mountain|island|bay|head|wood|marsh|lake)$/.test(st.parts[0].concept) ? `The ${P} call it ${q(partName(st.parts[0]))}. That’s all it is to them.` : `The ${P} call it ${q(partName(st.parts[0]))}.`) : `The ${P} call it ${q(meaning(L.headFirst && st.parts.length === 2 ? [st.parts[0], st.parts[1]].reverse().reverse() : st.parts))}.`; }
    case 'rename': { const via = st.parts.find(p => p.via != null); return `The ${P} drop the old name, ${esc(st.was)}, and call it ${q(meaning(st.parts))}${via ? `, after the ${THING[world.feats[via.via].type]} beside it` : ''}.`; }
    case 'translate': return `The ${P} understand the old name, ${esc(st.was)}, and say the same thing in their own words: ${q(meaning(st.parts))}.`;
    case 'borrow': { const sw = (st.swaps || []).filter(([a, b]) => !b || ltr(a) !== ltr(b)).slice(0, 2).map(([a, b]) => b ? `${q(ltr(a))} comes out as ${q(ltr(b))}` : `they leave out the ${q(ltr(a))}`); return `The ${P} arrive, ask what it’s called, and repeat what they hear${st.same ? ' perfectly' : ''}.${sw.length && !st.same ? ` In their mouths ${sw.join(', and ')}.` : ''}`; }
    case 'mishear': return `Somebody hears ${q(partName(st))} in it (their word is <span class="n">${esc(S.plain(S.spell([st.now], L.style))).toLowerCase()}</span>), and the name bends to fit.`;
    case 'tag': return st.dup > 1 ? `Nobody remembers it already means ${st.concept}, so they add their own word for ${st.concept}. That makes ${nw(st.dup)}.` : `They add their word for ${st.concept}, to be clear.`;
    case 'fuse': return st.frozen ? 'People say it as one word now, whatever the map says.' : 'The pieces run together into one word.';
    case 'wear': { const n = prev ? H2.segCount(prev.words) - H2.segCount(st.words) : 0; return n > 0 ? `Too long to say every day. ${n === 1 ? 'A sound drops' : cap(nw(n)) + ' sounds drop'} out.` : 'The rhythm shifts as people say it faster.'; }
    case 'survey': return 'A surveyor writes it down. The spelling stops here; the sound keeps going.';
    case 'law': { const l = S.LAWS[st.law]; return `${l.t}: ${l.law}.`; }
  } return '';
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const ltr = p => ({ 'ʃ': 'sh', 'ʒ': 'zh', 'tʃ': 'ch', 'dʒ': 'j', 'θ': 'th', 'ð': 'soft th', x: 'kh', 'ɣ': 'gh', 'ŋ': 'ng', 'ɲ': 'ny', 'ɬ': 'hl', 'ə': 'uh', 'ɛ': 'e', 'ɔ': 'o', 'æ': 'a', y: 'ü', 'ø': 'ö', j: 'y', 'kʷ': 'kw', 'gʷ': 'gw' }[p] || p);

function lede(f) {
  const out = [], live = f.live, n = f.now, first = live.stages[0]; const L0 = who(live.lang === first.lang ? first.lang : first.lang);
  if (f.planted) { const a = f.text.replace(/[^\p{L}]/gu, '').length; out.push(`${f.gift ? 'Somebody' : 'You'} left ${esc(q(f.text))} here in ${yr(live.born)}. By ${yr(TODAY)} they say ${nameHTML(n)}.`); }
  if (f.says >= 2) { const same = new Set(live.parts.map(p => p.concept).filter(c => H2.SAMEISH[c] === H2.SAMEISH[H2.CLASS[f.type]])); out.push(`It says ${q(same.size === 1 ? [...same][0] : H2.SAMEISH[H2.CLASS[f.type]])} ${f.says === 2 ? 'twice' : nw(f.says) + ' times'}, in ${f.saysLangs === 1 ? 'one language' : nw(f.saysLangs) + ' languages'}.`); }
  if (!f.planted && f.peak - f.sounds >= 4) { const pk = live.stages.reduce((a, b) => H2.segCount(b.words) > H2.segCount(a.words) ? b : a); out.push(`It once had ${nw(f.peak)} sounds, as ${nameHTML(pk)}. Now it has ${nw(f.sounds)}.`); }
  const heard = live.stages.filter(s => s.kind === 'mishear').pop(); if (heard && out.length < 3) out.push(`The ${many(heard.lang)} thought it had something to do with ${q(partName(heard))}. It didn’t.`);
  f.kin && f.kin.forEach(id => { const g = world.feats[id], then = (g.old || []).find(o => o.born <= live.born && o.died > live.born); if (then && g.live) out.push(`It’s named after the ${THING[g.type]} beside it, which has since become <button class="link n" data-go="${g.id}">${esc(g.name)}</button>. The old name survives only here.`); else if (g.live) out.push(`Part of it is the ${THING[g.type]} <button class="link n" data-go="${g.id}">${esc(g.name)}</button>.`); });
  const kids = (f.kids || []).map(i => world.feats[i]).filter(g => g.live && g.name && world.F.includes(g)); if (kids.length) out.push(`${kids.length === 1 ? 'One place carries' : cap(nw(kids.length)) + ' places carry'} its name: ${kids.map(g => `<button class="link n" data-go="${g.id}">${esc(g.name)}</button>`).join(', ')}.`);
  const twins = world.F.filter(g => g !== f && g.name === f.name); if (twins.length) out.push(`There’s another ${esc(f.name)} on the island: <button class="link" data-go="${twins[0].id}">a ${THING[twins[0].type]}</button>.`);
  if (f.gap >= 4 && n.frozen) out.push(`${cap(nw(f.letters))} letters on the map, ${nw(f.sounds)} sounds in the mouth.`);
  if (!out.length) out.push(first.lang === live.lang && live.lang === (f.lang ? f.lang.k : live.lang) && live.stages.length < 4 ? `Young for this island: it’s only ${num(TODAY - live.born)} years old, so people still know what it means.` : `Named in ${yr(live.born)}, ${num(TODAY - live.born)} years ago, and still in use.`);
  return out.slice(0, 4).map(t => `<p>${t}</p>`).join('');
}

function core() {
  const f = sel, el = $('core'); if (!f) { el.innerHTML = '<h2>Tap a name on the map</h2>'; return; }
  const n = f.now, parts = f.live.parts; hush();
  // letters grouped under what each piece meant
  const groups = []; n.sp.flat().forEach(t => { const g = groups[groups.length - 1]; if (g && g.m === t.m) g.t += t.t; else groups.push({ m: t.m, t: t.t }); }); const seen = new Set(groups.map(g => g.m));
  const bits = groups.map((g, i) => `<li class="k${kc(parts[g.m].lang)}">${esc(g.t)}<small>${groups.findIndex(x => x.m === g.m) < i ? '(same)' : esc(partName(parts[g.m]))}</small></li>`).join('') + parts.map((p, m) => seen.has(m) ? '' : `<li class="k${kc(p.lang)} gone">–<small>${esc(partName(p))}, worn away</small></li>`).join('');
  // strata, newest on top
  const rows = []; lives(f).forEach(life => life.stages.forEach((s, i) => rows.push({ s, prev: life.stages[i - 1], life }))); rows.reverse(); const beds = []; rows.forEach(r => { const b = beds[beds.length - 1]; if (b && b.lang === r.s.lang) b.rows.push(r); else beds.push({ lang: r.s.lang, rows: [r] }); });
  let idx = 0; core.rows = rows;
  el.innerHTML = `<p class="kind">${cap(THING[f.type])}${f.type === 'mainland' ? '' : `, ${ground(f)}`}</p><p class="big">${nameHTML(n)}</p><ul class="bits">${bits}</ul>
  <div class="said"><button id="sayit" aria-label="Hear it">Hear it</button><p>${esc(n.words.map(w => S.say(w)).join(' '))}<br><span class="n">/${esc(n.words.map(w => S.ipa(w)).join(' '))}/</span></p></div>
  <p id="reader" hidden></p>
  <p class="nosound" role="status" hidden>The sound didn’t start. Tap again.</p>
  <div class="lede">${lede(f)}</div>
  <div class="row2"><button id="wear">${f.live.stages.length > 1 ? 'Hear it wear down' : 'Hear it once more'}</button>${framed ? '' : '<button id="send" class="quiet">Send this name</button>'}${f.planted && !f.gift ? '<button id="forget" class="quiet">Remove it</button>' : ''}</div>
  <p id="sent" role="status" hidden></p>
  <div class="dig">${beds.map((b, bi) => { const top = bi ? beds[bi - 1].rows[beds[bi - 1].rows.length - 1].s.year : TODAY, bot = b.rows[b.rows.length - 1].s.year; return `<section class="bed k${kc(b.lang)}"><h4><span>${esc(who(b.lang))} ground</span><span>${yr(bot)} to ${top === TODAY ? 'today' : yr(top)}</span></h4>${b.rows.map(r => `<button data-row="${idx++}" class="${/coin|rename|tag|mishear|plant|translate/.test(r.s.kind) ? 'key' : ''}"><time>${r.s.year}</time>${r.s.frozen && r.s.kind !== 'survey' && r.s.kind !== 'tag' ? `<span class="voice">said ${esc(r.s.words.map(w => S.say(w)).join(' '))}</span>` : nameHTML(r.s)}<span class="why">${note(r.s, r.prev, f, r.life)}</span></button>`).join('')}</section>`; }).join('')}<p class="under">${f.planted ? 'Below this, bare rock.' : 'Below this, nobody had named it yet.'}${rows.some(r => r.s.star) ? ' A star marks a form nobody wrote down.' : ''}</p></div>`;
  reader();
}
const ground = f => { const L = f.lang; return `on ${L ? L.people : ''} ground`; };
$('core').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go) return pick(byId(+b.dataset.go));
  if (b.id === 'swap') { robot = !robot; store.set('voice', robot ? 'robot' : 'device'); reader(); $('swap').focus(); utter([{ words: sel.now.words, lang: sel.now.lang }]); }
  else if (b.id === 'sayit') utter([{ words: sel.now.words, lang: sel.now.lang }]);
  else if (b.dataset.row) { const { s } = core.rows[+b.dataset.row]; utter([{ words: s.words, lang: s.lang, el: b }]); }
  else if (b.id === 'wear') wearDown();
  else if (b.id === 'send') send(sel, $('sent'));
  else if (b.id === 'forget') { planted = planted.filter(p => p !== sel); remember(); dropped(); ask(false); pick(world.best.tauto[0] || world.F[1], true); }
});
function wearDown(on) { // speak every different form, oldest first
  const seq = []; let prev = ''; core.rows.map((r, i) => ({ ...r, i })).reverse().forEach(r => { const k = r.s.words.map(w => S.ipa(w)).join(' '); if (k !== prev) seq.push(r); prev = k; });
  utter(seq.map(r => ({ words: r.s.words, lang: r.s.lang, el: document.querySelector(`[data-row="${r.i}"]`), on: on && (() => on(r.s)) })));
}

/* ---------- sending a name ----------
   The link holds everything: the island's number, then the place's, or a left word with its spot and year.
   It all sits after the #, so the server never sees it. A left word goes in a link only when somebody presses send:
   it's kept out of the address bar, and so out of the browser's history. */
const framed = window.self !== window.top; if (framed) { $('kept').textContent = 'Kept on this device.'; document.querySelector('#card .small').textContent = 'It stays on this device.'; } // no links to send from inside a frame
const HASH = /^#isle-([a-z0-9]{1,7})(?:\/(?:(\d{1,4})|word\/(\d{1,6})\/(\d{1,4})\/([^/]{1,220})))?$/;
const linkTo = f => `#isle-${seed}/` + (f.planted ? `word/${f.at}/${f.asked}/${encodeURIComponent(f.text)}` : f.id);
function route() { const d = /^#dig(?:-(\d{1,5}))?$/.exec(location.hash); if (d) return { seed: Digs.isle, dig: +d[1] || 0 }; const m = HASH.exec(location.hash); if (!m) return null; let text = ''; try { text = decodeURIComponent(m[5] || '').slice(0, 24).trim(); } catch { } return { seed: m[1], id: m[2] == null ? null : +m[2], gift: text ? { text, cell: +m[3], year: Math.min(2300, +m[4]) } : null }; }
function arrive(r) { // the place a link points at, planting the word if it brings one
  if (!r) return null; if (r.id != null) { const f = world.feats[r.id]; return f && f.live && f.name ? f : null; }
  const g = r.gift; if (!g || g.cell >= Land.W * Land.H || world.land.sea[g.cell]) return null;
  const mine = planted.find(p => p.text === g.text && p.at === g.cell && p.asked === g.year); if (mine) return mine;
  const f = leave(g.text, g.cell, g.year); if (f) { f.gift = true; dropped(); } return f;
}
async function send(f, sent) {
  const name = S.plain(f.now.sp), url = location.origin + location.pathname + linkTo(f), err = misheard(f);
  const text = f.planted ? `“${f.text}” became ${name} after ${num(TODAY - f.live.born)} years on a made-up island.${err ? ` Somebody heard “${partName(err)}” in it on the way.` : ''} Pick one yourself:` : `${name}. It means “${meaning(f.live.parts)}”.`;
  return share({ title: name, text, url }, url, sent);
}
async function share(d, copy, sent) { // the phone's own share sheet, else copy it, else show it to be copied
  if (navigator.share) { try { return await navigator.share(d); } catch (e) { if (e.name === 'AbortError') return; } }
  let ok = false; try { await navigator.clipboard.writeText(copy); ok = true; } catch { } if (!sent.isConnected) return;
  sent.innerHTML = ok ? (copy === d.url ? 'Link copied. Paste it to anyone.' : 'Copied. Paste it to anyone.') : `<label>Copy this link<input class="copy" readonly value="${esc(d.url)}"></label>`; sent.hidden = false; if (!ok) sent.querySelector('input').select();
}

/* ---------- other panels ---------- */
const LIKE = { // the same thing, happening on this island
  hills: () => { const f = world.best.tauto[0]; return f && [f, `says ${q(esc(meaning(f.live.parts)))}`]; },
  rivers: () => { const f = world.best.tauto.find(f => THING[f.type] === 'river') || world.best.tauto[1]; return f && [f, `says ${q(esc(meaning(f.live.parts)))}`]; },
  heard: () => { const f = world.best.heard[0], s = f && f.live.stages.filter(s => s.kind === 'mishear').pop(); return f && [f, `has ${q(esc(partName(s)))} in it by mistake`]; },
  worn: () => { const f = world.best.worn[0]; return f && [f, `had ${nw(f.peak)} sounds once, and has ${nw(f.sounds)} now`]; },
  renamed: () => { const f = world.F.find(f => f.live.stages[0].kind === 'rename' && f.type !== 'mainland'); return f && [f, `was ${esc(f.live.stages[0].was)}, till the ${esc(many(f.live.stages[0].lang))} turned up`]; },
};
const saying = r => ({ words: r.ipa.split(' ').map(t => S.stress(S.parse(t), r.pen ? 'pen' : 'init')), lang: +r.k || 0, codes: r.codes, text: r.text });
function real() { // see real.js
  const open = [...$('real').querySelectorAll('details')].map(d => d.open);
  $('real').innerHTML = `<h2>Real ones</h2><p>The island’s made up. These places are real (bar one), and the same things happened to them.</p>` + Real.map((p, i) => {
    const like = p.like && LIKE[p.like](), beds = []; p.rows.forEach((r, j) => { const b = beds[beds.length - 1]; if (b && b.who === r.who) b.rows.push([r, j]); else beds.push({ who: r.who, k: r.k, rows: [[r, j]] }); });
    return `<details class="place"${open[i] ? ' open' : ''}><summary><span class="n">${esc(p.n)}</span><small>${esc(p.at)}. ${esc(p.gist)}</small></summary>
    ${p.bits ? `<ul class="bits">${p.bits.map(([t, m, k]) => `<li class="k${k}">${esc(t)}<small>${esc(m)}</small></li>`).join('')}</ul>` : ''}<p class="lede">${esc(p.lede)}</p>
    ${p.rows[0].ipa ? `<div class="row2"><button data-wear="${i}">Hear it wear down</button></div><p class="nosound" role="status" hidden>The sound didn’t start. Tap again.</p>` : ''}
    <div class="dig">${beds.map(b => `<section class="bed k${b.k}"><h4><span>${esc(b.who)}</span>${b.rows[1] ? '' : `<span>${esc(b.rows[0][0].when)}</span>`}</h4>${b.rows.map(([r, j]) => r.ipa ? `<button data-say="${i}/${j}">${b.rows[1] ? `<time>${esc(r.when)}</time>` : ''}<span class="n">${r.star ? '<span title="Nobody wrote it down; scholars worked it out">*</span>' : ''}${esc(r.n)}</span><span class="why">${esc(r.why)}</span></button>` : `<div><span class="why">${esc(r.why)}</span></div>`).join('')}</section>`).join('')}${p.rows.some(r => r.star) ? '<p class="under">A star marks a form nobody wrote down.</p>' : ''}</div>
    ${p.end ? `<p>${esc(p.end)}</p>` : ''}${like ? `<p>On ${isle() ? esc(isle().name) : 'the island'}, <button class="link n" data-go="${like[0].id}">${esc(like[0].name)}</button> ${like[1]}.</p>` : ''}
    <p class="from">Read more: ${p.from.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(', ')}</p></details>`;
  }).join('');
}
$('real').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) return pick(byId(+b.dataset.go));
  if (b.dataset.say) { const [i, j] = b.dataset.say.split('/'); utter([{ ...saying(Real[i].rows[j]), el: b }]); }
  else if (b.dataset.wear) utter(Real[b.dataset.wear].rows.map((r, j) => ({ ...saying(r), el: document.querySelector(`[data-say="${b.dataset.wear}/${j}"]`) })).reverse());
});
function finds() {
  const B = world.best, row = (f, s) => `<button data-go="${f.id}">${nameHTML(f.now)}<small>${s}</small></button>`; const sec = (t, a) => a.length ? `<h3>${t}</h3><div class="find">${a.join('')}</div>` : '';
  const big = f => f.live.stages.reduce((a, b) => H2.segCount(b.words) > H2.segCount(a.words) ? b : a);
  const I = isle();
  $('finds').innerHTML = `<h2>Best finds on ${I ? esc(I.name) : 'the island'}</h2>` +
    sec('Says the same thing again and again', B.tauto.slice(0, 5).map(f => row(f, esc(meaning(f.live.parts))))) +
    sec('Worn to a stub', B.worn.slice(0, 4).map(f => row(f, `was <span class="n">${esc(S.plain(big(f).sp))}</span>, ${q(esc(meaning(big(f).parts)))}`))) +
    sec('Misheard', B.heard.slice(0, 4).map(f => { const s = f.live.stages.filter(s => s.kind === 'mishear').pop(); return row(f, `the ${esc(many(s.lang))} heard ${q(esc(partName(s)))}; it meant ${q(esc(meaning(s.parts)))}`); })) +
    sec('Named after something that’s since changed its name', B.ghosts.map(f => { const g = f.kin.map(i => world.feats[i]).find(g => (g.old || []).some(o => o.born <= f.live.born && o.died > f.live.born)); return row(f, `after the ${THING[g.type]} now called ${esc(g.name)}`); })) +
    sec('Letters nobody says', B.silent.slice(0, 3).map(f => row(f, `${nw(f.letters)} letters, ${nw(f.sounds)} sounds: ${esc(f.now.words.map(w => S.say(w)).join(' '))}`))) +
    sec('Oldest still in use', B.old.slice(0, 3).map(f => row(f, `${num(f.age)} years old; ${q(esc(meaning(f.live.stages[0].parts)))}`)));
}
function folk() {
  const share = [0, 0, 0, 0]; let tot = 0; world.land.main.forEach(i => { if (!world.land.sea[i]) { const k = world.holder(i, TODAY); if (k >= 0) share[k]++; tot++; } });
  const show = c => ['hill', 'river', 'wolf', 'king', 'moon'];
  $('folk').innerHTML = `<h2>Who lives here</h2>` + world.langs.map((L, k) => { const pc = Math.round(share[k] / tot * 100); return `<section class="tribe k${k}"><h3>${esc(L.people)}</h3><p>${k ? `They land in ${yr(L.arrive)}` : 'Here before anyone counted'}. ${pc ? `${pc}% of the island still speaks it` : 'Nobody speaks it now; it lives on in the names'}. ${L.headFirst ? 'They say “hill black”, thing first.' : 'They say “black hill”, thing last.'}${L.writes ? '' : ' They never wrote it down.'}</p><table><tr><th></th><th>On arrival</th><th>Today</th></tr>${show().map(c => { const a = L.word(c, L.arrive), b = L.word(c, TODAY), sp = w => esc(S.plain(S.spell([w], L.style)).toLowerCase()); return `<tr><td>${c}</td><td>${sp(a)}</td><td>${pc ? sp(b) : '–'}</td></tr>`; }).join('')}</table><details><summary>${L.laws.length} sound changes</summary><ul>${L.laws.map(l => `<li><time>${l.year}</time>${esc(S.LAWS[l.id].t)}: ${esc(S.LAWS[l.id].law)}.</li>`).join('')}</ul></details></section>`; }).join('');
}
for (const id of ['finds', 'dropped']) $(id).addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) pick(byId(+b.dataset.go)); });

function where() { const y = +$('dropyear').value; $('dropshow').textContent = yr(y); if (spot == null) return; const k = world.holder(spot, y); let near = null, nd = 1e9; world.F.forEach(f => { if (f.type === 'mainland') return; const d = Land.d2(f.at, spot); if (d < nd) { nd = d; near = f; } }); $('where').textContent = `Tap the map to choose where. Right now it’s near ${near.name}, ${k >= 0 ? `where people speak ${who(k)}` : 'where nobody lives yet'} in ${yr(y)}.`; }
function dropped() { $('dropped').innerHTML = planted.map(p => `<button data-go="${p.id}"><span class="n">${esc(p.text)} → ${nameHTML(p.now)}</span><small>left in ${yr(p.live.born)}; said ${esc(p.now.words.map(w => S.say(w)).join(' '))}</small></button>`).reverse().join(''); }
$('dropyear').addEventListener('input', where);
$('drop').addEventListener('submit', e => { e.preventDefault(); const t = $('word').value.trim(); if (!t || spot == null) return; const f = leave(t, spot, +$('dropyear').value); if (!f) { $('where').textContent = 'That needs at least one letter from A to Z.'; return; } remember(); dropped(); setYear(TODAY); pick(f); });
let pid = 5000; function leave(t, cell, y) { const f = H2.plant(world, t, cell, y); if (!f) return null; f.id = pid++; f.type = 'village'; f.asked = y; planted.push(f); return f; }
const remember = () => store.set('left:' + seed, planted.filter(p => !p.gift).map(p => [p.text, p.at, p.asked]).slice(-12));

/* ---------- pick a name ----------
   The way in: any name at all, dropped on the map and worn down while you watch. */
const card = $('card'), fate = $('fate'), beside = () => card.offsetWidth < vw * (digNo ? .72 : .6); // is there map to the right of the card, or only above it?
let fateOf = null, run = 0, runs = 0, waiting = null, gliding = 0;
const BEASTS = new Set('oak birch alder ash wolf eagle deer boar otter crow seal horse sheep heron hare owl bear salmon goose gorse king ghost giant witch moon'.split(' '));
const misheard = f => f.live.stages.filter(s => s.kind === 'mishear').pop();
const frame = () => requestAnimationFrame(() => { if (!world) return; size(); fit(); bake(); later(); });
function halt() { run = 0; clearTimeout(halt.t); cancelAnimationFrame(gliding); fate.classList.remove('run'); }
function ask(on) { // put the question, or put the card away
  shelve(); const was = Math.abs(view.k - view.fit) < .01 && !view.panned; halt(); fateOf = null; waiting = null; card.hidden = !on; $('ask').hidden = false; fate.hidden = true; $('no').hidden = true; doors(!on); box.classList.toggle('ask', on); if (was) frame(); else if (world) later();
}
function hold(text) { // the card's up, but the island isn't yet
  shelve(); card.hidden = false; $('ask').hidden = true; fate.hidden = false; doors(false); box.classList.add('ask'); fate.classList.add('run'); $('skip').hidden = true; $('then').hidden = true; $('sent2').hidden = true;
  $('when2').textContent = 'Year 0'; $('word2').textContent = text || '…'; $('why2').textContent = text ? 'Waiting for the island to rise.' : 'Somebody left a name here. Waiting for the island to rise.';
}
function bestSpot(text) { // the village where history does most with this name: always the same one, so links and reloads agree
  let best = null, top = -1e9; world.F.filter(f => f.type === 'village').forEach(({ at }) => {
    const f = H2.plant(world, text, at, 200); if (!f) return; const out = S.plain(f.now.sp), forms = new Set(f.live.stages.map(s => S.plain(s.sp))).size, m = misheard(f);
    const score = (m ? 3 : 0) + (m && BEASTS.has(m.concept) ? 1.5 : 0) + Math.min(forms, 8) * .5 + (out.length > 3 && out.length < 10 ? 1.5 : 0) - (f.old && f.old.length ? 6 : 0) - (out.toLowerCase() === text.toLowerCase() ? 5 : 0) - (H2.rude(out) ? 50 : 0);
    if (score > top) { top = score; best = at; }
  }); return best;
}
function tryName(text) {
  text = text.trim().replace(/\s+/g, ' '); if (!S.hear(text).length) { $('no').hidden = false; return; } $('no').hidden = true; store.set('met', 1); $('any').blur();
  if (!world) { hold(text); waiting = text; return; } waiting = null; const at = bestSpot(text); if (at == null) return ask(true);
  const f = planted.find(p => !p.gift && p.text === text && p.at === at && p.asked === 200) || leave(text, at, 200); if (/\/word\//.test(location.hash)) setHash('#isle-' + seed); remember(); dropped(); tell(f);
}
function glide(f) { // bring the place into the part of the map the card doesn't cover
  const [x, y] = Land.xy(f.at), wide = beside(), k = wide ? view.fit * 1.5 : digNo ? vw / 95 : view.fit * 2.2, tx = wide ? (card.offsetLeft + card.offsetWidth + vw) / 2 : vw / 2, ty = wide ? vh / 2 : ((document.querySelector('#sheet header').offsetHeight ? 56 : 0) + card.offsetTop) / 2;
  const a = [view.k, view.x, view.y], b = [k, tx - x * k, ty - y * k], put = t => { [view.k, view.x, view.y] = a.map((v, i) => v + (b[i] - v) * t); view.panned = true; moved(); };
  cancelAnimationFrame(gliding); if (calm.matches) return put(1); let t0 = 0; const step = t => { t0 = t0 || t; const u = Math.min(1, (t - t0) / 900); put(1 - (1 - u) ** 3); if (u < 1) gliding = requestAnimationFrame(step); }; gliding = requestAnimationFrame(step);
}
const brief = (s, f) => { const P = many(s.lang); switch (s.kind) {
  case 'plant': return `${f.gift ? 'Somebody leaves' : 'You leave'} ${esc(q(f.text))} with the ${P}. This is how they say it.`;
  case 'mishear': return `Somebody hears ${esc(q(partName(s)))} in it. It sticks.`;
  case 'borrow': return `The ${P} arrive, and repeat what they hear.`;
  case 'law': return S.LAWS[s.law].t + '.';
  case 'tag': return `They add their word for ${esc(s.concept)}.`;
  case 'wear': return 'Too long to say every day.';
  case 'fuse': return 'The pieces run together.';
  case 'rename': case 'translate': return `The ${P} give it up and call it ${esc(q(meaning(s.parts)))}.`;
} return ''; };
function tell(f) { // wear it down on the card, one form at a time
  hush(); stop(); halt(); shelve(); box.classList.add('ask'); card.hidden = false; $('ask').hidden = true; fate.hidden = false; doors(false); $('then').hidden = over(today()); $('skip').hidden = false; $('sent2').hidden = true; $('told').textContent = ''; $('send2').hidden = framed; $('more').textContent = f.gift ? 'Now you pick one' : 'Try another';
  fateOf = sel = f; go('core'); $('core').innerHTML = '<p class="kind">Wearing down…</p>'; fate.classList.add('run'); size(); fit(); bake(); glide(f);
  const seen = []; let was = ''; lives(f).forEach(l => l.stages.forEach(s => { const t = S.plain(s.sp); if (t !== was || s.kind === 'mishear') seen.push(s); was = t; })); const pace = Math.max(520, Math.min(1000, 8000 / seen.length)); let i = 0; const my = run = ++runs;
  const tick = () => { if (my !== run) return; if (i === seen.length) return done(); const s = seen[i++]; setYear(s.year); $('when2').textContent = `Year ${s.year}, among the ${many(s.lang)}`; $('word2').innerHTML = nameHTML(s, false); $('why2').innerHTML = brief(s, f); halt.t = setTimeout(tick, s.kind === 'plant' ? 1900 : s.kind === 'mishear' ? 2100 : pace); }; tick();
}
function done() { const f = fateOf; halt(); setYear(TODAY); core(); rest(); const e = misheard(f); $('told').textContent = `${f.text} is now ${f.name}, said ${f.now.words.map(w => S.say(w)).join(' ')}.${e ? ` Somebody heard ${partName(e)} in it.` : ''}`; if (document.activeElement === document.body || document.activeElement === $('skip')) $('hear2').focus({ preventScroll: true }); }
function rest() { // how the card reads once it's all over
  const f = fateOf; if (!f || run) return; const e = misheard(f), n = num(TODAY - f.live.born);
  $('when2').innerHTML = f.gift ? `Somebody left ${esc(q(f.text))}. ${n} years on, it’s` : `${esc(q(f.text))}, ${n} years on`; $('word2').innerHTML = nameHTML(f.now, false);
  $('why2').innerHTML = `Say it ${esc(f.now.words.map(w => S.say(w)).join(' '))}.${e ? ` There’s ${/^[aeiou]/.test(partName(e)) ? 'an' : 'a'} ${esc(q(partName(e)))} in it now, by mistake.` : ''}`;
}
$('ask').addEventListener('submit', e => { e.preventDefault(); tryName($('any').value); });
$('ask').addEventListener('click', e => { if (e.target.classList.contains('link')) { $('any').value = e.target.textContent; tryName(e.target.textContent); } });
$('shut').onclick = () => { store.set('met', 1); if (digNo) { hush(); store.set('shut', today()); } if (run) done(); ask(false); $('again').focus({ preventScroll: true }); };
$('again').onclick = () => { hush(); ask(true); $('any').value = ''; $('any').focus({ preventScroll: true }); };
$('more').onclick = () => { hush(); ask(true); $('any').value = ''; $('any').focus({ preventScroll: true }); };
$('skip').onclick = done;
$('hear2').onclick = () => wearDown(s => { $('when2').textContent = `Year ${s.year}, among the ${many(s.lang)}`; $('word2').innerHTML = nameHTML(s, false); });
$('send2').onclick = () => send(fateOf, $('sent2'));

/* ---------- the daily dig ----------
   One puzzle a day, the same for everybody: a village's name today, and six words it might once have been. Each wrong
   guess digs down to an older name, and the map goes back with you. They're worked out ahead of time (see digs.js), so
   a dig opens before the island does. Scores stay in this browser. */
let digNo = 0, dug = null, pit = null, book = null; // the dig on the card, what's in it, its village on the map, and every guess so far
const today = () => { const d = new Date(); return Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.parse(Digs.start)) / 864e5) + 1); };
const tries = n => (book = book || store.get('digs') || {})[n] || { g: [] };
const mouth = t => { const [a, b] = t.split("'"), w = S.parse(a); if (b == null) return w; const v = S.parse(b); if (v[0]) v[0].s = 1; return w.concat(v); };
function digAt(n) {
  const [kind, at, asked, six, ...L] = Digs.days[(n - 1) % Digs.days.length].split('|'), w = six.split(' ');
  return { after: Digs.kinds[kind], at: +at, asked: +asked, hit: +w[0], six: w.slice(1), word: w[1 + +w[0]], L: L.map(t => { const [y, k, name, said] = t.split(','); return { year: +y, k: +k, text: name.replace(/\d/g, ''), html: name.replace(/(\d)([^\d ]+)/g, (_, c, t) => `<i class="k${c === '4' ? 'y' : c}">${esc(t)}</i>`), words: said.split(' ').map(mouth) }; }) };
}
const won = n => tries(n).g.includes(digAt(n).hit), over = n => won(n) || tries(n).g.length >= 4;
function running() { let n = today(), k = 0; if (!over(n)) n--; while (n > 0 && tries(n).on && over(n)) { k++; n--; } return k; } // days in a row, each begun on its day
function doors(on) { const done = over(today()); $('doors').hidden = !on; $('daily').textContent = done ? 'Today’s dig: done' : 'Today’s dig'; $('daily').className = done ? 'quiet' : ''; }
document.addEventListener('visibilitychange', () => { if (!$('doors').hidden) doors(true); }); // left open past midnight
function shelve() { // put the dig away
  if (!digNo) return; digNo = 0; pit = null; $('dig').hidden = true; box.classList.remove('dig'); document.body.classList.remove('digging'); stop(); if (/^#dig/.test(location.hash)) setHash('#isle-' + seed); if (world) setYear(TODAY);
}
function dig(n) {
  const now = today(); hush(); ask(false); digNo = n >= 1 && n <= now ? n : now; dug = digAt(digNo); card.hidden = false; $('ask').hidden = true; $('dig').hidden = false; $('sent3').hidden = true; doors(false); box.classList.add('ask', 'dig'); document.body.classList.add('digging');
  $('dign').textContent = digNo === now ? `Today’s dig, number ${digNo}` : `Dig ${digNo} (today’s is ${now})`; $('digq').textContent = `Somebody named a village after ${dug.after}. What was it?`;
  $('six').innerHTML = dug.six.map((w, i) => `<button class="quiet" data-i="${i}">${esc(w)}</button>`).join(''); beds();
  if (seed !== Digs.isle) { setHash('#isle-' + Digs.isle); make(Digs.isle); } else if (world) { size(); fit(); bake(); sink(true); }
}
function beds() { // the layers dug so far, and what's left to choose from
  const { g } = tries(digNo), end = over(digNo), at = Math.min(g.length, 3), l = dug.L[at], last = g[g.length - 1], folk = Digs.people[l.k].replace(/an$/, 'ans');
  $('hint').textContent = !end ? !g.length ? 'Bold green letters are what’s left of the word. Guess wrong, and you dig to an older name.' : at === 3 ? `Not ${dug.six[last]}. That’s bedrock: what the ${folk} called it in ${l.year}. Last guess.` : `Not ${dug.six[last]}. Down you go, to what the ${folk} called it in ${l.year}.`
    : won(digNo) ? `It was ${dug.word}. ${['You got it from the top, with no digging.', 'You got it one layer down.', 'You got it two layers down.', 'You got it at the very bottom.'][g.length - 1]}` : `It was ${dug.word}. That one stayed buried.`;
  $('beds').innerHTML = dug.L.map((l, i) => i > at && !end ? '<li class="undug"></li>' : `<li class="k${l.k}"><button data-bed="${i}" aria-label="Hear ${esc(l.text)}, ${i ? 'from ' + l.year : 'today’s name'}"><time>${i ? l.year : 'Today'}</time><span class="n">${l.html}</span><span class="voice">${esc(l.words.map(w => S.say(w)).join(' '))}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path d="M15 9a4 4 0 0 1 0 6M17.6 6.4a8 8 0 0 1 0 11.2" fill="none"/></svg></button></li>`).join('') + (end ? `<li class="ky"><p><time>First</time><span class="n">${esc(dug.word)}</span></p></li>` : '');
  [...$('six').children].forEach((b, i) => { const no = g.includes(i); b.classList.toggle('no', no); if (no) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', `${dug.six[i]}, wrong`); } });
  $('six').hidden = end; $('dug').hidden = !end; $('now').hidden = digNo === today(); $('brag').hidden = framed; const k = running(); $('soon').textContent = `Next dig at midnight.${k > 1 ? ` That’s ${nw(k)} days running.` : ''}`;
  box.style.setProperty('--need', card.scrollHeight + (innerHeight < 600 ? 10 : 66) + box.clientHeight - card.offsetTop - card.offsetHeight + 'px');
}
function sink(first) { // on the map: the village under the name you've dug to, with everybody back where they were
  if (!digNo || !world || seed !== Digs.isle) return; const l = dug.L[over(digNo) ? 0 : Math.min(tries(digNo).g.length, 3)];
  if (!pit) { const f = H2.plant(world, dug.word, dug.at, dug.asked); if (!f) return; pit = { ...f, old: [], all: f.live.stages }; }
  const st = pit.all.find(s => s.year === l.year && S.plain(s.sp) === l.text); if (!st) { pit = null; return; } pit.live = { ...pit.live, stages: [{ ...st, year: 0 }] }; // only ever the layer you've reached, whatever the slider says
  last.delete(pit.id); glide(pit); const to = l === dug.L[0] ? TODAY : l.year; stop(); if (first || calm.matches) return setYear(to);
  const from = year; let t0 = 0, was = 0; const step = t => { t0 = t0 || t; const u = Math.min(1, (t - t0) / 900); if (u === 1) { ticking = 0; return setYear(to); } if (t - was > 66) { was = t; setYear(from + (to - from) * (1 - (1 - u) ** 2)); } ticking = requestAnimationFrame(step); }; ticking = requestAnimationFrame(step);
}
$('six').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.classList.contains('no') || over(digNo)) return; const t = tries(digNo); if (!t.g.length && digNo === today()) t.on = 1; t.g.push(+b.dataset.i); book[digNo] = t; store.set('digs', book); hush(); beds(); sink();
  if (over(digNo)) { store.set('met', 1); $(framed ? 'watch' : 'brag').focus({ preventScroll: true }); card.scrollTop = 0; const y = $('digq').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y - 12, behavior: calm.matches ? 'auto' : 'smooth' }); }
});
$('beds').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const l = dug.L[+b.dataset.bed]; utter([{ words: l.words, lang: l.k, el: b }]); } });
$('watch').onclick = () => { const to = { gift: { text: dug.word, cell: dug.at, year: dug.asked } }; if (world && seed === Digs.isle) tell(arrive(to)); else { hold(); make(Digs.isle, null, to); } };
$('brag').onclick = () => {
  const n = tries(digNo).g.length, ok = won(digNo), url = `${location.origin}${location.pathname}#dig-${digNo}`;
  const text = `Hill Hill Hill, dig ${digNo}\n${'🟫'.repeat(ok ? n - 1 : 4)}${ok ? '🟩' + '⬜'.repeat(4 - n) : ''} ${ok ? ['Got it from the top', 'Got it one layer down', 'Got it two layers down', 'Got it at the very bottom'][n - 1] : 'It stayed buried'}\n“${dug.L[0].text}” is a village named after ${dug.after}. What was it?`;
  share({ title: `Dig ${digNo}`, text, url }, text + '\n' + url, $('sent3'));
};
$('daily').onclick = $('now').onclick = $('then').firstChild.onclick = () => dig();

/* ---------- tabs ---------- */
const TABS = ['core', 'finds', 'real', 'folk', 'leave'];
function go(t, focus) { tab = t; TABS.forEach(k => { const b = $('t-' + k); b.setAttribute('aria-selected', k === t); b.tabIndex = k === t ? 0 : -1; $(k).hidden = k !== t; }); if (focus) $('t-' + t).focus(); if (t !== 'core') hush(); if (t === 'leave') where(); $('side').scrollTop = 0; if (world) later(); }
TABS.forEach((k, i) => { $('t-' + k).onclick = () => go(k); $('t-' + k).onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) go(TABS[(i + d + TABS.length) % TABS.length], true); }; });
function pick(f, quiet) { if (!f || !f.live) return; if (digNo && !quiet) ask(false); if (run) setYear(TODAY); if (fateOf && f !== fateOf) ask(false); halt(); sel = f; go('core'); core(); if (!quiet) setHash(f.planted ? '#isle-' + seed : linkTo(f)); if (f.type !== 'mainland') { if (year < f.live.born) setYear(TODAY); show(f); } if (!quiet && vw < 941 && innerWidth <= 940) { const r = $('side').getBoundingClientRect(); if (r.top > innerHeight * .72) scrollBy({ top: Math.min(r.top - innerHeight * .5, 420), behavior: calm.matches ? 'auto' : 'smooth' }); } later(); }

/* ---------- time ---------- */
let events = [];
const SIDE = b => { const [x, y] = Land.xy(b), [cx, cy] = [Land.W / 2, Land.H / 2], a = Math.atan2(y - cy, (x - cx) * .75); return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][Math.round(a / (Math.PI / 4) + 8) % 8]; };
function setYear(y) { year = Math.max(0, Math.min(TODAY, Math.round(y))); $('year').value = year; $('when').textContent = year === TODAY ? 'Today' : yr(year); let ev = events[0]; for (const e of events) if (e[0] <= year) ev = e; $('event').textContent = `${yr(ev[0])}: ${ev[1]}`; if (world) later(); }
$('year').addEventListener('input', e => { const y = +e.target.value; stop(); if (run) done(); setYear(y); });
let ticking = 0; function stop() { cancelAnimationFrame(ticking); clearTimeout(ticking); ticking = 0; $('play').textContent = 'Play'; $('play').setAttribute('aria-label', 'Play 2,400 years'); }
$('play').onclick = () => { if (ticking) return stop(); if (run) done(); if (year >= TODAY) setYear(0); $('play').textContent = 'Stop'; $('play').setAttribute('aria-label', 'Stop'); let t0 = 0, y0 = year, lastL = 0; const step = t => { if (!t0) { t0 = t; } const y = y0 + (t - t0) / 1000 * 85; if (y >= TODAY) { setYear(TODAY); return stop(); } if (t - lastL > (calm.matches ? 900 : 66)) { lastL = t; setYear(y); } ticking = requestAnimationFrame(step); }; ticking = requestAnimationFrame(step); };

/* ---------- make an island ---------- */
const breathe = () => new Promise(r => setTimeout(r, 0)); let making = 0;
async function make(s, keep, to) {
  const my = ++making; stop(); hush(); if (fateOf || (digNo && String(s) !== Digs.isle)) ask(false); pit = null; seed = String(s); world = null; C = null; sel = null; planted = []; last.clear(); svg.innerHTML = ''; $('wait').hidden = false; $('key').innerHTML = ''; $('seed').value = seed; size();
  const x = cv.getContext('2d'), small = document.createElement('canvas'); small.width = Land.W; small.height = Land.H; const sx = small.getContext('2d'), img = sx.createImageData(Land.W, Land.H);
  const say = t => $('waitmsg').textContent = t; let r, g = Land.growing(seed); say('Raising the land');
  const sea = [13, 71, 84];
  for (;;) { r = g.next(); if (r.done) break; const { h, sea: wet, step } = r.value; let mx = .001; for (let i = 0; i < h.length; i++) if (h[i] > mx) mx = h[i]; for (let i = 0; i < h.length; i++) { const o = i * 4; if (wet[i]) { img.data[o] = sea[0]; img.data[o + 1] = sea[1]; img.data[o + 2] = sea[2]; } else { const v = 150 + 80 * h[i] / mx + (h[i] - h[i - Land.W - 1]) / mx * 700; img.data[o] = v; img.data[o + 1] = v * 1.0; img.data[o + 2] = v * .93; } img.data[o + 3] = 255; } sx.putImageData(img, 0, 0); const k = Math.max(vw / Land.W, vh / Land.H) * .86; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0d4754'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingEnabled = true; x.drawImage(small, (vw - Land.W * k) / 2 * dpr, (vh - Land.H * k) / 2 * dpr, Land.W * k * dpr, Land.H * k * dpr); if (step > .3) say('Cutting the rivers'); await breathe(); if (my !== making) return; }
  say('Landing the first boats'); await breathe(); const land = Land.survey(r.value); const b = H2.building(seed, land); let y; for (;;) { y = b.next(); if (y.done) break; say(y.value ? `Year ${yr(y.value)}` : 'Teaching them to talk'); await breathe(); if (my !== making) return; }
  say('Inking the map'); await breathe(); if (my !== making) return; const W = y.value; C = Chart.chart(land); T = Chart.tides(W); world = W;
  document.title = 'Hill Hill Hill';
  events = [[0, `the ${many(0)} already live here. They don’t write anything down.`]].concat([1, 2, 3].map(k => [W.arrive[k], `the ${many(k)} land in the ${SIDE(W.beaches[k])}.`]), [[W.surveyed, 'the first survey. Spellings freeze; sounds don’t.']]).sort((a, b) => a[0] - b[0]);
  $('ticks').innerHTML = [0, 1, 2, 3].map(k => `<i class="k${k}" style="flex:${(W.arrive[k + 1] || TODAY) - W.arrive[k]}"></i>`).join('');
  $('key').innerHTML = [0, 1, 2, 3].map(k => `<li><button class="k${k}">${esc(who(k))} <span>${k ? 'from ' + yr(W.arrive[k]) : 'first here'}</span></button></li>`).join('');
  size(); fit(); bake(); $('wait').hidden = true;
  const left = store.get('left:' + seed) || []; left.forEach(([t, c, yy]) => { try { leave(t, c, yy); } catch { } }); dropped();
  const vil = W.F.filter(f => f.type === 'village'); spot = keep && keep.spot != null ? keep.spot : (vil[3] || W.F[1]).at; finds(); real(); folk(); const came = arrive(to); setYear(keep && keep.year != null ? keep.year : TODAY); pick(came || (keep && keep.sel != null && byId(keep.sel)) || W.best.tauto[0] || W.F[1], true); if (keep && keep.tab) go(keep.tab);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { widths.clear(); later(); });
  if (waiting) tryName(waiting); else if (to && to.gift) { if (came) tell(came); else ask(true); } else sink(true);
}
$('key').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { go('folk'); const k = +b.className[1], el = $('folk').querySelectorAll('.tribe')[k]; el.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); } });
const cleanSeed = v => String(v).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 7);
const setHash = h => { try { history.replaceState(null, '', h); } catch { } };
$('next').onclick = () => { const s = String(1 + Math.floor(Math.random() * 99999)); setHash('#isle-' + s); make(s); };
$('isle').addEventListener('submit', e => { e.preventDefault(); const s = cleanSeed($('seed').value); if (s) { setHash('#isle-' + s); make(s); } });
addEventListener('hashchange', () => { const r = route(); if (!r) return; if (r.dig != null) return dig(r.dig); if (r.seed !== seed || !world) make(r.seed, null, r); else { const f = arrive(r); if (r.gift && f) tell(f); else pick(f, true); } });

const ro = new ResizeObserver(() => { if (!world || (box.clientWidth === vw && box.clientHeight === vh)) return; const wasFit = Math.abs(view.k - view.fit) < .01; const cx = (vw / 2 - view.x) / view.k, cy = (vh / 2 - view.y) / view.k, k = view.k; size(); fit(); if (!wasFit) { view.k = k; view.x = vw / 2 - cx * k; view.y = vh / 2 - cy * k; } bake(); later(); }); ro.observe(box);
const retheme = () => { const p = dark() ? NIGHT : DAY; if (p !== pal) { pal = p; if (world) { bake(); later(); } } };
const themeWatch = new MutationObserver(retheme); themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);

const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ seed, year, tab, spot, sel: sel && !sel.planted ? sel.id : null, word: $('word').value, drop: $('dropyear').value }));
const begin = d => { d = d || {}; if (d.word != null) $('word').value = d.word; if (d.drop != null) $('dropyear').value = d.drop; const r = route(); go('core'); const met = store.get('met'), plain = !r && !d.seed; if (r && r.gift) hold(); else { ask(plain && !met); if (r ? r.dig != null : plain && met && !over(today()) && store.get('shut') !== today()) dig(r && r.dig); } make((r && r.seed) || d.seed || FIRST, d.seed ? d : null, r); };
if (hot && hot.ready) hot.ready(begin); else begin(hot && hot.data);
}

// The score streams from a file; everything you touch is made here, live.
import { clamp } from './gl.js';
let ctx, master, dry, wet, music, bells = {}, src = null, score = null, tape = null, silent = null, voices = 0;
export const audio = {
  get ctx() { return ctx; }, get ready() { return !!(score || tape); }, muted: false, startedAt: 0,
  /** Must be called from a tap. */
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' }); master = ctx.createGain();
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = .003; lim.release.value = .22;
      master.connect(lim).connect(ctx.destination); dry = ctx.createGain(); dry.connect(master); music = ctx.createGain(); music.gain.value = .92; music.connect(master);
      wet = ctx.createConvolver(); wet.buffer = echo(); const w = ctx.createGain(); w.gain.value = .5; wet.connect(w).connect(master);
      noises(); master.gain.value = this.muted ? 0 : 1;
      // An iPhone on silent mutes Web Audio unless a media element is playing too.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      silent = new Audio(hush()); silent.loop = true; silent.setAttribute('playsinline', ''); silent.play().catch(() => {});
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },
  async load(url, onProgress) { try { await this.pull(url, onProgress); } catch { this.spare = url; onProgress?.(1); } },
  async pull(url, onProgress) {
    const r = await fetch(url), total = +r.headers.get('content-length') || 4241285, rd = r.body && r.body.getReader ? r.body.getReader() : null; let got = 0; const parts = [];
    if (!r.ok) throw new Error('score ' + r.status);
    if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(.99, got / total)); } else parts.push(new Uint8Array(await r.arrayBuffer()));
    this.raw = await new Blob(parts).arrayBuffer(); onProgress?.(1);
  },
  async decode() {
    if (this.spare && !tape && ctx) { tape = new Audio(this.spare); tape.preload = 'auto'; }      // some hosts allow media but not fetch
    if (score || !this.raw || !ctx) return; const raw = this.raw; this.raw = null; score = await new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); p && p.then && p.then(ok, no); }); },
  /** Play the score so that musical time T is now. The file begins at T = -34. */
  play(T, fade = .4) {
    this.stop(.1); if (tape && !score) { tape.currentTime = Math.max(0, T + 34); tape.volume = this.muted ? 0 : 1; tape.play().catch(() => {}); this.zero = 1; return true; }
    if (!score || !ctx) return false; const g = ctx.createGain(); src = ctx.createBufferSource(); src.buffer = score; src.connect(g).connect(music); src.g = g; const now = ctx.currentTime + .03; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + fade); src.start(now + Math.max(0, -34 - T), Math.max(0, T + 34)); this.zero = now - T; this.lat = ctx.outputLatency || ctx.baseLatency || 0; return true; },
  stop(fade = .8) { if (tape && !score) { tape.pause(); this.zero = null; return; } if (!src) return; const s = src; src = null; this.zero = null; try { s.g.gain.cancelScheduledValues(ctx.currentTime); s.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); s.stop(ctx.currentTime + fade); } catch {} },
  /** Where the score has got to, or null if it isn't playing. */
  time() { if (tape && !score) return this.zero && !tape.paused && tape.readyState > 2 ? tape.currentTime - 34 : null; return src && this.zero != null && ctx.state === 'running' ? ctx.currentTime - this.zero - Math.min(.25, this.lat || 0) : null; },
  mute(m) { this.muted = m; if (tape) tape.volume = m ? 0 : 1; if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .05); },
  hold(h) { if (tape && this.zero) h ? tape.pause() : tape.play().catch(() => {}); if (ctx) h ? ctx.suspend() : ctx.resume(); if (silent) h ? silent.pause() : silent.play().catch(() => {}); },

  /** One shell. d is the distance in metres; the bang arrives when sound would. */
  bang(kind, size, d, pan, level = 1) {
    if (!ctx || ctx.state !== 'running' || voices > 26) return; const t = ctx.currentTime + Math.min(2.2, d / 343), far = clamp(1 - d / 1100, .12, 1);
    const one = (buf, g, rate, f, w, at = t) => { const s = ctx.createBufferSource(), a = ctx.createGain(), l = ctx.createBiquadFilter(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; l.type = 'lowpass'; l.frequency.value = f; a.gain.value = g; if (p.pan) p.pan.value = clamp(pan, -.9, .9); s.connect(l).connect(a).connect(p); p.connect(dry); if (w) { const q = ctx.createGain(); q.gain.value = w; p.connect(q).connect(wet); } voices++; s.onended = () => voices--; s.start(at); };
    if (kind === 'mine' || kind === 'comet') return one(bells.thump, .32 * level * far, .9 + Math.random() * .3, 1400, .3);
    if (kind === 'waterfall' || kind === 'wheel' || kind === 'gerb') return one(bells.fizz, .16 * level * far, 1, 7000, .1);
    one(bells.boom, .75 * level * far * Math.min(1.35, size), (1.25 - size * .28) * (.92 + Math.random() * .16), 500 + 5200 * far * far, .5);
    if (kind === 'crackle' || kind === 'strobe' || kind === 'brocade' || kind === 'crossette') one(bells.crackle, .30 * level * far, .9 + Math.random() * .25, 9000, .25, t + (kind === 'crossette' ? .9 : 1.1));
  },
  whistle(pan) { if (!ctx || voices > 22) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bells.whistle; s.playbackRate.value = .85 + Math.random() * .4; g.gain.value = .035; s.connect(g).connect(dry); voices++; s.onended = () => voices--; s.start(); },
  /** A bell at a given pitch, for playing the tune with your fingers. */
  note(m, v = 1) { if (!ctx) return; for (const [semi, g] of [[0, .34], [12, .12], [-12, .16]]) { const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = bells.note; s.playbackRate.value = 2 ** ((m + semi - 64) / 12); a.gain.value = g * v; s.connect(a); a.connect(dry); a.connect(wet); s.start(); } },
};
const buf = (sec, fn, ch = 1) => { const sr = ctx.sampleRate, n = sec * sr | 0, b = ctx.createBuffer(ch, n, sr); for (let c = 0; c < ch; c++) fn(b.getChannelData(c), sr, n); return b; };
function noises() {
  const R = () => Math.random() * 2 - 1;
  bells.boom = buf(1.9, (d, sr, n) => { let a = 0, b = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = R(); a += (w - a) * (.05 + .5 * Math.exp(-t / .02)); b += (a - b) * .35; ph += (38 + 95 * Math.exp(-t / .05)) / sr; d[i] = Math.tanh((b * 3.4 * Math.exp(-t / .22) + Math.sin(ph * 6.2832) * Math.exp(-t / .28) * 1.25 + w * .8 * Math.exp(-t / .006)) * 1.3) * Math.min(1, (n - i) / 2000); } });
  bells.thump = buf(.7, (d, sr, n) => { let a = 0, ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += (R() - a) * .12; ph += (52 + 90 * Math.exp(-t / .03)) / sr; d[i] = (Math.sin(ph * 6.2832) * Math.exp(-t / .1) + a * 1.6 * Math.exp(-t / .07)) * Math.min(1, (n - i) / 800); } });
  bells.crackle = buf(2.2, (d, sr, n) => { for (let k = 0; k < 190; k++) { const p = Math.pow(Math.random(), .8) * (n - 900) | 0, g = Math.random() ** 2 * (1 - p / n), L = 60 + Math.random() * 380; for (let i = 0; i < L * 3; i++) d[p + i] += R() * g * Math.exp(-i / L * 2.2); } });
  bells.fizz = buf(4, (d, sr, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / n, w = R(); l += (w - l) * .5; d[i] = (w - l) * (.7 + .3 * R()) * Math.min(1, t * 12) * (1 - t); } });
  bells.whistle = buf(.8, (d, sr, n) => { let ph = 0; for (let i = 0; i < n; i++) { const t = i / n; ph += (900 + 1500 * t + 40 * Math.sin(t * 90)) / sr; d[i] = Math.sin(ph * 6.2832) * Math.sin(Math.PI * t) ** .7; } });
  bells.note = buf(3.4, (d, sr, n) => { const P = [[1, 1, 1], [2, .62, .6], [3.01, .3, .38], [4.05, .2, .26], [5.4, .11, .16], [6.8, .07, .1], [.5, .16, 1.1]], f = 329.628; for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (const [r, a, k] of P) v += a * Math.sin(6.2832 * f * r * t) * Math.exp(-t / (k * .95)); d[i] = v * .5 * Math.min(1, t / .0015) * Math.min(1, (n - i) / 3000); } });
}
function echo() { return buf(2.8, (d, sr, n) => { let l = 0; for (let i = 0; i < n; i++) { const t = i / sr; l += (Math.random() * 2 - 1 - l) * (.55 * Math.exp(-t * 1.1) + .05); d[i] = l * Math.exp(-t * 2.3) * Math.min(1, t / .03) * .22; } for (const [t, g] of [[.17, .22], [.31, .2], [.52, .16], [.83, .1], [1.2, .06]]) { const p = (t + Math.random() * .02) * sr | 0; for (let i = 0; i < 900; i++) d[p + i] += (Math.random() * 2 - 1) * g * Math.exp(-i / 220) * .5; } }, 2); }
function hush() { const n = 4410, a = new Uint8Array(44 + n), v = new DataView(a.buffer), s = (o, t) => { for (let i = 0; i < t.length; i++) a[o + i] = t.charCodeAt(i); }; s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 44100, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); a.fill(128, 44); let b = ''; for (const x of a) b += String.fromCharCode(x); return 'data:audio/wav;base64,' + btoa(b); }

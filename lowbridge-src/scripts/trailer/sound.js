// The trailer's soundtrack: the game's own band at 120 bpm, the clips' own sound, and a few thumps.
import { LENGTH, SHOTS } from './edit.js';
import { createBand } from '/src/music.ts';
import { createSfx } from '/src/audio.ts';

const RATE = 48000;
const SIX = 0.125;
const BASE = { bpm: 120, pad: 0.5, keys: 0, bass: 1, drums: 1, arp: 0.7, tone: 9000, level: 1 };
/** Bars of the score: when, how many sixteenths, which bar of the game's loop, which mood, how it's played. */
const BARS = [
  [0, 12, 0, 'chase', {}],
  [2, 16, 0, 'quiet', { bass: 0, drums: 0, arp: 0, pad: 1.7, tone: 1400 }],
  [4, 16, 0, 'contest', { arp: 0.35, keys: 0.7 }],
  [6, 16, 2, 'contest', { arp: 0.35, keys: 0.7 }],
  [8, 16, 3, 'contest', { arp: 0.5, keys: 0.6 }],
  [10, 16, 4, 'chase', {}],
  [12, 16, 5, 'chase', {}],
  [14, 16, 7, 'chase', {}],
  [16, 16, 0, 'tide', { pad: 1, drums: 0.8 }],
  [18, 16, 2, 'tide', { pad: 1 }],
  [20, 16, 4, 'chase', { arp: 1 }],
  [22, 8, 7, 'chase', { arp: 1, bass: 1.1 }],
  [24, 16, 0, 'dawn', { pad: 1.1, keys: 1.1, bass: 0.9, drums: 0.5, arp: 0, tone: 7000 }],
  [26, 16, 2, 'dawn', { pad: 1.1, keys: 1.1, bass: 0.8, drums: 0.7, arp: 0, tone: 7000 }],
  [28, 16, 0, 'dawn', { pad: 1.2, keys: 1, bass: 0.9, drums: 0.4, arp: 0, tone: 7000 }],
];

export async function render() {
  const ctx = new OfflineAudioContext(2, RATE * LENGTH, RATE);
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -9;
  master.ratio.value = 8;
  master.attack.value = 0.002;
  master.release.value = 0.12;
  master.connect(ctx.destination);

  // ------------------------------------------------------------ the band
  const band = createBand(ctx);
  const music = ctx.createGain();
  // The game's mix is warm and low, for headphones at night. A phone speaker needs less bottom and more edge.
  const shelf = (type, freq, gain, from, to) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.gain.value = gain;
    if (type === 'peaking') f.Q.value = 0.7;
    from.connect(f);
    if (to) f.connect(to);
    return f;
  };
  band.output.connect(music);
  shelf('highshelf', 5200, 5, shelf('highshelf', 1700, 9, shelf('peaking', 900, 5, shelf('lowshelf', 160, -12, music))), master);
  band.gain.gain.value = 1.7;
  for (const [at, count, bar, mood, how] of BARS) {
    const a = { ...BASE, ...how };
    band.tone.frequency.setValueAtTime(a.tone, at);
    for (let i = 0; i < count; i++) band.step(bar * 16 + i, at + i * SIX + 0.002, a, mood);
  }
  const m = music.gain;
  m.setValueAtTime(0.8, 0);
  // The crash takes the band out; so does the gap before the title.
  for (const [at, v, over] of [[1.5, 0.0001, 0.05], [2, 0.32, 0.4], [3.97, 1, 0.02], [23, 0.0001, 0.03], [23.98, 0.95, 0.01], [28.7, 0.0001, 1.25]]) {
    m.setValueAtTime(m.last ?? 0.8, at);
    m.linearRampToValueAtTime(v, at + over);
    m.last = v;
  }

  // ----------------------------------------------------------- the clips
  for (const s of SHOTS) {
    if (!s.clip || !s.gain) continue;
    const [at, to, from] = s.sound ?? [s.at, s.to, s.from];
    const r = await fetch(`/reel/${s.clip}.pcm`);
    if (!r.ok) continue;
    const pcm = new Int16Array(await r.arrayBuffer());
    const buf = ctx.createBuffer(2, pcm.length / 2, RATE);
    for (const ch of [0, 1]) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = pcm[i * 2 + ch] / 32768;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(s.gain, at + 0.012);
    g.gain.setValueAtTime(s.gain, to - 0.02);
    g.gain.linearRampToValueAtTime(0, to);
    src.connect(g).connect(master);
    src.start(at, from, to - at);
  }

  // ----------------------------------------------------- thumps and wind
  const noise = ctx.createBuffer(1, RATE * 4, RATE);
  const nd = noise.getChannelData(0);
  let seed = 4242;
  for (let i = 0; i < nd.length; i++) {
    seed = (seed * 16807) % 2147483647;
    nd[i] = (seed / 2147483647) * 2 - 1;
  }
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2));
  const deep = ctx.createGain();
  deep.gain.value = 0.5;
  drive.connect(deep).connect(master);
  const boom = (at, level, long = 1) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(190, at);
    o.frequency.exponentialRampToValueAtTime(58, at + 0.09);
    o.frequency.exponentialRampToValueAtTime(34, at + 0.6 * long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9 * long);
    o.connect(g).connect(drive);
    o.start(at);
    o.stop(at + long);
    // The part of a thump a phone can play.
    const p = ctx.createOscillator();
    p.type = 'sawtooth';
    p.frequency.setValueAtTime(520, at);
    p.frequency.exponentialRampToValueAtTime(150, at + 0.12);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(level * 0.42, at);
    pg.gain.exponentialRampToValueAtTime(0.0001, at + 0.28 * long);
    p.connect(pg).connect(master);
    p.start(at);
    p.stop(at + 0.3 * long);
    burst(at, 0.3 * long, level * 0.9, 'bandpass', 1300, 0.5);
  };
  const burst = (at, dur, level, type, freq, q = 0.7) => {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    n.connect(f).connect(g).connect(master);
    n.start(at, (at * 1.7) % 2, dur);
  };
  const whoosh = (to, dur, level, low = 300, high = 5200) => {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(low, to - dur);
    f.frequency.exponentialRampToValueAtTime(high, to);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, to - dur);
    g.gain.exponentialRampToValueAtTime(level, to - 0.02);
    g.gain.linearRampToValueAtTime(0, to + 0.03);
    n.connect(f).connect(g).connect(master);
    n.start(to - dur, 0.3);
    n.stop(to + 0.05);
  };
  const ping = (at, f, dur, level) => {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(master);
    o.start(at);
    o.stop(at + dur);
  };
  // The bang.
  boom(0, 0.9);
  burst(0, 0.6, 0.4, 'highpass', 4000);
  // The wall: a thump, bent metal, and bits still landing.
  boom(1.5, 1.15, 1.3);
  burst(1.5, 0.5, 1.9, 'bandpass', 2100, 0.4);
  burst(1.5, 0.35, 0.8, 'highpass', 4500);
  for (const [i, f] of [311, 523, 787, 1187, 1693].entries()) ping(1.5 + i * 0.004, f, 0.42 - i * 0.05, 0.16);
  for (let i = 0; i < 9; i++) ping(1.62 + i * 0.045 + ((i * 7) % 5) * 0.006, 2300 + ((i * 577) % 2600), 0.07, 0.11);
  whoosh(4, 0.9, 0.34);
  boom(4, 0.7);
  whoosh(8, 0.3, 0.2);
  whoosh(10, 0.4, 0.28);
  for (const at of [10, 11, 12]) boom(at, 0.5, 0.6);
  whoosh(13, 0.3, 0.22);
  boom(13, 0.55, 0.7);
  whoosh(16, 0.7, 0.35, 120, 2600);
  boom(16, 0.9, 1.5);
  // Everything climbs, then stops dead.
  whoosh(23, 3, 0.32, 250, 7500);
  const rise = ctx.createOscillator();
  rise.type = 'sawtooth';
  rise.frequency.setValueAtTime(146.8, 20);
  rise.frequency.exponentialRampToValueAtTime(587.3, 23);
  const rg = ctx.createGain();
  rg.gain.setValueAtTime(0.0001, 20);
  rg.gain.exponentialRampToValueAtTime(0.06, 22.95);
  rg.gain.linearRampToValueAtTime(0, 23);
  rise.connect(rg).connect(master);
  rise.start(20);
  rise.stop(23.05);
  for (let i = 0; i < 16; i++) burst(22 + i * 0.0625, 0.07, 0.08 + i * 0.012, 'bandpass', 1500 + i * 60, 1);
  boom(24, 1.3, 2);
  burst(24, 1.8, 0.6, 'highpass', 3600);

  // The van's real horn, twice.
  let clock = 0;
  const speaker = ctx.createGain();
  speaker.gain.value = 1.6;
  speaker.connect(master);
  const proxy = new Proxy(ctx, {
    get: (o, k) => {
      if (k === 'currentTime') return clock;
      if (k === 'state') return 'running';
      if (k === 'destination') return speaker;
      const v = o[k];
      return typeof v === 'function' ? v.bind(o) : v;
    },
  });
  window.AudioContext = function () {
    return proxy;
  };
  const sfx = createSfx();
  sfx.unlock();
  for (const at of [23.25, 23.5]) {
    clock = at;
    sfx.honk();
  }

  const buf = await ctx.startRendering();
  const [l, r] = [buf.getChannelData(0), buf.getChannelData(1)];
  const pcm = new Float32Array(l.length * 2);
  for (let i = 0; i < l.length; i++) {
    pcm[i * 2] = l[i];
    pcm[i * 2 + 1] = r[i];
  }
  const u = new Uint8Array(pcm.buffer);
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}

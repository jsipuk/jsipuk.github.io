// The score, played live by small synths: no audio files. One eight-bar loop in
// D minor that thins out on foot, finds its bass and drums behind the wheel, and
// quickens for a chase, a contest or a rising tide. Also the rain and the engine.

export type Mood = 'title' | 'foot' | 'drive' | 'chase' | 'contest' | 'tide' | 'dawn' | 'quiet';

interface Arrangement {
  bpm: number;
  pad: number;
  keys: number;
  bass: number;
  drums: number;
  arp: number;
  /** Low-pass on the whole band, Hz: how far away the music feels. */
  tone: number;
  level: number;
}

const MOODS: Record<Mood, Arrangement> = {
  title: { bpm: 82, pad: 1, keys: 1, bass: 0.7, drums: 0.35, arp: 0, tone: 5200, level: 0.85 },
  foot: { bpm: 82, pad: 1, keys: 1, bass: 0.35, drums: 0, arp: 0, tone: 3600, level: 0.85 },
  drive: { bpm: 82, pad: 0.7, keys: 0.7, bass: 1, drums: 0.9, arp: 0, tone: 6500, level: 0.74 },
  chase: { bpm: 124, pad: 0.35, keys: 0, bass: 1, drums: 1, arp: 0.8, tone: 9000, level: 0.86 },
  contest: { bpm: 104, pad: 0.5, keys: 0.35, bass: 1, drums: 1, arp: 0.55, tone: 8000, level: 0.82 },
  tide: { bpm: 112, pad: 0.8, keys: 0.2, bass: 1, drums: 1, arp: 0.7, tone: 9000, level: 0.88 },
  dawn: { bpm: 74, pad: 1, keys: 1, bass: 0.55, drums: 0, arp: 0, tone: 7000, level: 0.8 },
  quiet: { bpm: 82, pad: 0.6, keys: 0, bass: 0, drums: 0, arp: 0, tone: 900, level: 0.4 },
};

/** Bars of the loop as MIDI notes: bass root, then the chord above it. Dawn borrows the major. */
const CHORDS: { root: number; notes: number[] }[] = [
  { root: 38, notes: [53, 57, 60, 64] }, // Dm9
  { root: 38, notes: [53, 57, 60, 62] },
  { root: 34, notes: [50, 53, 57, 62] }, // Bbmaj7
  { root: 36, notes: [52, 55, 57, 62] }, // C6/9
  { root: 31, notes: [53, 55, 58, 62] }, // Gm7
  { root: 31, notes: [53, 57, 58, 62] },
  { root: 33, notes: [52, 55, 57, 62] }, // A7sus
  { root: 33, notes: [49, 55, 57, 61] }, // A7
];
const DAWN: { root: number; notes: number[] }[] = [
  { root: 38, notes: [54, 57, 61, 64] },
  { root: 38, notes: [54, 57, 62, 66] },
  { root: 43, notes: [54, 59, 62, 66] },
  { root: 36, notes: [52, 55, 59, 62] },
  { root: 35, notes: [54, 57, 62, 66] },
  { root: 43, notes: [55, 59, 62, 66] },
  { root: 33, notes: [52, 57, 61, 64] },
  { root: 33, notes: [52, 55, 61, 64] },
];

/** The tune: [sixteenth, scale step above the chord's third, length] per bar pair. Sparse, so it sits under play. */
const TUNE: [number, number, number][][] = [
  [[3, 2, 3], [6, 3, 6], [14, 1, 4]],
  [[6, 0, 5]],
  [[3, 3, 3], [6, 2, 4], [10, 1, 6]],
  [[2, 0, 3], [6, 1, 8]],
  [[3, 2, 3], [6, 3, 3], [9, 2, 6]],
  [[6, 1, 4], [12, 0, 4]],
  [[3, 1, 3], [6, 2, 8]],
  [[4, 3, 10]],
];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export interface Band {
  /** Schedule one sixteenth note at audio time `at`. */
  step(index: number, at: number, a: Arrangement, mood: Mood): void;
  output: AudioNode;
  tone: BiquadFilterNode;
  gain: GainNode;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 22222;
  for (let i = 0; i < d.length; i++) {
    s = (s * 16807) % 2147483647;
    d[i] = (s / 2147483647) * 2 - 1;
  }
  return b;
}

/** Build the instruments. Works on a live or an offline context, so it can be checked without speakers. */
export function createBand(ctx: BaseAudioContext): Band {
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -20;
  glue.ratio.value = 3;
  tone.connect(glue).connect(gain);

  // A dub delay: dotted eighths, darkening as they repeat.
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = (60 / 82) * 0.75;
  const back = ctx.createGain();
  back.gain.value = 0.42;
  const dark = ctx.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 1700;
  delay.connect(dark).connect(back).connect(delay);
  dark.connect(tone);

  const noise = noiseBuffer(ctx, 1);

  const voice = (at: number, dur: number, level: number, attack: number, release: number, to: AudioNode) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + attack);
    g.gain.setValueAtTime(level, Math.max(at + attack, at + dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + release);
    g.connect(to);
    return g;
  };
  const osc = (type: OscillatorType, freq: number, at: number, until: number, to: AudioNode, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    o.connect(to);
    o.start(at);
    o.stop(until);
    return o;
  };

  const pad = (notes: number[], at: number, dur: number, level: number) => {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.6;
    f.frequency.setValueAtTime(480, at);
    f.frequency.linearRampToValueAtTime(980, at + dur * 0.5);
    f.frequency.linearRampToValueAtTime(520, at + dur);
    const g = voice(at, dur, 0.055 * level, dur * 0.3, dur * 0.25, tone);
    f.connect(g);
    for (const n of notes) {
      osc('sawtooth', hz(n), at, at + dur * 1.3, f, -7);
      osc('sawtooth', hz(n), at, at + dur * 1.3, f, 7);
    }
  };

  /** A struck, bell-edged electric piano. */
  const key = (n: number, at: number, dur: number, level: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.11 * level, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.5);
    g.connect(tone);
    const send = ctx.createGain();
    send.gain.value = 0.34;
    g.connect(send).connect(delay);
    const body = osc('sine', hz(n), at, at + dur + 0.6, g);
    const mod = ctx.createGain();
    mod.gain.setValueAtTime(hz(n) * 1.4, at);
    mod.gain.exponentialRampToValueAtTime(1, at + 0.3);
    mod.connect(body.frequency);
    osc('sine', hz(n) * 2.001, at, at + dur + 0.6, mod);
  };

  const bass = (n: number, at: number, dur: number, level: number, bright: number) => {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(220 + bright * 500, at);
    f.frequency.exponentialRampToValueAtTime(140, at + dur);
    const g = voice(at, dur, 0.26 * level, 0.008, 0.05, tone);
    f.connect(g);
    osc('triangle', hz(n), at, at + dur + 0.1, f);
    osc('sine', hz(n - 12 < 26 ? n : n - 12), at, at + dur + 0.1, f);
    if (bright > 0.4) osc('sawtooth', hz(n), at, at + dur + 0.1, f);
  };

  const kick = (at: number, level: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
    g.connect(tone);
    const o = osc('sine', 120, at, at + 0.3, g);
    o.frequency.setValueAtTime(130, at);
    o.frequency.exponentialRampToValueAtTime(42, at + 0.11);
  };
  const hiss = (at: number, dur: number, level: number, type: BiquadFilterType, freq: number, echo = 0) => {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = type === 'bandpass' ? 1.1 : 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    n.connect(f).connect(g).connect(tone);
    if (echo) {
      const send = ctx.createGain();
      send.gain.value = echo;
      g.connect(send).connect(delay);
    }
    n.start(at, (at * 7.3) % 0.7, dur + 0.02);
  };

  const step: Band['step'] = (index, at, a, mood) => {
    const s = index % 16;
    const bar = Math.floor(index / 16) % 8;
    const chord = (mood === 'dawn' ? DAWN : CHORDS)[bar];
    const six = 60 / a.bpm / 4;
    if (s === 0) delay.delayTime.setTargetAtTime(Math.min(1.4, six * 3), at, 0.05);
    if (s === 0 && a.pad) pad(chord.notes, at, six * 16, a.pad);

    if (a.keys) {
      for (const [when, which, len] of TUNE[bar]) {
        if (when !== s) continue;
        // Every other time round, the last phrase is left for the rain.
        if (Math.floor(index / 128) % 2 === 1 && bar > 5) continue;
        key(chord.notes[which] + 12, at, six * len, a.keys);
        if (which === 0) key(chord.notes[2], at, six * len, a.keys * 0.5);
      }
      if (s === 8 && bar % 2 === 0) for (const n of chord.notes.slice(1)) key(n, at, six * 2, a.keys * 0.28);
    }

    const busy = mood === 'chase' || mood === 'tide' || mood === 'contest';
    if (a.bass) {
      if (busy) {
        const line = [0, null, 0, 12, null, 0, 10, null, 0, null, 0, 7, null, 12, 10, 7];
        const o = line[s];
        if (o !== null) bass(chord.root + o, at, six * 0.9, a.bass * 0.8, 0.8);
      } else {
        if (s === 0) bass(chord.root, at, six * 5, a.bass, 0.2);
        if (s === 6) bass(chord.root + 12, at, six * 1.6, a.bass * 0.55, 0.3);
        if (s === 10) bass(chord.root + 7, at, six * 3, a.bass * 0.8, 0.2);
        if (s === 14 && bar % 2) bass(chord.root + 10, at, six * 1.5, a.bass * 0.6, 0.3);
      }
    }

    if (a.arp && (s % 2 === 0 || busy)) {
      const n = chord.notes[(s * 3 + bar) % 4] + (s % 8 < 4 ? 12 : 24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.03 * a.arp, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + six * 1.6);
      g.connect(tone);
      const send = ctx.createGain();
      send.gain.value = 0.25;
      g.connect(send).connect(delay);
      osc('square', hz(n), at, at + six * 1.8, g);
    }

    if (a.drums) {
      const swing = !busy && s % 2 ? six * 0.16 : 0;
      if (busy) {
        if (s % 4 === 0) kick(at, a.drums * 0.85);
        if (s === 4 || s === 12) hiss(at, 0.16, 0.2 * a.drums, 'bandpass', 1900, 0.12);
        hiss(at, s % 4 === 2 ? 0.08 : 0.03, (s % 4 === 2 ? 0.075 : 0.04) * a.drums, 'highpass', 7600);
        if (bar === 7 && s > 11) hiss(at, 0.1, 0.12 * a.drums, 'bandpass', 1100 + s * 120);
      } else {
        // One drop: the weight lands on three.
        if (s === 0 && bar % 4 === 0) kick(at, a.drums * 0.6);
        if (s === 8) kick(at, a.drums);
        if (s === 8) hiss(at, 0.1, 0.1 * a.drums, 'bandpass', 2300, 0.5);
        if (s === 14 && bar % 4 === 3) hiss(at, 0.07, 0.08 * a.drums, 'bandpass', 1500, 0.6);
        if (s % 2 === 0 || (s === 7 && bar % 2)) hiss(at + swing, s % 4 === 2 ? 0.07 : 0.03, (s % 4 === 2 ? 0.05 : 0.026) * a.drums, 'highpass', 8200);
      }
    }
  };

  return { step, output: gain, tone, gain };
}

export interface Music {
  /** Call after a user gesture, with the shared context and where to send sound. */
  start(ctx: AudioContext, out: AudioNode): void;
  setOn(on: boolean): void;
  setMood(mood: Mood): void;
  /** 0 dry, 1 steady, 2 a downpour. */
  setRain(level: number): void;
  /** Engine note for the vehicle being driven; null on foot. */
  setEngine(speed: number | null, boost?: boolean): void;
  duck(down: boolean): void;
}

export function createMusic(): Music {
  let ctx: AudioContext | null = null;
  let band: Band | null = null;
  let rain: GainNode | null = null;
  let engine: { a: OscillatorNode; b: OscillatorNode; g: GainNode; f: BiquadFilterNode } | null = null;
  let on = true;
  let mood: Mood = 'title';
  let playing: Mood = 'title';
  let index = 0;
  let nextAt = 0;
  let ducked = false;

  const level = () => (on ? MOODS[mood].level * 0.62 * (ducked ? 0.45 : 1) : 0);
  const apply = () => {
    if (!ctx || !band) return;
    band.gain.gain.setTargetAtTime(level(), ctx.currentTime, 0.5);
    band.tone.frequency.setTargetAtTime(MOODS[mood].tone, ctx.currentTime, 0.7);
  };

  const tick = () => {
    if (!ctx || !band || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (nextAt < now) nextAt = now + 0.06;
    while (nextAt < now + 0.4) {
      // Change arrangement on the beat; jump straight to a faster one, finish the bar for a slower one.
      if (playing !== mood && index % (MOODS[mood].bpm > MOODS[playing].bpm ? 4 : 16) === 0) playing = mood;
      const a = MOODS[playing];
      if (on) band.step(index, nextAt, a, playing);
      nextAt += 60 / a.bpm / 4;
      index++;
    }
  };

  return {
    start(c, out) {
      if (ctx) return;
      ctx = c;
      band = createBand(c);
      band.output.connect(out);
      nextAt = c.currentTime + 0.1;

      const n = c.createBufferSource();
      n.buffer = noiseBuffer(c, 3);
      n.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2400;
      f.Q.value = 0.35;
      rain = c.createGain();
      rain.gain.value = 0;
      n.connect(f).connect(rain).connect(out);
      n.start();

      const g = c.createGain();
      g.gain.value = 0;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 220;
      const a = c.createOscillator();
      a.type = 'sawtooth';
      const b = c.createOscillator();
      b.type = 'square';
      a.frequency.value = 42;
      b.frequency.value = 21;
      a.connect(lp);
      b.connect(lp);
      lp.connect(g).connect(out);
      a.start();
      b.start();
      engine = { a, b, g, f: lp };
      window.setInterval(tick, 90);
      apply();
    },
    setOn(v) {
      on = v;
      apply();
    },
    setMood(m) {
      if (m === mood) return;
      mood = m;
      apply();
    },
    setRain(v) {
      if (ctx && rain) rain.gain.setTargetAtTime(0.02 * v, ctx.currentTime, 0.8);
    },
    setEngine(speed, boost = false) {
      if (!ctx || !engine) return;
      const t = ctx.currentTime;
      const v = Math.abs(speed ?? 0);
      // Three gears, so the note climbs, drops and climbs again.
      const gear = v < 42 ? v / 42 : v < 84 ? (v - 42) / 42 : (v - 84) / 60;
      const f = 38 + gear * 30 + (v > 42 ? 8 : 0) + (v > 84 ? 6 : 0) + (boost ? 18 : 0);
      engine.a.frequency.setTargetAtTime(f, t, 0.08);
      engine.b.frequency.setTargetAtTime(f / 2, t, 0.08);
      engine.f.frequency.setTargetAtTime(170 + v * 2.2 + (boost ? 260 : 0), t, 0.1);
      engine.g.gain.setTargetAtTime(speed === null ? 0 : 0.045 + v * 0.0002, t, speed === null ? 0.12 : 0.06);
    },
    duck(v) {
      if (v === ducked) return;
      ducked = v;
      apply();
    },
  };
}

/** For the offline check: render one mood to samples. */
export function renderMood(ctx: OfflineAudioContext, mood: Mood, bars: number): void {
  const band = createBand(ctx);
  const a = MOODS[mood];
  band.gain.gain.value = a.level * 0.62;
  band.tone.frequency.value = a.tone;
  band.output.connect(ctx.destination);
  const six = 60 / a.bpm / 4;
  for (let i = 0; i < bars * 16; i++) band.step(i, 0.05 + i * six, a, mood);
}

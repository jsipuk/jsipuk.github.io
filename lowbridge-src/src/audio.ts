// Small synthesised sounds. The context starts only after a user gesture.

export interface Sfx {
  unlock(): void;
  /** The running context and its output, once a gesture has started it. */
  bus(): { ctx: AudioContext; master: AudioNode } | null;
  setMuted(muted: boolean): void;
  /** Call every frame. Rings a UK-style double burst every three seconds while active. */
  updateRing(active: boolean, distancePx: number): void;
  bump(strength: number): void;
  door(): void;
  chime(): void;
  /** Two-tone wail while the patrol is chasing; quieter with distance. */
  updateSiren(active: boolean, distancePx: number): void;
  horn(): void;
  /** The van's own short horn. */
  honk(): void;
  /** Wings: busier for a bigger flock. */
  flutter(count: number): void;
  shopBell(): void;
  /** One of the Reedling's three rings: 0 low, 1 middle, 2 high. */
  ring(pad: number): void;
  count(last: boolean): void;
  drop(): void;
  glass(left: number): void;
  lamp(): void;
  boost(): void;
  /** A contest blow: landed, or stopped. */
  blow(landed: boolean): void;
  fanfare(): void;
  /** A faint ring from somewhere hidden: nearer is quicker and louder. */
  updateSignal(level: number): void;
  radio(): void;
  rumble(): void;
  /** Three short rings, as the Reedlings answer the lamp. */
  ringOnce(): void;
  suspend(): void;
}

export function createSfx(): Sfx {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = false;
  let nextRing = 0;
  let nextSiren = 0;
  let nextSignal = 0;

  const ready = () => (ctx && master && !muted && ctx.state === 'running' ? { ctx, master } : null);

  function tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = 'sine') {
    const a = ready();
    if (!a) return;
    const osc = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.01);
    g.gain.setValueAtTime(gain, start + dur - 0.03);
    g.gain.linearRampToValueAtTime(0, start + dur);
    osc.connect(g).connect(a.master);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  return {
    unlock() {
      try {
        if (!ctx) {
          const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!Ctor) return;
          ctx = new Ctor();
          master = ctx.createGain();
          master.gain.value = 0.9;
          master.connect(ctx.destination);
        }
        if (ctx.state !== 'running') void ctx.resume();
      } catch {
        ctx = null;
      }
    },
    bus: () => (ctx && master ? { ctx, master } : null),
    setMuted(m) {
      muted = m;
    },
    updateRing(active, distancePx) {
      const a = ready();
      if (!a || !active) {
        nextRing = 0;
        return;
      }
      const now = a.ctx.currentTime;
      if (now < nextRing) return;
      nextRing = now + 3;
      const level = Math.max(0.12, Math.min(1, 1 - distancePx / 420)) * 0.16;
      for (const offset of [0, 0.6]) {
        tone(400, now + offset, 0.4, level);
        tone(450, now + offset, 0.4, level);
      }
    },
    bump(strength) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      const level = Math.min(0.5, 0.15 + strength / 400);
      tone(70, now, 0.12, level, 'triangle');
      tone(140, now, 0.05, level * 0.5, 'square');
    },
    door() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(220, now, 0.05, 0.12, 'square');
      tone(160, now + 0.06, 0.06, 0.1, 'square');
    },
    chime() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(660, now, 0.15, 0.1);
      tone(880, now + 0.12, 0.22, 0.1);
    },
    updateSiren(active, distancePx) {
      const a = ready();
      if (!a || !active) {
        nextSiren = 0;
        return;
      }
      const now = a.ctx.currentTime;
      if (now < nextSiren) return;
      nextSiren = now + 1.2;
      const level = Math.max(0.03, Math.min(1, 1 - distancePx / 500)) * 0.07;
      tone(640, now, 0.6, level, 'triangle');
      tone(820, now + 0.6, 0.6, level, 'triangle');
    },
    horn() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(165, now, 1.3, 0.16, 'sawtooth');
      tone(220, now, 1.3, 0.08, 'sawtooth');
    },
    honk() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(392, now, 0.22, 0.09, 'square');
      tone(494, now, 0.22, 0.06, 'square');
    },
    flutter(count) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      const n = Math.min(10, 3 + count);
      for (let i = 0; i < n; i++) tone(1800 + ((i * 337) % 900), now + i * 0.035, 0.03, 0.025, 'square');
    },
    shopBell() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(1568, now, 0.5, 0.05);
      tone(2093, now + 0.12, 0.6, 0.04);
    },
    ring(pad) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      const f = [392, 523.25, 698.46][pad] ?? 392;
      tone(f, now, 0.42, 0.13);
      tone(f * 2.01, now, 0.3, 0.05);
      tone(f * 3.02, now, 0.14, 0.02);
    },
    count(last) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(last ? 880 : 440, now, last ? 0.45 : 0.14, 0.1, 'triangle');
    },
    drop() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(150, now + 0.3, 0.09, 0.2, 'triangle');
      tone(784, now + 0.34, 0.1, 0.07, 'triangle');
      tone(1175, now + 0.42, 0.18, 0.07, 'triangle');
    },
    glass(left) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      const n = left > 0 ? 5 : 16;
      for (let i = 0; i < n; i++) tone(2100 + ((i * 577) % 2600), now + i * 0.028, 0.07, 0.04);
    },
    lamp() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, now + i * 0.07, 0.5, 0.06, 'triangle'));
    },
    boost() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      for (let i = 0; i < 9; i++) tone(120 + i * 38, now + i * 0.028, 0.07, 0.06, 'sawtooth');
    },
    blow(landed) {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime + 0.13;
      if (landed) {
        tone(170, now, 0.1, 0.24, 'square');
        tone(90, now + 0.02, 0.16, 0.22, 'triangle');
      } else {
        tone(620, now, 0.05, 0.1, 'square');
        tone(410, now + 0.04, 0.07, 0.08, 'square');
      }
    },
    fanfare() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      const line: [number, number, number][] = [[392, 0, 0.16], [523.25, 0.16, 0.16], [659.25, 0.32, 0.16], [783.99, 0.48, 0.5], [659.25, 0.98, 0.14], [783.99, 1.12, 0.9]];
      for (const [f, at, len] of line) {
        tone(f, now + at, len, 0.09, 'triangle');
        tone(f / 2, now + at, len, 0.05, 'square');
      }
    },
    updateSignal(level) {
      const a = ready();
      if (!a || level <= 0.02) return;
      const now = a.ctx.currentTime;
      if (now < nextSignal) return;
      nextSignal = now + 1.5 - level * 1.18;
      const v = 0.012 + level * 0.075;
      tone(698.46, now, 0.2, v);
      tone(1396.9, now, 0.12, v * 0.4);
    },
    radio() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      tone(1200, now, 0.06, 0.05, 'square');
      tone(900, now + 0.08, 0.06, 0.05, 'square');
    },
    rumble() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      for (let i = 0; i < 6; i++) tone(90 + i * 6, now + i * 0.15, 0.14, 0.12, 'square');
    },
    ringOnce() {
      const a = ready();
      if (!a) return;
      const now = a.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        tone(880 - i * 60, now + i * 0.45, 0.25, 0.08);
        tone(1320 - i * 90, now + i * 0.45, 0.25, 0.04);
      }
    },
    suspend() {
      nextRing = 0;
      nextSiren = 0;
      if (ctx && ctx.state === 'running') void ctx.suspend();
    },
  };
}

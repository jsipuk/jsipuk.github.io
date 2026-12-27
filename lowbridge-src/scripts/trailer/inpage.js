// Runs in the page before the game. Puts the game on a clock we own, so every
// frame of a clip is exactly 1/60 s after the last however slow the machine is,
// and renders its sound offline on that same clock.
(() => {
  const real = { raf: window.requestAnimationFrame.bind(window), now: performance.now.bind(performance) };
  const DateReal = Date;
  const day = new DateReal(window.__day ?? '2026-12-26T21:00:00').getTime();
  let now = 0;
  let live = true;
  let id = 1;
  const timers = new Map();
  let frames = new Map();
  window.requestAnimationFrame = (fn) => (frames.set(++id, fn), id);
  window.cancelAnimationFrame = (n) => void frames.delete(n);
  const timer = (every) => (fn, ms = 0, ...args) => (timers.set(++id, { fn, at: now + Math.max(1, ms), every: every ? Math.max(1, ms) : 0, args }), id);
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = window.clearInterval = (n) => void timers.delete(n);
  performance.now = () => now;
  window.Date = class extends DateReal {
    constructor(...a) {
      super(...(a.length ? a : [day + now]));
    }
    static now() {
      return day + now;
    }
  };
  const pump = (to) => {
    while (true) {
      let due = null;
      for (const [k, t] of timers) if (t.at <= to && (!due || t.at < due[1].at)) due = [k, t];
      if (!due) break;
      const [k, t] = due;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every;
      else timers.delete(k);
      if (typeof t.fn === 'function') t.fn(...t.args);
    }
    now = to;
    const run = frames;
    frames = new Map();
    for (const fn of run.values()) fn(now);
  };
  const loop = () => {
    if (!live) return;
    pump(real.now());
    real.raf(loop);
  };
  real.raf(loop);
  const seen = new WeakSet();
  const css = (dt) => {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        seen.add(a);
        a.pause();
        a.currentTime ??= 0;
        continue;
      }
      const end = a.effect.getComputedTiming().endTime;
      const next = a.currentTime + dt;
      if (next >= end) a.finish();
      else a.currentTime = next;
    }
  };

  // Nothing needs drawing while a clip is getting into position.
  let blind = false;
  for (const P of [window.WebGLRenderingContext, window.WebGL2RenderingContext])
    for (const k of ['drawElements', 'drawArrays']) {
      const was = P?.prototype[k];
      if (was) P.prototype[k] = function (...a) { if (!blind) was.apply(this, a); };
    }

  // Sound: one long offline render whose clock is ours.
  const Offline = window.OfflineAudioContext;
  let audio = null;
  window.AudioContext = function () {
    const ctx = new Offline(2, 48000 * 150, 48000);
    const t0 = now;
    Object.defineProperty(ctx, 'currentTime', { get: () => (now - t0) / 1000 });
    Object.defineProperty(ctx, 'state', { get: () => 'running' });
    ctx.resume = ctx.suspend = async () => undefined;
    // The phone's bell is the only 400 Hz tone: note when each ring starts.
    const make = ctx.createOscillator.bind(ctx);
    ctx.createOscillator = () => {
      const o = make();
      const start = o.start.bind(o);
      o.start = (t) => {
        if (o.frequency.value === 400) window.reel.rings++;
        start(t);
      };
      return o;
    };
    audio = { ctx, t0 };
    return ctx;
  };
  // Pretend fingers have no real pointer to capture.
  Element.prototype.setPointerCapture = () => undefined;

  let driver = null;
  const touch = (el, type, x, y, pointerId = 7) =>
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId, clientX: x, clientY: y, isPrimary: true }));
  let thumb = null;
  const push = (dx, dy) => {
    const zone = document.getElementById('pad-zone');
    if (!dx && !dy) {
      if (thumb) touch(zone, 'pointerup', thumb.x, thumb.y);
      thumb = null;
      return;
    }
    if (!thumb) {
      const r = document.getElementById('pad-base').getBoundingClientRect();
      thumb = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      touch(zone, 'pointerdown', thumb.x, thumb.y);
    }
    touch(zone, 'pointermove', thumb.x + dx * 54, thumb.y + dy * 54);
  };
  const down = new Set();
  const hold = (id, on) => {
    if (on === down.has(id)) return;
    down[on ? 'add' : 'delete'](id);
    const el = document.getElementById(id);
    const r = el.getBoundingClientRect();
    touch(el, on ? 'pointerdown' : 'pointerup', r.left + r.width / 2, r.top + r.height / 2, 9);
  };
  const keys = new Set();
  const key = (code, down = true) => {
    if (down === keys.has(code)) return;
    keys[down ? 'add' : 'delete'](code);
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }));
  };
  const tap = (code) => (key(code), key(code, false));

  window.reel = {
    rings: 0,
    push, key, tap, keys,
    /** Points to steer through; `boost` is a test on the snapshot. */
    path(points, { reach = 20, boost = () => false, pace = () => true, then = null } = {}) {
      let i = 0;
      let aim = null;
      return (s) => {
        const me = s.vehicle ?? s.player;
        while (i < points.length && Math.hypot(points[i][0] - me.x, points[i][1] - me.y) < reach) i++;
        if (i >= points.length) {
          push(0, 0);
          hold('boost-btn', false);
          then?.(s);
          return;
        }
        const want = Math.atan2(points[i][1] - me.y, points[i][0] - me.x);
        // A thumb slides round the pad; it doesn't jump.
        aim = aim === null ? want : aim + Math.atan2(Math.sin(want - aim), Math.cos(want - aim)) * 0.3;
        if (pace(s)) push(Math.cos(aim), Math.sin(aim));
        else push(0, 0);
        hold('boost-btn', !!boost(s, i));
      };
    },
    /** Follow the game's own job arrow, as a player does. */
    arrow({ fast = 1e9, boost = () => false } = {}) {
      let aim = null;
      return (s) => {
        const v = s.vehicle;
        if (!v || !s.arrow || s.mode !== 'world') return push(0, 0);
        const want = Math.atan2(s.arrow.y - v.y, s.arrow.x - v.x);
        const off = Math.atan2(Math.sin(want - v.heading), Math.cos(want - v.heading));
        const near = Math.hypot(s.arrow.x - v.x, s.arrow.y - v.y);
        aim = aim === null ? want : aim + Math.atan2(Math.sin(want - aim), Math.cos(want - aim)) * 0.3;
        if (v.speed > (near < 70 || Math.abs(off) > 0.5 ? 56 : fast)) push(0, 0);
        else push(Math.cos(aim), Math.sin(aim));
        hold('boost-btn', !!boost(s, near, off));
      };
    },
    drive(fn) {
      driver = fn;
      if (!fn) {
        push(0, 0);
        hold('boost-btn', false);
      }
    },
    freeze() {
      live = false;
      css(0);
    },
    step(ms, n = 1) {
      for (let i = 0; i < n; i++) {
        driver?.(window.lowbridge.snapshot());
        pump(now + ms);
        css(ms);
      }
    },
    /** Step until `test(snapshot)`, or give up. */
    until(test, max = 60, ms = 1000 / 60) {
      const end = now + max * 1000;
      let met = false;
      blind = true;
      while (now < end && !(met = !!test(window.lowbridge.snapshot()))) this.step(ms);
      blind = false;
      return met;
    },
    now: () => now,
    async sound(from, to) {
      if (!audio) return null;
      const buf = await Offline.prototype.startRendering.call(audio.ctx);
      const a = Math.max(0, Math.round(((from - audio.t0) / 1000) * 48000));
      const b = Math.min(buf.length, Math.round(((to - audio.t0) / 1000) * 48000));
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const out = new Int16Array((b - a) * 2);
      for (let i = a; i < b; i++) {
        out[(i - a) * 2] = Math.max(-1, Math.min(1, l[i])) * 32767;
        out[(i - a) * 2 + 1] = Math.max(-1, Math.min(1, r[i])) * 32767;
      }
      const u = new Uint8Array(out.buffer);
      let str = '';
      for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(str);
    },
  };
})();

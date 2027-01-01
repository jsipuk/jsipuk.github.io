/* stage.js: runs the sky. One canvas, one loop, and it does as little as it can get away with:
   30 frames a second on the home view, fewer when you're not touching anything, none at all when you can't see it.
   It watches its own speed and turns the detail down on a slow phone until it's smooth. */
(GP => {
  const { clamp, mix, smooth } = GP.core, fly = GP.fly, now = () => performance.now() / 1000;
  const g = { mode: 'off', ok: false, c: {}, calm: false, ahead: 0, scale: 1, ms: 0 };
  let canvas, scene, lanes = new Map(), lane = 0, raf = 0, last = 0, active = 0, shown = new Map(), slow = 0, quick = 0, settled = 0, drawn = 0, cap = 1;
  const asp = () => canvas.clientWidth / Math.max(1, canvas.clientHeight), dpr = () => window.devicePixelRatio || 1;

  function init(el) {
    canvas = el; scene = GP.scene(canvas); g.ok = scene.ok; document.documentElement.classList.toggle('flat', !g.ok); size();
    for (const e of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'wheel']) addEventListener(e, () => { active = now(); }, { passive: true, capture: true });
    addEventListener('resize', () => { size(); g.c.size?.(); kick(); }); document.addEventListener('visibilitychange', () => document.hidden ? stop() : kick()); active = now();
  }
  /* Start at a sensible number of pixels for the screen; the loop adjusts from there. */
  function size() { const px = innerWidth * innerHeight; cap = Math.min(dpr(), Math.sqrt((g.mode === 'land' ? 2.2e6 : 1.5e6) / px)); g.scale = clamp(Math.min(g.best ?? 1.25, cap), g.mode === 'land' ? .42 : .3, cap); scene.size(g.scale); }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; }, kick = () => { if (!raf && g.mode !== 'off' && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
  const gap = t => g.c.wait ? .5 : g.mode === 'home' ? t - active > 300 ? 1 : t - active > 45 ? .12 : 1 / 30 : g.mode === 'focus' ? 1 / 24 : 0;

  function loop() {
    raf = requestAnimationFrame(loop); const t = now(), G = gap(t); if (last && t - last < G - .006) return; const dt = last ? Math.min(.25, t - last) : 1 / 60; if (last) pace(dt, Math.max(G, 1 / 60)); last = t; paint(t, dt);
  }
  /* Three slow seconds: drop the detail. Ten easy ones: put a little back. */
  function pace(dt, want) {
    g.ms = mix(g.ms || dt * 1000, dt * 1000, .1); if (want > .1 || !g.ok) return; if (dt > want * 1.45 + .006) { slow += dt; quick = 0; } else { slow = Math.max(0, slow - dt * 1.5); quick += dt; }
    const low = g.mode === 'land' ? .42 : .3; if (slow > (g.mode === 'land' ? .7 : 2) && g.scale > low) { g.scale = Math.max(low, g.scale * .78); settled = now(); slow = 0; } else if (quick > 10 && g.scale < cap && now() - settled > 40) { g.scale = Math.min(cap, g.scale * 1.15); quick = 0; } else return;
    g.best = g.scale; scene.size(g.scale);
  }
  function paint(t, dt = 0) { const v = g.c.frame?.(t, dt); if (v && g.ok) { if (g.scale < .6) v.steps = Math.round((v.steps || 20) * .65); scene.draw(v); } drawn++; }

  /* A mode is an object with frame(t, dt) returning a view for scene.js. */
  function set(name, c = {}) { g.mode = name; g.c = c; slow = quick = 0; canvas.style.visibility = name === 'off' ? 'hidden' : ''; if (name === 'off') return stop(); size(); c.size?.(); active = now(); kick(); paint(now()); }

  /* Home: the planes ease to wherever the data says they are, so finishing something visibly moves one. */
  function home(get) {
    let t0 = 0; return { frame(t, dt) {
      const o = get(), items = o.items.map(f => { const want = f.dist - g.ahead, was = shown.get(f.id), d = was == null || g.calm ? want : was + (want - was) * (1 - Math.exp(-dt * 7)); shown.set(f.id, d); if (!lanes.has(f.id)) lanes.set(f.id, lane++); return { ...f, lane: lanes.get(f.id), dist: Math.max(0, d), gone: smooth(0, .9, -d - .15) }; });
      const h = fly.home(items, { asp: asp(), t: g.calm ? 0 : t % 7200, when: o.when, calm: g.calm, horizon: o.horizon, area: o.area, cover: o.cover }); o.place?.(h.marks, items); g.look = h; return h.view;
    } };
  }
  function focus(get) { return { size() { scene.setTitle?.(get().title); }, frame(t) { const o = get(); return fly.focus(clamp(o.k, 0, .992), { asp: asp(), t: g.calm ? 0 : t % 7200, when: o.when, fin: o.fin, calm: g.calm }); } }; }

  /* The landing. Runs off the music when there is any, so picture and sound can't drift apart. */
  function landing(o) {
    const t0 = now() - (o.from || 0), me = { wait: o.to < 1, t: o.from || 0, done: false, rows: fly.rows(o.words.length), size() { scene.setWords?.(o.words, asp() < 1); scene.setTitle?.(o.title); }, frame(t) {
      const a = GP.audio?.scoreTime?.(); me.t = a != null ? a : Math.max(me.t, t - t0); if (me.skew) me.t = me.skew(me.t); o.tick?.(me.t); if (me.t >= (o.to || fly.END) && !me.done) { me.done = true; o.end?.(); }
      const v = fly.landing(Math.min(me.t, o.to || fly.END), { asp: asp(), rows: me.rows, others: o.others, fin: o.fin, calm: g.calm, sky: o.sky }); v.t = me.t; return v;
    } }; return me;
  }

  /* Your turn to fly: drag anywhere, or use the arrow keys. */
  function handfly(o) {
    const s = fly.handfly({ fin: o.fin, calm: g.calm }), keys = {}, A = GP.audio; let from = null, told = false, kx = 0, ky = 0;
    const down = e => { if (e.target.closest?.('button')) return; from = [e.clientX, e.clientY]; }, move = e => { if (!from) return; const k = Math.min(innerWidth, innerHeight) * .28; s.ix = clamp((e.clientX - from[0]) / k, -1, 1); s.iy = clamp((from[1] - e.clientY) / k, -1, 1); }, up = () => { from = null; s.ix = s.iy = 0; };
    const key = on => e => { const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd' }[e.key]; if (k) { keys[k] = on; e.preventDefault(); } }, kd = key(1), ku = key(0), on = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', kd], ['keyup', ku]];
    on.forEach(([n, f]) => addEventListener(n, f)); A?.engine?.(true, .5, .8);
    return { s, size() { scene.setTitle?.(o.title); }, stop() { on.forEach(([n, f]) => removeEventListener(n, f)); A?.engine?.(false); }, frame(t, dt) {
      if (!from) { kx = mix(kx, (keys.r ? 1 : 0) - (keys.l ? 1 : 0), 1 - Math.exp(-dt * 5)); ky = mix(ky, (keys.u ? 1 : 0) - (keys.d ? 1 : 0), 1 - Math.exp(-dt * 5)); s.ix = kx; s.iy = ky; }
      for (let k = dt; k > 0; k -= 1 / 60) s.step(Math.min(k, 1 / 60)); if (!s.down) A?.engine?.(true, .45 + s.pitch * 2, clamp(s.v / 90)); else if (!told) { told = true; A?.touch?.(clamp(s.down.fpm / 900, .1)); A?.engine?.(true, .15, .5); setTimeout(() => A?.engine?.(false), 2500); } o.tick?.(s); return s.view(asp());
    } };
  }
  GP.stage = Object.defineProperties(Object.assign(g, { init, set, home, focus, landing, handfly, kick, stop, paint, forget: () => { shown.clear(); lanes.clear(); lane = 0; } }), { scene: { get: () => scene }, drawn: { get: () => drawn } });
})(globalThis.GP ??= {});

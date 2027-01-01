/* landing.js: where the camera goes. Every function here turns a moment into a view for scene.js, and nothing else,
   so the film, the tests and the real thing all draw exactly the same picture.
   The landing is 54 seconds, cut to the music: 0 above the clouds, 10 into them, 15 out of them and over your own words,
   30 the flare, 35.0 wheels down, 36.7 looking back up the approach at whoever's next. */
(GP => {
  const { clamp, mix, smooth } = GP.core, { V, palette, skyDir } = GP, rad = Math.PI / 180;
  const TOUCH = 35, END = 54, V0 = 88, Z0 = 1720, HOLD = -300;
  const wob = (t, s) => Math.sin(t * 1.7 + s) * .5 + Math.sin(t * 2.9 + s * 2.3) * .3 + Math.sin(t * 5.3 + s * 4.1) * .2;
  const FIN = { rfp: [.72, .07, .05], pov: [.02, .30, .62], account: [.02, .42, .26], incident: [.9, .35, .02], task: [.35, .35, .38] };

  /* Rows of your finished work, and the second each one lights. The score plays a note on every one. */
  /* Each finished job is lit on the beat (96 a minute, in halves, or quarters for a long list), so the words and the music land together. */
  function rows(n) {
    const beat = n > 13 ? .15625 : .3125, want = n > 1 ? Math.min(118, 1240 / (n - 1)) / V0 / beat : 1, near = Math.max(1, Math.round(want)), gap = (near * beat * V0 * (n - 1) > 1390 ? Math.max(1, Math.floor(want)) : near) * beat, first = 15.9375;
    return { step: gap * V0, z: Z0 - 150 - (first - 15) * V0, at: Array.from({ length: n }, (_, k) => first + k * gap) };
  }

  const west = (alt, moon = [22, 84, .47]) => ({ pal: palette(alt), sunDir: skyDir(Math.max(alt, -4), 263), moonDir: skyDir(moon[0], moon[1]), phase: moon[2] });
  const roll = t => HOLD - 72 * 7.5 * (1 - Math.exp(-(t - TOUCH) / 7.5));

  function landing(t, c) {
    const asp = c.asp, tall = asp < 1, calm = c.calm, R = c.rows, sh = calm ? 0 : 1, hero = { title: 1, fin: c.fin || FIN.pov, yaw: 0, phase: .3 };
    if (t < 15) {
      const k = t / 10, into = smooth(8.6, 14.6, t), y = 1560 - 840 * into, a = mix(-2.35, -.34, smooth(0, 1, k * .92)), r = mix(54, 66, smooth(0, 1, k)) * (tall ? 1.9 : 1), fog = smooth(11.1, 12.6, t) * .97, h = mix(2, 15, smooth(.1, 1, k)), s = west(mix(3.2, 1.2, t / 15));
      const pos = [wob(t * .3, 1) * 1.5, y + wob(t * .4, 2) * 1.2 * sh, 0], cam = V.add(pos, [Math.sin(a) * r, h, Math.cos(a) * r]); if (sh) { const q = smooth(11, 12.5, t) * .7; cam[0] += wob(t * 5, 3) * q; cam[1] += wob(t * 6, 4) * q; }
      return { t, cam: { pos: cam, at: V.add(pos, [0, tall ? 5 : 1, mix(0, tall ? -5 : -16, k)]), fov: tall ? 50 : 40, roll: wob(t * .5, 5) * .012 * sh }, sky: s, cloud: { base: 560, top: 1320, cover: .63, dens: .012, max: 22000, slide: t * 70 }, steps: 44, planes: [{ ...hero, pos, pitch: mix(.015, -.06, into), roll: wob(t * .35, 7) * .03 * sh, fog, fogCol: V.mix(s.pal.hor, s.pal.zen, .3).map(x => x * mix(1, .55, into)) }], tint: [...V.mix([.30, .25, .27], [.05, .06, .11], smooth(12.5, 14.8, t)), smooth(11.6, 13, t) * .96], ground: {}, lamps: { town: 0, runway: 0, approach: 0, taxi: 0 }, calm, bloom: .34, vignette: .32 };
    }
    const s = c.sky || west(mix(-5.4, -7.5, smooth(15, 54, t))), cloud = { base: 250, top: 900, cover: .6, dens: .010, max: 9000 }, others = c.others || [];
    const lit = new Float32Array(20); R.at.forEach((a, i) => { lit[i] = t < a ? .11 * smooth(15, 16.5, t) : (.8 + (calm ? .2 : 1.3) * Math.exp(-(t - a) * 2.6)) * smooth(0, .12, t - a); });
    const ground = { rows: lit, count: R.at.length, width: tall ? 76 : 104, z: R.z + R.step * .5, step: R.step, two: tall, wet: .9 }, dots = [];
    R.at.forEach((a, i) => { const z = R.z - i * R.step, e = Math.min(1.6, lit[i]); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) dots.push({ p: [s * (ground.width / 2 + 3 + k * 2.4), 1, z], c: [1.6 * e, 1.4 * e, 1.05 * e], s: 3.4 }); });
    if (t < 30) {
      const u = t - 15, z = Z0 - V0 * u, y = 4.2 + (z + 300) * .0524 + 4, pos = [wob(t * .5, 1) * 1.6 * sh, y, z], e = smooth(0, 2.2, u), low = smooth(6, 15, u), back = mix(88, 64, e) * (tall ? 1.12 : 1);
      return { t, cam: { pos: [pos[0] * .4 + wob(t, 3) * .25 * sh, y + mix(13, 19, e) - low * 3, z + back], at: [0, y - mix(36, 30, low), z - 110], fov: tall ? 66 : 50, roll: wob(t * .6, 5) * .010 * sh }, sky: s, cloud, steps: 26, ground, dots, planes: [{ ...hero, pos, pitch: .045 + wob(t, 2) * .006 * sh, roll: wob(t * .8, 9) * .035 * sh, gear: smooth(1.5, 5, u), fog: 1 - smooth(0, .8, u) }], lamps: { strobe: 0, approach: 0, runway: .9, town: 1 }, tint: [.05, .06, .11, 1 - smooth(0, 1.1, u)], lampSize: 1.35, calm, bloom: .4, exposure: 1.12 };
    }
    if (t < 36.7) {                                                              // low on the wet runway, and it comes straight at you
      const d = TOUCH - t, z = d > 0 ? HOLD + 72 * d : roll(t), f = clamp(d / 5), y = 4.2 + (d > 0 ? 15 * f * f + 2.2 * f : 0), pos = [0, y, z], hit = Math.max(0, t - TOUCH), on = hit > 0 ? 1 : 0, jolt = sh * on * Math.exp(-hit * 5) * Math.sin(hit * 40);
      for (let i = 0; i < 150 && on; i++) { const te = i < 80 ? (i % 2) * .09 : (i - 80) * .03, age = hit - te; if (age < 0 || age > 2.4) continue; const r = a => Math.abs(Math.sin(i * 91.7 + a * 47.3) * 9301) % 1, side = i % 2 ? 3.7 : -3.7, k = i < 80 ? 1 : .6, g = 1 - age / 2.4, out = Math.min(1, age * 2.2); dots.push({ p: [side + (r(1) - .5) * 17 * out, .8 + r(2) * 7 * out, roll(TOUCH + te) + 4 + (r(3) - .3) * 26 * out], c: [.050, .054, .075].map(x => x * k * g), s: 3 + age * 7 + r(4) * 5, a: .13 * k * g }); }
      const nose = d > 0 ? mix(.085, .03, clamp(d / 5)) : .085 * Math.exp(-hit * 1.1), cam = [tall ? -19 : -20.5, 2.1 + jolt * .12, HOLD - (tall ? 92 : 78)], near = smooth(31, 35.4, t), aim = V.norm([-cam[0], mix(y, 4, .5) + 2 - cam[1], Math.max(6, z - cam[2])]), look = V.add(cam, V.norm(V.add(V.mix([.10, 0, 1], aim, tall ? .92 : .80), [0, mix(tall ? .03 : .05, .02, near) + jolt * .01, 0])), 60);
      return { t, cam: { pos: cam, at: look, fov: tall ? mix(30, 50, near) : mix(20, 36, near) }, sky: s, cloud: { base: 1500, top: 2300, cover: .47, dens: .006, max: 16000 }, steps: 24, ground: { ...ground, shade: .85, wet: 1, pool: [0, z - 52, 11, .2] }, dots, planes: [{ ...hero, pos, pitch: nose, roll: d > 0 ? wob(t, 4) * .025 * sh * f : 0, gear: 1, flare: 7 }], lamps: { strobe: 0, runway: d > 0 ? mix(1, .3, smooth(30, 33.5, t)) : 1, approach: 0, town: .8 }, wave: d > 0 ? null : hit * 300, waveZ: HOLD, lampSize: 1.25, calm, bloom: .42 + .25 * Math.exp(-hit * 2) * on * sh, exposure: 1.15 + .45 * sh * on * Math.exp(-hit * 4) };
    }
    const u = t - 36.7, z = roll(t), e = smooth(0, 15, u), cz = -928, cam = { pos: [mix(-3, 9, e) * (tall ? .6 : 1), mix(2.4, 15, e), cz], at: [0, mix(9, tall ? 52 : 40, e), cz + 320], fov: tall ? mix(40, 46, e) : mix(24, 33, e) };
    const queue = others.slice(0, 7).map((o, i) => { const d = 900 + i * 620, sx = tall ? .5 + (i % 2 ? .16 : -.13) * (1 - i * .05) : .5 + (i + 1) * .052 * (i % 2 ? 1 : .9), sy = tall ? .40 - i * .047 : .38 - i * .05; return { pos: GP.unproject(sx, sy, d, cam, asp), yaw: 0, pitch: .04, fin: FIN[o.type] || FIN.task, gear: i < 2 ? 1 : 0, flare: 15 + i * 9, phase: i * .37, scale: 1.3 }; });
    return { t, cam, sky: s, cloud: { base: 1500, top: 2300, cover: .47, dens: .006, max: 16000 }, steps: 24, ground: { ...ground, shade: .85, wet: 1, pool: [0, z - 50, 11, .2] }, dots, planes: [{ ...hero, pos: [0, 4.2, z], gear: 1, flare: 5.5, lights: mix(.9, .5, e) }, ...queue], lamps: { strobe: 0, approach: 0, town: 1 }, wave: (t - TOUCH) * 300, waveZ: HOLD, lampSize: 1.25, calm, bloom: .42, exposure: 1.15, dim: 1 };
  }

  /* The view from the tower, right now: a real sky, and every project at its real distance. */
  function home(items, c) {
    const { asp, t } = c, tall = asp < .95, fov = tall ? 58 : 46, yh = c.horizon ?? (tall ? .5 : .76), th = Math.tan(fov * rad / 2), pitch = Math.atan((yh - .5) * 2 * th), pos = tall ? [20, 7, -46] : [40, 7.5, -62], yaw = tall ? -.05 : .10;
    const cam = { pos, at: V.add(pos, [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], 100), fov }, when = c.when, sun = GP.core.sun(when), m = GP.core.moon(when), pal = palette(sun.alt), A = c.area || (tall ? [.16, .11, .84, .44] : [.42, .12, .90, .60]);
    const planes = [], marks = [];
    items.forEach((f, n) => {
      const i = f.lane ?? n, u = Math.pow(clamp(f.dist / 34), .56), lift = f.state === 'high' ? Math.min(.11, .05 + .06 * f.ratio) : 0, near = 1 - u, hold = f.state === 'hold', g = t * .16 + i * 2;
      const lane = (i % 2 ? 1 : -1) * (tall ? .17 : .085) * (1 - near * .35); let x = mix(mix(A[2], A[0], tall ? .32 : .18), mix(A[0], A[2], tall ? .5 : .34), u) + lane, y = mix(A[3], A[1], u) - lift;
      if (hold && !c.calm) { x += Math.cos(g) * .018; y += Math.sin(g) * .010; } const size = mix(tall ? 150 : 128, 900, Math.pow(u, 1.25)), p = GP.unproject(clamp(x, .04, .96), y, size, cam, asp), bob = c.calm ? 0 : wob(t * .35, i * 3);
      if (!(f.gone >= 1)) planes.push({ pos: V.add(p, [0, bob * size * .0022, 0]), yaw: Math.atan2(p[0] - 4, p[2] + 40) + (hold ? Math.cos(g) * .5 : 0), pitch: .05, roll: hold ? .22 : bob * .05, gear: f.dist < 3 ? 1 : 0, fin: FIN[f.type] || FIN.task, flare: mix(6, 30, u), lights: 1 - (f.gone || 0), phase: i * .31, scale: 1 - .5 * (f.gone || 0), fog: mix(0, .28, u) * (1 - pal.night * .6) + (f.gone || 0) * .7 });
      marks.push({ id: f.id, x: clamp(x, .04, .96), y, r: 17 / (size * th * 2), dist: size });
    });
    const line = []; for (let i = 0; i <= 26; i++) { const u = i / 26, x = mix(mix(A[2], A[0], tall ? .32 : .18), mix(A[0], A[2], tall ? .5 : .34), u), y = mix(A[3], A[1], u); line.push({ p: GP.unproject(x, y, 700, cam, asp), c: [1, .82, .30].map(q => q * mix(1.5, .5, pal.night)), s: mix(5, 4.6, pal.night), a: .75 * (1 - pal.night) }); }
    return { view: { t, cam, sky: { pal, sunDir: skyDir(sun.alt, sun.az), moonDir: skyDir(m.alt, m.az), phase: m.phase }, cloud: { base: 1300, top: 2150, cover: c.cover ?? .49, dens: .006, max: 16000 }, steps: c.steps || 20, cloudScale: .42, ground: { wet: .25 + .35 * pal.night }, planes, dots: line, lamps: { strobe: c.calm ? 0 : 1, town: pal.night }, lampSize: tall ? 1.5 : 1.3, calm: c.calm, bloom: .3, exposure: 1.02 + .1 * pal.night, vignette: .2 }, marks, pal, sun, moon: m };
  }

  /* One working session: you cruise above the cloud in the real light, and the runway comes up as your time runs out. */
  function focus(k, c) {
    const { asp, t } = c, tall = asp < 1, sun = GP.core.sun(c.when), m = GP.core.moon(c.when), pal = palette(sun.alt), sky = { pal, sunDir: skyDir(sun.alt, sun.az), moonDir: skyDir(Math.max(m.alt, 14), m.az), phase: m.phase }, sh = c.calm ? 0 : 1, hero = { title: 1, fin: c.fin, phase: .3 };
    if (k < .8) { const a = -.55 + Math.sin(t * .021) * .9 * sh, r = tall ? 104 : 70, y = 1560 - 300 * smooth(.45, .8, k), pos = [0, y + wob(t * .3, 2) * .9 * sh, 0], sink = smooth(.72, .8, k); return { t, cam: { pos: V.add(pos, [Math.sin(a) * r, 13, Math.cos(a) * r]), at: V.add(pos, [0, tall ? -12 : 1, -14]), fov: tall ? 50 : 42 }, sky, cloud: { base: 560, top: 1320, cover: .62, dens: .012, max: 20000, slide: t * 60 }, steps: 26, cloudScale: .36, planes: [{ ...hero, pos, pitch: .01, roll: wob(t * .25, 7) * .03 * sh, fog: sink * .6 }], tint: [...V.mix(pal.hor, pal.zen, .4), sink * .9], ground: {}, lamps: { town: 0, runway: 0, approach: 0, taxi: 0 }, calm: c.calm, bloom: .3 }; }
    const u = smooth(.8, .84, k), z = mix(2600, 260, (k - .8) / .2), y = 8 + (z + 300) * .0524, pos = [wob(t * .4, 1) * 2 * sh, y, z]; return { t, cam: { pos: [pos[0] * .4, y + 17, z + (tall ? 92 : 74)], at: [0, y - (tall ? 24 : 14), z - 130], fov: tall ? 60 : 48 }, sky, cloud: { base: 420, top: 1100, cover: .58, dens: .009, max: 9000 }, steps: 18, cloudScale: .36, planes: [{ ...hero, pos, pitch: .045, roll: wob(t * .6, 9) * .03 * sh, gear: smooth(.86, .9, k) }], ground: { wet: .4 }, lamps: { strobe: sh, town: Math.max(.25, pal.night) }, lampSize: 1.4, tint: [...V.mix(pal.hor, pal.zen, .4), (1 - u) * .9], calm: c.calm, bloom: .35, exposure: 1.06 };
  }

  /* Your turn. Up and down is pitch, left and right is bank. Touch down softly, on the line. */
  function handfly(c) {
    const s = { x: (c.seed ?? Math.random()) > .5 ? 55 : -55, y: 128, z: 2050, yaw: 0, pitch: -.03, roll: 0, vy: -4, v: 74, t: 0, down: null, ix: 0, iy: 0, said: '' };
    s.step = dt => {
      dt = Math.min(dt, .05); s.t += dt; if (s.down) { const k = s.down; k.t += dt; s.v = Math.max(8, s.v - dt * 9); s.z -= s.v * dt; s.pitch *= Math.exp(-dt * 1.5); s.roll *= Math.exp(-dt * 4); s.x += Math.sin(s.yaw) * s.v * dt; s.yaw *= Math.exp(-dt); s.y = 4.2 + Math.abs(Math.sin(k.t * 9)) * Math.min(1.2, k.fpm / 900) * Math.exp(-k.t * 4); return s; }
      s.roll += (s.ix * .52 - s.roll) * Math.min(1, dt * 2.6); s.pitch += (s.iy * .115 - .035 - s.pitch) * Math.min(1, dt * 2.1); s.yaw += (s.roll * .22 - s.yaw * .55) * dt; s.x += Math.sin(s.yaw) * s.v * dt * 1.5;
      s.low = s.y < 16 && s.z < 60 ? (s.low || 0) + dt : 0; const want = s.v * Math.sin(s.pitch) * 1.15 - .6 - clamp(s.low - 1.5, 0, 9) * .45, cushion = s.y < 16 ? 1 - .28 * (1 - s.y / 16) : 1; s.vy += (want * (want < 0 ? cushion : 1) - s.vy) * Math.min(1, dt * 1.7); s.y += s.vy * dt; s.z -= s.v * dt;
      if (s.y <= 4.2) { s.y = 4.2; const fpm = Math.round(Math.max(20, -s.vy * 196.85)), on = Math.abs(s.x) < 21 && s.z < 20 && s.z > -2700; s.down = { t: 0, fpm, off: Math.round(Math.abs(s.x)), on, z: s.z, word: !on ? (s.z > 20 ? 'Short of the runway. Nobody saw.' : 'In the grass. It happens.') : fpm < 120 ? 'Butter.' : fpm < 260 ? 'Lovely.' : fpm < 480 ? 'Firm but fair.' : fpm < 800 ? 'They felt that in row 30.' : 'That’ll be a report.' }; }
      if (s.z < -2750) s.down = { t: 0, fpm: 0, off: Math.round(Math.abs(s.x)), on: false, z: s.z, word: 'Ran out of runway. Go round again.', miss: true }; return s;
    };
    s.view = a => { const tall = a < 1, h = s.y, dots = []; for (let i = 0; i < 24; i++) { const z = s.z - 90 - i * 75; if (z < -260) break; dots.push({ p: [0, 4 + (z + 300) * .0524, z], c: [2.8, 2.1, .4].map(q => q * clamp(i / 2)), s: 7 }); } if (s.down) for (let i = 0; i < 24; i++) { const g = s.down.t, r = k => Math.abs(Math.sin(i * 91.7 + k * 47.3) * 9301) % 1; if (g < 2 && !s.down.miss) dots.push({ p: [s.x + (i % 2 ? 3.7 : -3.7) + (r(1) - .5) * g * 5, .6 + g * r(2) * 2.5, s.down.z + r(3) * 6], c: [.08, .085, .11].map(x => x * (1 - g / 2)), s: 2 + g * 8, a: .2 * (1 - g / 2) }); }
      return { t: s.t, cam: { pos: [s.x * .96 - s.yaw * 20, h + mix(8, 13, clamp(h / 60)), s.z + (tall ? 84 : 62)], at: [s.x + Math.sin(s.yaw) * 60, h - clamp(h / 60) * 10 + 1, s.z - 90], fov: tall ? 58 : 48, roll: s.roll * .18 }, sky: west(-5.6), cloud: { base: 420, top: 1100, cover: .55, dens: .008, max: 9000 }, steps: 16, cloudScale: .36, planes: [{ title: 1, fin: c.fin || FIN.pov, pos: [s.x, s.y, s.z], yaw: -s.yaw, pitch: s.pitch + .07, roll: -s.roll, gear: 1 }], ground: { wet: .85, shade: .8 }, dots, lamps: { strobe: c.calm ? 0 : 1, town: 1 }, lampSize: 1.35, calm: c.calm, bloom: .4, exposure: 1.15 }; };
    return s;
  }
  GP.fly = { TOUCH, END, FIN, rows, landing, home, focus, handfly };
})(globalThis.GP ??= {});

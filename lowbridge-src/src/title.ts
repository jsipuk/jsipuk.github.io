// The title picture: Lowbridge from across the river, in the rain. Drawn live in
// 2D so it moves: windows go on and off, the ferry lamp blinks, the van crosses
// the low bridge. Everything warm above the waterline is repeated, broken, below it.

import { rng } from './art.ts';

interface Light {
  x: number;
  y: number;
  w: number;
  h: number;
  colour: string;
  on: number;
  rate: number;
}

const TAU = Math.PI * 2;

export interface TitleArt {
  start(): void;
  stop(): void;
  setVan(body: string, stripe: string): void;
  /** 'finale': the rain has stopped, the lamps are lit and everyone is up on the bridge. */
  setScene(scene: 'title' | 'finale'): void;
}

export function createTitleArt(canvas: HTMLCanvasElement, still: () => boolean): TitleArt {
  const g = canvas.getContext('2d')!;
  let running = false;
  let raf = 0;
  let back: HTMLCanvasElement | null = null;
  let lights: Light[] = [];
  let W = 0;
  let H = 0;
  let U = 1;
  let water = 0;
  let deck = 0;
  let last = 0;
  let scene: 'title' | 'finale' = 'title';
  let van = { body: '#e6dcc0', stripe: '#2f7f7a' };
  const drops = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), v: 0.7 + Math.random() * 0.8 }));

  function layout(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // One unit is a door's width; the picture is composed in units from the waterline.
    if (scene === 'finale') {
      // Higher and closer, so the crowd stands clear of the card underneath.
      U = Math.max(6, Math.min(H / 46, W / 64));
      deck = H * (W > H ? 0.37 : 0.4);
      water = deck + U * 7.4;
    } else {
      U = Math.max(5, Math.min(H / 58, W / 90));
      water = H * 0.74;
      deck = water - U * 7.4;
    }
    paint(dpr);
  }

  /** Everything that never moves. */
  function paint(dpr: number): void {
    back = document.createElement('canvas');
    back.width = canvas.width;
    back.height = canvas.height;
    const b = back.getContext('2d')!;
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rand = rng(412);
    lights = [];

    const sky = b.createLinearGradient(0, 0, 0, water);
    sky.addColorStop(0, '#07131c');
    sky.addColorStop(0.45, '#0e2a36');
    sky.addColorStop(0.8, '#1d4a50');
    sky.addColorStop(1, '#4a5a4c');
    b.fillStyle = sky;
    b.fillRect(0, 0, W, water);

    // Moon behind thin cloud.
    const mx = W * 0.8;
    const my = H * 0.17;
    const halo = b.createRadialGradient(mx, my, 0, mx, my, U * 17);
    halo.addColorStop(0, 'rgba(214, 232, 226, 0.5)');
    halo.addColorStop(0.18, 'rgba(180, 214, 214, 0.16)');
    halo.addColorStop(1, 'rgba(150, 200, 205, 0)');
    b.fillStyle = halo;
    b.fillRect(0, 0, W, water);
    b.fillStyle = '#e8efe2';
    b.beginPath();
    b.arc(mx, my, U * 2.5, 0, TAU);
    b.fill();
    for (let i = 0; i < 16; i++) {
      const cy = H * (0.04 + rand() * 0.34);
      const ch = U * (0.7 + rand() * 1.5);
      const cx = rand() * W;
      const cw = U * (8 + rand() * 16);
      b.fillStyle = `rgba(12, 32, 42, ${0.1 + rand() * 0.16})`;
      // Clouds pass above and below the moon, not across it.
      if (Math.abs(cy - my) < ch + U * 2.6 && Math.abs(cx - mx) < cw + U * 2.6) continue;
      b.beginPath();
      b.ellipse(cx, cy, cw, ch, 0, 0, TAU);
      b.fill();
    }

    const windows = (x: number, y: number, w: number, h: number, stepX: number, stepY: number, chance: number, size: number) => {
      for (let yy = y; yy < y + h - size; yy += stepY) {
        for (let xx = x; xx < x + w - size; xx += stepX) {
          if (rand() > chance) continue;
          const colour = rand() < 0.82 ? ['#ffcf7a', '#ffb45e', '#ffe0a0'][Math.floor(rand() * 3)] : '#9fd8d8';
          lights.push({ x: xx, y: yy, w: size, h: size * 1.35, colour, on: rand() < 0.75 ? 1 : 0, rate: 0.01 + rand() * 0.05 });
        }
      }
    };
    /** A terrace: pitched roofs, chimneys, windows. */
    const terrace = (x: number, base: number, count: number, w: number, h: number, colour: string, roof: string, chance: number, win: number) => {
      for (let i = 0; i < count; i++) {
        const hx = x + i * w;
        const hh = h * (0.92 + rand() * 0.16);
        b.fillStyle = colour;
        b.fillRect(hx, base - hh, w + 0.6, hh);
        b.fillStyle = roof;
        b.beginPath();
        b.moveTo(hx - 0.4, base - hh);
        b.lineTo(hx + w * 0.5, base - hh - w * 0.42);
        b.lineTo(hx + w + 0.4, base - hh);
        b.fill();
        b.fillRect(hx + w * 0.68, base - hh - w * 0.5, w * 0.14, w * 0.4);
        if (chance > 0) windows(hx + w * 0.2, base - hh + win * 0.9, w * 0.7, hh, win * 2.1, win * 2.6, chance, win);
      }
    };

    // Far hill of streets, then the landmarks, then the near bank.
    terrace(-U * 2, water - U * 7, Math.ceil(W / (U * 4)) + 2, U * 4, U * 9, '#143640', '#0f2b35', 0.22, U * 0.55);
    // The mill and its stack.
    b.fillStyle = '#0f2a33';
    b.fillRect(W * 0.6, water - U * 25, U * 15, U * 25);
    b.fillRect(W * 0.6 + U * 11.4, water - U * 36, U * 1.7, U * 12);
    windows(W * 0.6 + U, water - U * 23.5, U * 13.4, U * 14, U * 2.1, U * 2.9, 0.3, U * 0.9);
    // Chapel spire.
    b.beginPath();
    b.moveTo(W * 0.46, water - U * 16);
    b.lineTo(W * 0.46 + U * 2, water - U * 31);
    b.lineTo(W * 0.46 + U * 4, water - U * 16);
    b.fill();
    b.fillRect(W * 0.46, water - U * 16, U * 4, U * 16);
    // Gasholder.
    b.strokeStyle = '#123540';
    b.lineWidth = Math.max(1, U * 0.22);
    for (let i = 0; i <= 8; i++) {
      const x = W * 0.86 + (i * U * 13) / 8;
      b.beginPath();
      b.moveTo(x, water - U * 6);
      b.lineTo(x, water - U * 20);
      b.stroke();
    }
    for (const yy of [20, 15, 10]) b.strokeRect(W * 0.86, water - U * yy, U * 13, 0.1);
    terrace(W * 0.02 - U * 6, water - U * 1, Math.ceil(W / (U * 6.2)) + 2, U * 6.2, U * 11, '#0c2028', '#08171e', 0.34, U * 0.85);

    // The bridge will stand in front of anything lower than its parapet.
    lights = lights.filter((l) => l.y + l.h < deck - U * 1.6);

    // River bed colour.
    const river = b.createLinearGradient(0, water, 0, H);
    river.addColorStop(0, '#1c4147');
    river.addColorStop(0.3, '#0f2c36');
    river.addColorStop(1, '#061219');
    b.fillStyle = river;
    b.fillRect(0, water, W, H - water);

    // The low bridge: stone arches with a lit parapet.
    const span = U * 17;
    const first = -((U * 6) % span);
    b.fillStyle = '#0a1a20';
    b.beginPath();
    b.rect(0, deck, W, water - deck + U * 0.5);
    for (let x = first; x < W + span; x += span) {
      b.moveTo(x + span * 0.88, water + U);
      b.ellipse(x + span * 0.5, water + U * 0.6, span * 0.38, U * 6, 0, 0, Math.PI, true);
    }
    b.fill('evenodd');
    b.fillStyle = 'rgba(255, 190, 110, 0.11)';
    b.fillRect(0, deck, W, U * 0.35);
    b.strokeStyle = 'rgba(160, 200, 205, 0.12)';
    b.lineWidth = 1;
    for (let x = first; x < W + span; x += span) {
      b.beginPath();
      b.ellipse(x + span * 0.5, water + U * 0.6, span * 0.38 + U * 0.5, U * 6.5, 0, Math.PI, TAU);
      b.stroke();
    }
    for (let x = 0; x < W; x += U * 2.3) {
      b.fillStyle = 'rgba(160,200,205,0.06)';
      b.fillRect(x + ((x * 7) % 3), deck + U * (0.9 + ((x * 13) % 5) * 0.4), U * 1.6, 0.8);
    }
    b.fillStyle = '#0d2128';
    b.fillRect(0, deck - U * 1.2, W, U * 1.2);
    b.fillStyle = '#17323a';
    b.fillRect(0, deck - U * 1.4, W, U * 0.35);
    // Bridge lamps.
    for (let x = first + span; x < W + span; x += span) {
      b.fillStyle = '#081418';
      b.fillRect(x - U * 0.18, deck - U * 6.4, U * 0.36, U * 5.4);
      b.fillRect(x - U * 0.7, deck - U * 6.6, U * 1.4, U * 0.4);
      lights.push({ x: x - U * 0.45, y: deck - U * 6.2, w: U * 0.9, h: U * 0.8, colour: '#ffb45e', on: 1, rate: 0 });
      const lamp = b.createRadialGradient(x, deck - U * 5.8, 0, x, deck - U * 5.8, U * 8);
      lamp.addColorStop(0, 'rgba(255, 176, 90, 0.42)');
      lamp.addColorStop(1, 'rgba(255, 160, 70, 0)');
      b.fillStyle = lamp;
      b.fillRect(x - U * 8, deck - U * 14, U * 16, U * 16);
    }
    // The phone box, waiting at the far end.
    const px = W * 0.93;
    b.fillStyle = 'rgba(255, 210, 150, 0.16)';
    b.beginPath();
    b.arc(px, deck - U * 3.4, U * 4.6, 0, TAU);
    b.fill();
    b.fillStyle = '#b52e25';
    b.fillRect(px - U * 1.15, deck - U * 5.6, U * 2.3, U * 4.6);
    b.fillStyle = '#d8453a';
    b.fillRect(px - U * 1.3, deck - U * 6, U * 2.6, U * 0.6);
    b.fillStyle = '#ffe9b8';
    for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) b.fillRect(px - U * 0.8 + q * U * 0.85, deck - U * 5 + r * U * 0.85, U * 0.7, U * 0.65);
  }

  function drawVan(x: number, y: number, t: number, flip: number): void {
    const u = U * 1.02;
    g.save();
    g.translate(x, y + Math.sin(t * 9) * 0.35);
    g.scale(flip, 1);
    // Headlight beam and its splash on the road.
    const beam = g.createLinearGradient(u * 3.6, 0, u * 21, 0);
    beam.addColorStop(0, 'rgba(255, 238, 190, 0.5)');
    beam.addColorStop(1, 'rgba(255, 238, 190, 0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(u * 3.6, -u * 1.5);
    g.lineTo(u * 21, -u * 3.6);
    g.lineTo(u * 21, u * 0.4);
    g.lineTo(u * 3.6, -u * 0.9);
    g.fill();
    g.fillStyle = 'rgba(255, 60, 40, 0.3)';
    g.beginPath();
    g.arc(-u * 3.9, -u * 1.5, u * 1.5, 0, TAU);
    g.fill();
    g.fillStyle = van.body;
    g.beginPath();
    g.moveTo(-u * 3.8, -u * 0.55);
    g.lineTo(-u * 3.8, -u * 4);
    g.quadraticCurveTo(-u * 3.8, -u * 4.5, -u * 3.2, -u * 4.5);
    g.lineTo(u * 1.2, -u * 4.5);
    g.quadraticCurveTo(u * 2, -u * 4.4, u * 2.7, -u * 2.7);
    g.lineTo(u * 3.7, -u * 2.2);
    g.lineTo(u * 3.7, -u * 0.55);
    g.fill();
    g.fillStyle = van.stripe;
    g.fillRect(-u * 3.8, -u * 2.35, u * 6.6, u * 0.6);
    g.fillStyle = '#15303a';
    g.beginPath();
    g.moveTo(u * 0.7, -u * 3.9);
    g.lineTo(u * 1.4, -u * 3.9);
    g.lineTo(u * 2.2, -u * 2.7);
    g.lineTo(u * 0.7, -u * 2.7);
    g.fill();
    g.fillStyle = '#fff3cf';
    g.fillRect(u * 3.4, -u * 1.75, u * 0.4, u * 0.6);
    g.fillStyle = '#e2402f';
    g.fillRect(-u * 3.95, -u * 1.9, u * 0.3, u * 0.7);
    for (const wx of [-2.3, 2.2]) {
      g.fillStyle = '#0a0f11';
      g.beginPath();
      g.arc(u * wx, -u * 0.55, u * 0.85, 0, TAU);
      g.fill();
      g.fillStyle = '#77848a';
      g.beginPath();
      g.arc(u * wx, -u * 0.55, u * 0.34, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  function frame(ms: number): void {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ms - last < 30) return;
    const dt = Math.min(0.06, (ms - last) / 1000);
    last = ms;
    draw(ms / 1000, dt);
  }

  function draw(t: number, dt: number): void {
    if (!back) return;
    const calm = still();
    g.drawImage(back, 0, 0, W, H);

    const finale = scene === 'finale';
    if (finale) stars(t, calm);
    // Windows, and what the river makes of them.
    for (const l of lights) {
      if (!calm && l.rate && Math.random() < l.rate * dt) l.on = l.on ? 0 : 1;
      if (!l.on) continue;
      g.globalAlpha = 1;
      g.fillStyle = l.colour;
      g.fillRect(l.x, l.y, l.w, l.h);
      const ry = water + (water - l.y) * 0.62;
      if (ry > H + 30) continue;
      for (let i = 0; i < 5; i++) {
        const yy = ry - l.h * 2 + i * l.h * 1.5;
        if (yy < water + 1) continue;
        g.globalAlpha = 0.2 - i * 0.028;
        g.fillRect(l.x + (calm ? 0 : Math.sin(t * 1.6 + yy * 0.12 + l.x) * U * 0.5), yy, l.w * 1.3, Math.max(1, l.h * 0.55));
      }
    }
    g.globalAlpha = 1;

    // The van crosses, waits its turn off-screen, and comes back the other way.
    const period = 26;
    const phase = (t % period) / period;
    const k = finale ? 0.52 : calm ? 0.36 : phase < 0.5 ? phase * 2 : 2 - phase * 2;
    const x = -U * 26 + k * (W + U * 52);
    drawVan(x, deck - U * 1.05, calm || finale ? 0 : t, finale || calm || phase < 0.5 ? 1 : -1);
    if (finale) crowd(t, calm, x);
    // Parapet passes in front of its wheels, and everyone's knees.
    g.fillStyle = '#0d2128';
    g.fillRect(finale ? 0 : x - U * 6, deck - U * 1.05, finale ? W : U * 12, U * 1.05);
    if (finale) {
      g.fillStyle = '#17323a';
      g.fillRect(0, deck - U * 1.4, W, U * 0.35);
      reedlings(t, calm);
      return;
    }

    // The ferry's lamp out on the water.
    const fx = W * 0.3 + (calm ? 0 : Math.sin(t * 0.07) * W * 0.1);
    const fy = water + (H - water) * 0.42;
    g.fillStyle = '#0a1a20';
    g.beginPath();
    g.moveTo(fx - U * 5, fy - U);
    g.lineTo(fx + U * 5.4, fy - U);
    g.lineTo(fx + U * 4.2, fy + U * 0.7);
    g.lineTo(fx - U * 4.4, fy + U * 0.7);
    g.fill();
    g.fillRect(fx - U * 3.2, fy - U * 2.7, U * 5, U * 1.8);
    g.fillStyle = '#ffd27a';
    for (let i = 0; i < 5; i++) g.fillRect(fx - U * 2.9 + i * U * 0.95, fy - U * 2.3, U * 0.6, U * 0.7);
    g.globalAlpha = 0.25;
    for (let i = 0; i < 4; i++) g.fillRect(fx - U * 2.6 + (calm ? 0 : Math.sin(t * 2 + i) * U * 0.6), fy + U * (1.1 + i * 0.7), U * (3.6 - i * 0.6), 1.4);
    g.globalAlpha = calm || Math.floor(t * 0.8) % 2 ? 1 : 0.25;
    g.fillStyle = '#ff6a4a';
    g.beginPath();
    g.arc(fx + U * 0.4, fy - U * 3.4, U * 0.32, 0, TAU);
    g.fill();
    g.globalAlpha = 1;

    // Rain and ripples.
    if (calm) return;
    g.strokeStyle = 'rgba(196, 224, 236, 0.2)';
    g.lineWidth = 1;
    g.beginPath();
    for (const p of drops) {
      p.y += p.v * dt * 1.7;
      p.x -= p.v * dt * 0.12;
      if (p.y > 1) {
        p.y = -0.05;
        p.x = Math.random() * 1.1;
      }
      const dx = p.x * W;
      const dy = p.y * H;
      g.moveTo(dx, dy);
      g.lineTo(dx - U * 0.24, dy + U * 1.9 * p.v);
    }
    g.stroke();
    g.strokeStyle = 'rgba(200, 228, 236, 0.13)';
    for (let i = 0; i < 12; i++) {
      const life = (t * 0.9 + i * 0.37) % 1;
      const seed = Math.floor(t * 0.9 + i * 0.37) * 31 + i * 17;
      g.beginPath();
      g.ellipse(((seed * 73) % 997) / 997 * W, water + 6 + (((seed * 41) % 613) / 613) * (H - water), 2 + life * U * 1.6, 1 + life * U * 0.45, 0, 0, TAU);
      g.stroke();
    }
  }

  /** Clear at last: stars, and the four old lamps burning along the bank. */
  function stars(t: number, calm: boolean): void {
    for (let i = 0; i < 70; i++) {
      const x = ((i * 739) % 1009) / 1009 * W;
      const y = (((i * 383) % 617) / 617) * H * 0.42;
      g.globalAlpha = calm ? 0.6 : 0.35 + 0.35 * Math.sin(t * 1.4 + i * 2.1);
      g.fillStyle = '#eef6f2';
      g.fillRect(x, y, i % 9 ? 1.2 : 2, i % 9 ? 1.2 : 2);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 4; i++) {
      const x = W * (0.13 + i * 0.25);
      const y = water - U * 1.2;
      const lit = calm ? 0.8 : 0.55 + 0.4 * Math.abs(Math.sin(t * 1.9 + i * 0.8));
      const glow = g.createRadialGradient(x, y, 0, x, y, U * 10);
      glow.addColorStop(0, `rgba(255, 176, 70, ${0.85 * lit})`);
      glow.addColorStop(0.3, `rgba(255, 150, 50, ${0.25 * lit})`);
      glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
      g.fillStyle = glow;
      g.fillRect(x - U * 10, y - U * 10, U * 20, U * 20);
      g.fillStyle = '#fff0c4';
      g.beginPath();
      g.arc(x, y, U * 0.55, 0, TAU);
      g.fill();
      g.fillStyle = `rgba(255, 180, 90, ${0.3 * lit})`;
      for (let r = 0; r < 7; r++) g.fillRect(x - U * (1.1 - r * 0.1) + (calm ? 0 : Math.sin(t * 2 + r) * U * 0.4), water + U * (0.8 + r * 1.1), U * (2.2 - r * 0.2), U * 0.3);
    }
  }

  /** The whole of Riverside in its pyjamas, seen over the parapet. */
  function crowd(t: number, calm: boolean, vanX: number): void {
    const COATS = ['#8a4b5e', '#4f7a86', '#c9a15a', '#5f7d55', '#a85a3c', '#6d6a94', '#c7b893', '#3f6f6a'];
    const SKIN = ['#e3b994', '#b9835a', '#8a5a3c', '#f0cfae', '#6e452d'];
    const step = U * 2.7;
    let i = 0;
    for (let x = U * 1.4; x < W; x += step, i++) {
      if (Math.abs(x - vanX) < U * 5.4) continue;
      const h = U * (3.9 + ((i * 37) % 11) * 0.11) * (i % 7 === 3 ? 0.68 : 1);
      const sway = calm ? 0 : Math.sin(t * 1.3 + i * 1.7) * U * 0.12;
      const foot = deck - U * 0.6;
      const top = foot - h;
      const coat = COATS[(i * 5) % COATS.length];
      g.fillStyle = coat;
      g.beginPath();
      g.moveTo(x - U * 0.95 + sway * 0.4, foot);
      g.lineTo(x - U * 0.72 + sway, top + U * 1.5);
      g.quadraticCurveTo(x + sway, top + U * 0.85, x + U * 0.72 + sway, top + U * 1.5);
      g.lineTo(x + U * 0.95 + sway * 0.4, foot);
      g.fill();
      if (i % 3 !== 1) {
        // Stripes: definitely pyjamas.
        g.fillStyle = 'rgba(255, 245, 225, 0.34)';
        for (let s = -1; s <= 1; s++) g.fillRect(x + s * U * 0.44 + sway - U * 0.08, top + U * 1.4, U * 0.16, foot - top - U * 1.4);
      }
      g.fillStyle = SKIN[(i * 3) % SKIN.length];
      g.beginPath();
      g.arc(x + sway, top + U * 0.62, U * 0.6, 0, TAU);
      g.fill();
      g.fillStyle = ['#2a1d18', '#6b4a34', '#c8c4b8', '#a8532e', '#b5473a'][(i * 7) % 5];
      g.beginPath();
      g.arc(x + sway, top + U * 0.46, U * 0.62, Math.PI, TAU);
      g.fill();
      // A few arms up.
      if (i % 4 === 0) {
        const wave = calm ? 0.4 : Math.sin(t * 5 + i) * 0.5;
        g.strokeStyle = coat;
        g.lineWidth = U * 0.42;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x + U * 0.6 + sway, top + U * 1.7);
        g.lineTo(x + U * (1.1 + wave * 0.5) + sway, top + U * 0.1);
        g.stroke();
      }
      const holds = i % 9;
      if (holds === 2) {
        // Mo's flask.
        g.fillStyle = '#d6dde0';
        g.fillRect(x + U * 0.7 + sway, top + U * 2, U * 0.4, U * 0.9);
      } else if (holds === 5) {
        // The takings, in a bucket.
        g.fillStyle = '#9aa7ab';
        g.fillRect(x - U * 0.5 + sway, foot - U * 1.7, U, U * 0.9);
        g.fillStyle = '#e8c25a';
        g.fillRect(x - U * 0.45 + sway, foot - U * 1.85, U * 0.9, U * 0.25);
      } else if (holds === 7) {
        // Barrowby, carried, against his will.
        g.fillStyle = '#6f8056';
        g.beginPath();
        g.ellipse(x + sway, foot - U * 1.7, U * 1.15, U * 0.55, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#c0935a';
        g.fillRect(x - U * 0.75 + sway, foot - U * 2.7, U * 1.5, U * 0.85);
      }
    }
  }

  /** Out on the flood, ringing the all-clear one after another. */
  function reedlings(t: number, calm: boolean): void {
    const n = Math.max(5, Math.floor(W / (U * 9)));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * W;
      const y = water + U * (2.2 + (i % 2) * 0.9) + (calm ? 0 : Math.sin(t * 1.6 + i) * U * 0.12);
      const mine = !calm && Math.floor(t * 3.2) % (n + 3) === i;
      const hop = mine ? U * 0.4 : 0;
      g.fillStyle = 'rgba(160, 205, 205, 0.28)';
      g.beginPath();
      g.ellipse(x, y + U * 0.6, U * 1.9, U * 0.28, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#86a563';
      g.beginPath();
      g.ellipse(x, y - hop, U * 1.05, U * 0.78, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(x + U * 0.85, y - U * 0.8 - hop, U * 0.6, 0, TAU);
      g.fill();
      g.fillStyle = '#e39b3d';
      g.beginPath();
      g.moveTo(x + U * 1.3, y - U * 1.05 - hop);
      g.lineTo(x + U * 2.1, y - U * 1.35 - hop);
      g.lineTo(x + U * 2.1, y - U * 0.4 - hop);
      g.lineTo(x + U * 1.3, y - U * 0.6 - hop);
      g.fill();
      g.fillStyle = '#10181a';
      g.beginPath();
      g.arc(x + U, y - U * 0.92 - hop, U * 0.13, 0, TAU);
      g.fill();
      g.strokeStyle = '#7c4f2c';
      g.lineWidth = U * 0.4;
      g.beginPath();
      g.moveTo(x - U * 0.9, y - hop);
      g.lineTo(x - U * 1.4, y - U * 1.6 - hop);
      g.stroke();
      if (mine || calm) {
        g.strokeStyle = 'rgba(255, 233, 168, 0.75)';
        g.lineWidth = 1.6;
        for (const r of [0.8, 1.5]) {
          g.beginPath();
          g.arc(x + U * 2.2, y - U * 0.9 - hop, U * r, -0.8, 0.8);
          g.stroke();
        }
      }
    }
  }

  const onResize = () => {
    if (!running) return;
    layout();
    draw(last / 1000, 0);
  };
  window.addEventListener('resize', onResize);

  return {
    start() {
      if (running) return;
      running = true;
      layout();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      back = null;
    },
    setVan(body, stripe) {
      van = { body, stripe };
    },
    setScene(s) {
      if (scene === s) return;
      scene = s;
      if (W) layout();
    },
  };
}

// Draws any frame of the trailer on a 1080 x 1920 canvas.
import { CAPTIONS, CARDS, FPS, HITS, SHOTS } from './edit.js';
import { drawPortrait } from '/src/portraits.ts';

const W = 1080;
const H = 1920;
const CREAM = '#efe4c8';
const AMBER = '#ffb347';
const c = document.createElement('canvas');
c.width = W;
c.height = H;
const g = c.getContext('2d');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const out = (k) => 1 - (1 - clamp(k)) ** 3;
/** Overshoots a little, then settles. */
const spring = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-7 * k) * Math.cos(k * 9));
const rand = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const cache = new Map();
async function frame(clip, n) {
  const key = `${clip}/${String(n).padStart(4, '0')}.jpg`;
  if (!cache.has(key)) {
    if (cache.size > 6) cache.clear();
    const r = await fetch(`/reel/${key}`);
    if (!r.ok) throw new Error(`no frame ${key}`);
    cache.set(key, await createImageBitmap(await r.blob()));
  }
  return cache.get(key);
}

const portraits = {};
function portrait(who, pose) {
  Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
  return (portraits[`${who}-${pose}`] ??= drawPortrait(who, pose, 700));
}

function rain(t, alpha, n = 70) {
  g.strokeStyle = `rgba(200,225,235,${alpha})`;
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const v = 1500 + rand(i) * 900;
    const x = rand(i + 99) * (W + 200) - 60;
    const y = ((rand(i + 7) * 2200 + t * v) % 2200) - 140;
    const len = 46 + rand(i + 31) * 50;
    g.moveTo(x, y);
    g.lineTo(x - len * 0.16, y + len);
  }
  g.stroke();
}

function card(who, t) {
  const k = CARDS[who];
  const bg = g.createRadialGradient(W / 2, 800, 60, W / 2, 860, 1250);
  bg.addColorStop(0, k.light);
  bg.addColorStop(1, k.dark);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, 800);
  g.rotate(t * 0.22);
  g.fillStyle = 'rgba(255,236,196,0.07)';
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(1700, -190);
    g.lineTo(1700, 190);
    g.fill();
  }
  g.restore();
  rain(t, 0.22);
  const p = portrait(who, k.poses[t < 0.5 ? 0 : 1]);
  const up = spring(t / 0.42);
  const beat = t >= 0.5 ? 1 + 0.07 * Math.exp(-(t - 0.5) * 11) : 1;
  const w = 960 * beat;
  const h = (w * p.height) / p.width;
  g.save();
  g.translate(W / 2, 1180 + (1 - up) * 900);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.beginPath();
  g.ellipse(0, -30, 330, 40, 0, 0, Math.PI * 2);
  g.fill();
  g.rotate(Math.sin(t * 9) * 0.018);
  g.drawImage(p, -w / 2, -h, w, h);
  g.restore();
  g.textAlign = 'center';
  const name = out((t - 0.08) / 0.16);
  text(k.name.toUpperCase(), W / 2 + (1 - name) * -260, 1360, 176, CREAM, name, 1000);
  const line = out((t - 0.24) / 0.16);
  text(k.line, W / 2 + (1 - line) * 200, 1450, 74, AMBER, line, 1000, 600);
}

function text(str, x, y, size, colour, alpha = 1, max = 0, weight = 800) {
  if (alpha <= 0) return;
  g.font = `${weight} ${size}px "Barlow Condensed"`;
  if (max) {
    const w = g.measureText(str).width;
    if (w > max) g.font = `${weight} ${(size * max) / w}px "Barlow Condensed"`;
  }
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(2,8,12,0.85)';
  g.shadowBlur = 26;
  g.shadowOffsetY = 5;
  g.fillStyle = colour;
  g.fillText(str, x, y);
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  g.shadowColor = 'transparent';
  g.globalAlpha = 1;
}

function captions(t) {
  for (const cap of CAPTIONS) {
    if (t < cap.at || t >= cap.to) continue;
    const leave = clamp((cap.to - t) / 0.12);
    const size = cap.quiet ? 130 : 186;
    const top = cap.quiet ? 1500 : cap.low ? (cap.low === true ? 1370 : cap.low) : 330;
    const lead = size * 0.9;
    const shade = g.createLinearGradient(0, top - size * 1.7, 0, top + lead * 2.2);
    const dark = (cap.quiet ? 0.3 : 0.62) * leave * clamp((t - cap.at) / 0.15);
    shade.addColorStop(0, 'rgba(4,12,17,0)');
    shade.addColorStop(0.35, `rgba(4,12,17,${dark})`);
    shade.addColorStop(0.75, `rgba(4,12,17,${dark})`);
    shade.addColorStop(1, 'rgba(4,12,17,0)');
    g.fillStyle = shade;
    g.fillRect(0, top - size * 1.7, W, size * 1.7 + lead * 2.2);
    let n = 0;
    cap.lines.forEach((line, row) => {
      g.textAlign = 'left';
      g.font = `800 ${size}px "Barlow Condensed"`;
      let x = 72;
      for (const raw of line.split(' ')) {
        const word = raw.replace('*', '').toUpperCase();
        const since = t - cap.at - n++ * cap.every;
        const w = g.measureText(`${word} `).width;
        if (since >= 0) {
          const s = 1 + (cap.quiet ? 0.06 : 0.42) * (1 - out(since / 0.14));
          g.save();
          g.translate(x + w / 2, top + row * lead - size * 0.35);
          g.scale(s, s);
          g.translate(-w / 2, size * 0.35);
          text(word, 0, 0, size, raw.startsWith('*') ? AMBER : CREAM, leave * clamp(since / (cap.quiet ? 0.2 : 0.05) + 0.15));
          g.restore();
          g.font = `800 ${size}px "Barlow Condensed"`;
        }
        x += w;
      }
    });
  }
}

/** A thumb on the pad, so it's clear one is all you need. */
function thumbRing(t) {
  if (t < 4.1 || t > 5.9) return;
  const k = ((t - 4) % 0.5) / 0.5;
  g.strokeStyle = `rgba(255,179,71,${(1 - k) * 0.95 * clamp((5.9 - t) / 0.2)})`;
  g.lineWidth = 12 * (1 - k) + 3;
  g.beginPath();
  g.arc(...PAD, 205 + k * 110, 0, Math.PI * 2);
  g.stroke();
}
const PAD = [798, 1662];

function tag(str, x, y, size) {
  g.font = `800 ${size}px "Barlow Condensed"`;
  g.textAlign = 'center';
  const w = g.measureText(str).width;
  g.fillStyle = CREAM;
  g.fillRect(x - w / 2 - 22, y - size * 0.86, w + 44, size * 1.16);
  g.fillStyle = '#0d1b20';
  g.fillText(str, x, y);
}

function promo(t) {
  const k = t - 24;
  if (k < 0) return;
  const top = g.createLinearGradient(0, 0, 0, 1150);
  top.addColorStop(0, 'rgba(4,13,19,0.55)');
  top.addColorStop(1, 'rgba(4,13,19,0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, 1150);
  g.textAlign = 'center';
  const slam = 1 + 0.9 * (1 - out(k / 0.2));
  g.save();
  g.translate(W / 2, 400);
  g.scale(slam, slam);
  text('LOWBRIDGE', 0, 96, 268, CREAM, clamp(k / 0.06), 960);
  g.restore();
  // The neon stutters, then catches.
  if (k > 0.5) {
    const on = k > 1 || [1, 0, 1, 1, 0, 0, 1, 0, 1, 1][Math.floor((k - 0.5) * 20)] ? (k > 3.55 && k < 3.62) || (k > 3.7 && k < 3.75) ? 0.45 : 1 : 0.12;
    g.globalAlpha = on;
    g.font = '800 176px "Barlow Condensed"';
    g.letterSpacing = '8px';
    g.fillStyle = '#ffc26a';
    for (const [blur, a] of [[70, 0.8], [22, 0.95], [0, 0]]) {
      g.shadowColor = `rgba(255,146,44,${a})`;
      g.shadowBlur = blur;
      g.fillText('AFTER DARK', W / 2, 660);
    }
    g.shadowBlur = 0;
    g.shadowColor = 'transparent';
    g.letterSpacing = '0px';
    g.globalAlpha = 1;
  }
  const b = spring((k - 1.5) / 0.4);
  if (k > 1.5) {
    const pulse = 1 + 0.018 * Math.max(0, Math.sin((k - 2) * Math.PI)) ** 6;
    g.save();
    g.translate(W / 2, 822);
    g.scale(b * pulse, b * pulse);
    g.fillStyle = AMBER;
    g.shadowColor = 'rgba(255,146,44,0.55)';
    g.shadowBlur = 40;
    g.beginPath();
    g.roundRect(-410, -76, 820, 152, 34);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#0d1b20';
    g.font = '800 112px "Barlow Condensed"';
    g.fillText('jsip.uk/lowbridge', 0, 36);
    g.restore();
  }
  const f = out((k - 2) / 0.3);
  text('FREE.  NO ADVERTS.  NO ACCOUNTS.', W / 2, 985 + (1 - f) * 30, 62, CREAM, f, 940, 600);
  const s = out((k - 2.5) / 0.3);
  text('TAKE THE NIGHT SHIFT', W / 2, 1540 + (1 - s) * 30, 92, CREAM, s, 940);
}

export async function draw(n) {
  const t = n / FPS;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = '#04090c';
  g.fillRect(0, 0, W, H);
  const shot = SHOTS.find((s) => t >= s.at - 1e-6 && t < s.to - 1e-6);
  let jx = 0;
  let jy = 0;
  let flash = 0;
  for (const [at, power, light = power * 0.62] of HITS) {
    const since = t - at;
    if (since < -1e-6 || since > 0.7) continue;
    const a = power * Math.exp(-since * 9) * 26;
    jx += Math.sin(since * 95) * a;
    jy += Math.cos(since * 78) * a;
    flash = Math.max(flash, light * Math.exp(-since * 16));
  }
  if (shot) {
    const local = t - shot.at;
    g.save();
    if (shot.clip) {
      const im = await frame(shot.clip, Math.round((shot.from + local * (shot.speed ?? 1)) * FPS) + 1);
      const k = local / (shot.to - shot.at);
      const [fx, fy] = shot.focus ?? [0.5, 0.5];
      // Never show the edge of the picture, even mid-jolt.
      const need = 1 + (Math.max(Math.abs(jx) / W, Math.abs(jy) / H) * 2.2);
      const z = Math.max(need, shot.push[0] + (shot.push[1] - shot.push[0]) * k + (shot.punch ?? 0) * (1 - out(local / 0.3)));
      const x = clamp(-(z - 1) * fx * W + jx, -(z - 1) * W, 0);
      const y = clamp(-(z - 1) * fy * H + jy, -(z - 1) * H, 0);
      g.drawImage(im, x, y, W * z, H * z);
    } else {
      g.translate(W / 2 + jx * 0.6, H / 2 + jy * 0.6);
      g.scale(1.04, 1.04);
      g.translate(-W / 2, -H / 2);
      card(shot.card, local);
    }
    g.restore();
    const v = g.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1240);
    v.addColorStop(0, 'rgba(2,8,12,0)');
    v.addColorStop(1, 'rgba(2,8,12,0.5)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
  }
  if (shot?.clip === 'daily' && t < 6) thumbRing(t);
  if (t >= 23.25 && t < 24) tag('HONK', W / 2, 940, 92 * (1 + 0.25 * Math.exp(-(((t - 23.25) % 0.25) * 20))));
  if (shot?.beacon) {
    // The patrol's light, coming up from behind.
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 4 - 1);
    const b = g.createRadialGradient(W * 0.72, H * 1.04, 40, W * 0.72, H * 1.04, 1050);
    b.addColorStop(0, `rgba(70,140,255,${0.62 * pulse})`);
    b.addColorStop(1, 'rgba(70,140,255,0)');
    g.globalCompositeOperation = 'screen';
    g.fillStyle = b;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
  promo(t);
  captions(t);
  if (flash > 0.01) {
    g.fillStyle = `rgba(255,240,214,${clamp(flash)})`;
    g.fillRect(0, 0, W, H);
  }
  return c;
}

export async function jpeg(n, quality = 0.96) {
  const canvas = await draw(n);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', quality));
  const u = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}
export const ready = Promise.all(['600 60px', '800 60px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`, 'Aa')));

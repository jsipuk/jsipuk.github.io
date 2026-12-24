// Large creature portraits for contests, encounters and the guide. Flat shapes in
// a handful of tones per creature, lit from the upper left, facing right; rivals
// are mirrored. Each is drawn in a 240 x 200 box with the feet near y = 186.

import { roundRect } from './art.ts';
import type { RivalId } from './rules/contest.ts';
import type { CreatureId } from './rules/content.ts';

export type Pose = 'ready' | 'brace' | 'windup' | 'open' | 'dim';
export type Subject = CreatureId | RivalId;

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const ellipse = (g: G, x: number, y: number, rx: number, ry: number, rot = 0) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
};
const path = (g: G, pts: number[], close = true) => {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  if (close) g.closePath();
};
const eye = (g: G, x: number, y: number, r: number, look = 0.25, lid = 0) => {
  g.fillStyle = '#fbf4e2';
  ellipse(g, x, y, r, r);
  g.fillStyle = '#121a1c';
  ellipse(g, x + r * look, y + r * 0.05, r * 0.62, r * 0.66);
  g.fillStyle = '#ffffff';
  ellipse(g, x + r * look - r * 0.2, y - r * 0.26, r * 0.2, r * 0.2);
  if (lid > 0) {
    g.fillStyle = 'rgba(18,26,28,0.9)';
    g.beginPath();
    g.ellipse(x, y, r * 1.06, r * 1.06, 0, Math.PI, TAU);
    g.lineTo(x + r * 1.06, y - r + lid * r * 2);
    g.lineTo(x - r * 1.06, y - r + lid * r * 1.4);
    g.fill();
  }
};
const shadow = (g: G, w = 84) => {
  g.fillStyle = 'rgba(0,0,0,0.32)';
  ellipse(g, 120, 188, w, 9);
};

function wickwing(g: G, pose: Pose): void {
  const dim = pose === 'dim' || pose === 'brace';
  const glow = g.createRadialGradient(120, 100, 6, 120, 100, dim ? 62 : 99);
  glow.addColorStop(0, dim ? 'rgba(255, 176, 84, 0.5)' : 'rgba(255, 224, 150, 0.95)');
  glow.addColorStop(0.4, dim ? 'rgba(255, 150, 60, 0.16)' : 'rgba(255, 186, 90, 0.36)');
  glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 240, 200);
  const fold = pose === 'brace' ? 0.52 : pose === 'open' ? 0.84 : 1;
  // Wings: four panels like a lantern's painted glass.
  for (const side of [-1, 1]) {
    g.save();
    g.translate(120, 96);
    g.scale(side * fold, 1);
    g.fillStyle = '#6d4c3a';
    g.beginPath();
    g.moveTo(6, 0);
    g.bezierCurveTo(30, -66, 96, -84, 108, -46);
    g.bezierCurveTo(114, -18, 74, 10, 8, 14);
    g.fill();
    g.fillStyle = '#58392f';
    g.beginPath();
    g.moveTo(8, 12);
    g.bezierCurveTo(56, 10, 92, 34, 80, 62);
    g.bezierCurveTo(64, 84, 26, 58, 6, 26);
    g.fill();
    g.fillStyle = '#e7a94f';
    g.beginPath();
    g.moveTo(20, -8);
    g.bezierCurveTo(40, -48, 80, -62, 92, -42);
    g.bezierCurveTo(92, -22, 58, -4, 20, -2);
    g.fill();
    g.fillStyle = '#c8743a';
    g.beginPath();
    g.moveTo(20, 18);
    g.bezierCurveTo(48, 18, 70, 34, 64, 52);
    g.bezierCurveTo(48, 60, 28, 42, 18, 26);
    g.fill();
    g.fillStyle = '#4a2f28';
    ellipse(g, 74, -38, 11, 11);
    g.fillStyle = dim ? '#a7743d' : '#ffe9ae';
    ellipse(g, 74, -38, 6, 6);
    g.strokeStyle = '#4a2f28';
    g.lineWidth = 2.6;
    for (const [x, y] of [[96, -52], [58, -64], [84, -12]]) {
      g.beginPath();
      g.moveTo(12, -2);
      g.quadraticCurveTo(x * 0.5, y * 0.7, x, y);
      g.stroke();
    }
    g.restore();
  }
  // Body: a paper lantern with legs.
  g.fillStyle = '#3a2620';
  for (const x of [104, 120, 136]) g.fillRect(x - 1.5, 148, 3, 24);
  const lamp = g.createLinearGradient(0, 74, 0, 158);
  lamp.addColorStop(0, dim ? '#c88a45' : '#fff3c4');
  lamp.addColorStop(1, dim ? '#7a4a28' : '#ffb347');
  g.fillStyle = lamp;
  ellipse(g, 120, 118, 27, 38);
  g.strokeStyle = 'rgba(90, 50, 24, 0.55)';
  g.lineWidth = 2;
  for (const y of [94, 106, 118, 130, 142]) {
    const w = Math.sqrt(Math.max(0, 1 - ((y - 118) / 38) ** 2)) * 27;
    g.beginPath();
    g.moveTo(120 - w, y);
    g.quadraticCurveTo(120, y + 5, 120 + w, y);
    g.stroke();
  }
  // Ruff and head.
  g.fillStyle = '#f3e3c0';
  for (let i = 0; i < 9; i++) ellipse(g, 98 + i * 5.6, 82 + Math.sin(i * 1.4) * 2, 6, 8);
  g.fillStyle = '#5b3c30';
  ellipse(g, 120, 66, 23, 20);
  g.strokeStyle = '#5b3c30';
  g.lineWidth = 3.4;
  g.lineCap = 'round';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(120 + side * 9, 50);
    g.quadraticCurveTo(120 + side * 18, 24, 120 + side * 40, 18);
    g.stroke();
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const t = 0.35 + i * 0.15;
      const x = 120 + side * (9 + t * 31);
      const y = 50 - t * 34;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + side * 3, y - 9);
      g.moveTo(x, y);
      g.lineTo(x + side * 9, y + 4);
      g.stroke();
    }
    g.lineWidth = 3.4;
  }
  eye(g, 111, 66, 9, 0.3, pose === 'open' ? 0.4 : 0);
  eye(g, 132, 66, 9, 0.3, pose === 'open' ? 0.4 : 0);
}

function clatterjack(g: G, pose: Pose): void {
  shadow(g);
  const down = pose === 'open' ? 10 : pose === 'brace' ? 14 : 0;
  g.strokeStyle = '#8f3527';
  g.lineWidth = 8;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(120 + side * 40, 146 + down * 0.5);
      g.lineTo(120 + side * (66 + i * 9), 136 + i * 12);
      g.lineTo(120 + side * (74 + i * 6), 182);
      g.stroke();
    }
  }
  // Claws: up to threaten, crossed to brace.
  const claw = (side: number) => {
    const bx = pose === 'brace' ? 120 + side * 34 : 120 + side * 86;
    const by = pose === 'brace' ? 134 : pose === 'open' ? 158 : 70;
    g.strokeStyle = '#a8412f';
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(120 + side * 48, 134 + down);
    g.lineTo(120 + side * (pose === 'brace' ? 62 : 84), 118 + down * 0.6);
    g.lineTo(bx, by + 14);
    g.stroke();
    g.save();
    g.translate(bx, by);
    g.scale(side, 1);
    g.rotate(pose === 'brace' ? -0.5 : pose === 'open' ? 0.9 : -0.25);
    g.fillStyle = '#d0573c';
    ellipse(g, 0, 0, 27, 21);
    g.fillStyle = '#e77a53';
    ellipse(g, -5, -7, 17, 9);
    g.fillStyle = '#2a1512';
    path(g, [2, -3, 30, -19, 32, -6, 30, 6]);
    g.fill();
    g.fillStyle = '#fbe0c0';
    path(g, [8, -8, 28, -20, 32, -26, 12, -16]);
    g.fill();
    path(g, [8, 5, 30, 8, 34, 14, 10, 12]);
    g.fill();
    g.restore();
  };
  // Body under a bottle cap.
  g.fillStyle = '#b6462f';
  ellipse(g, 120, 142 + down, 54, 30);
  g.fillStyle = '#e07a50';
  ellipse(g, 120, 152 + down, 38, 14);
  g.fillStyle = '#5c1f17';
  g.beginPath();
  g.ellipse(124, 156 + down, 13, pose === 'open' ? 7 : 4, 0, 0, Math.PI);
  g.fill();
  for (const x of [104, 136]) {
    g.strokeStyle = '#b6462f';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x, 124 + down);
    g.lineTo(x + 3, 98 + down);
    g.stroke();
    eye(g, x + 3, 92 + down, 11, 0.3, pose === 'open' ? 0.45 : pose === 'ready' ? 0.18 : 0);
  }
  const cap = (y: number) => {
    g.fillStyle = '#7f8e92';
    g.beginPath();
    const n = 21;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * TAU;
      const r = i % 2 ? 1 : 1.07;
      g.lineTo(120 + Math.cos(a) * 60 * r, y + Math.sin(a) * 22 * r);
    }
    g.fill();
    g.fillStyle = '#c9d4d4';
    ellipse(g, 120, y - 6, 53, 17);
    g.fillStyle = '#c8372d';
    ellipse(g, 120, y - 7, 44, 13);
    g.fillStyle = '#f5e7c5';
    g.font = '800 17px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.save();
    g.translate(120, y - 2);
    g.scale(1.12, 0.72);
    g.fillText('LOW BROW', 0, 0, 70);
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    ellipse(g, 98, y - 13, 15, 3.6, -0.15);
  };
  cap((pose === 'brace' ? 108 : 66) + down);
  claw(-1);
  claw(1);
}

function reedling(g: G, pose: Pose): void {
  shadow(g, 62);
  const crouch = pose === 'brace' ? 22 : pose === 'open' ? 8 : 0;
  // A tail like a bulrush.
  g.strokeStyle = '#6c8a4a';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(88, 158);
  g.bezierCurveTo(40, 160, 34, 104, 52, 60 + crouch);
  g.stroke();
  g.fillStyle = '#7c4f2c';
  ellipse(g, 53, 48 + crouch, 10, 25, 0.12);
  g.fillStyle = '#a06c3e';
  ellipse(g, 50, 42 + crouch, 4, 17, 0.12);
  g.fillStyle = '#6c8a4a';
  g.fillRect(53, 14 + crouch, 3, 14);
  // Legs.
  g.strokeStyle = '#c98a3f';
  g.lineWidth = 5;
  for (const [x, y] of [[106, 172], [136, 172]]) {
    g.beginPath();
    g.moveTo(x, 150);
    g.lineTo(x - 2, y + 8);
    g.moveTo(x - 2, y + 8);
    g.lineTo(x + 14, y + 12);
    g.moveTo(x - 2, y + 8);
    g.lineTo(x - 12, y + 12);
    g.stroke();
  }
  // Body, streaked like dead reeds.
  g.fillStyle = '#8fae6a';
  ellipse(g, 118, 132 + crouch * 0.6, 44, 36 - crouch * 0.3, -0.12);
  g.fillStyle = '#e8dfb4';
  ellipse(g, 130, 144 + crouch * 0.5, 27, 23, -0.2);
  g.strokeStyle = '#6c8a4a';
  g.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(82 + i * 9, 112 + i * 1.5 + crouch * 0.6);
    g.quadraticCurveTo(78 + i * 9, 130 + crouch * 0.6, 86 + i * 9, 146 + crouch * 0.4);
    g.stroke();
  }
  // Head, with a bell of a beak.
  const hy = 78 + crouch;
  g.fillStyle = '#8fae6a';
  ellipse(g, 140, hy, 32, 29);
  g.fillStyle = '#a9c57f';
  ellipse(g, 134, hy - 9, 20, 13, -0.3);
  g.fillStyle = '#5d7a3e';
  for (let i = 0; i < 4; i++) {
    path(g, [118 + i * 9, hy - 24, 108 + i * 8, hy - 52 - (i % 2) * 9, 125 + i * 9, hy - 27]);
    g.fill();
  }
  const sing = pose !== 'brace';
  g.fillStyle = '#e39b3d';
  if (sing) {
    path(g, [164, hy - 11, 208, hy - 27, 214, hy + 22, 164, hy + 13]);
    g.fill();
    g.fillStyle = '#8c4a1c';
    ellipse(g, 209, hy - 2, 8, 24, 0.08);
    g.fillStyle = '#c8372d';
    ellipse(g, 207, hy + 6, 4, 10, 0.08);
  } else {
    path(g, [166, hy - 6, 204, hy + 5, 166, hy + 12]);
    g.fill();
  }
  eye(g, 148, hy - 5, 11, 0.32, pose === 'open' ? 0.45 : pose === 'brace' ? 0.5 : 0);
  if (sing && pose !== 'open') {
    g.strokeStyle = 'rgba(255, 233, 168, 0.8)';
    g.lineWidth = 3;
    for (const r of [12, 21]) {
      g.beginPath();
      g.arc(212, hy - 2, r, -0.7, 0.7);
      g.stroke();
    }
  }
}

function dolly(g: G, pose: Pose): void {
  shadow(g);
  const back = pose === 'windup' ? -0.16 : pose === 'open' ? 0.32 : pose === 'ready' ? 0.06 : 0;
  g.save();
  g.translate(112, 176);
  g.rotate(back);
  g.translate(-112, -176);
  // The sack truck she wears like a cart horse.
  g.strokeStyle = '#3f6f8f';
  g.lineWidth = 7;
  g.lineCap = 'round';
  path(g, [54, 30, 72, 168, 118, 176], false);
  g.stroke();
  path(g, [80, 26, 96, 166], false);
  g.stroke();
  g.lineWidth = 5;
  for (const t of [0.2, 0.5, 0.8]) {
    g.beginPath();
    g.moveTo(54 + 18 * t, 30 + 138 * t);
    g.lineTo(80 + 16 * t, 26 + 140 * t);
    g.stroke();
  }
  // Stoat: a long russet S with a cream bib.
  g.lineWidth = 42;
  g.strokeStyle = '#a85a30';
  g.beginPath();
  if (pose === 'brace') {
    g.moveTo(98, 158);
    g.bezierCurveTo(150, 168, 172, 142, 148, 122);
  } else {
    g.moveTo(98, 158);
    g.bezierCurveTo(150, 164, 158, 122, 140, 92);
  }
  g.stroke();
  g.strokeStyle = '#f2dfbd';
  g.lineWidth = 16;
  g.beginPath();
  if (pose === 'brace') {
    g.moveTo(118, 168);
    g.bezierCurveTo(156, 170, 172, 148, 158, 130);
  } else {
    g.moveTo(118, 166);
    g.bezierCurveTo(158, 160, 164, 124, 152, 98);
  }
  g.stroke();
  // Tail with a black tip.
  g.strokeStyle = '#a85a30';
  g.lineWidth = 13;
  g.beginPath();
  g.moveTo(90, 162);
  g.bezierCurveTo(52, 170, 34, 150, 30, 122);
  g.stroke();
  g.strokeStyle = '#1c1613';
  g.beginPath();
  g.moveTo(31, 126);
  g.lineTo(28, 106);
  g.stroke();
  const hx = pose === 'brace' ? 156 : 152;
  const hy = pose === 'brace' ? 114 : 72;
  g.fillStyle = '#a85a30';
  ellipse(g, hx - 17, hy - 22, 8, 9);
  ellipse(g, hx + 5, hy - 25, 8, 9);
  ellipse(g, hx, hy, 30, 23);
  g.fillStyle = '#f2dfbd';
  ellipse(g, hx + 16, hy + 9, 20, 11);
  g.fillStyle = '#1c1613';
  ellipse(g, hx + 34, hy + 3, 5.5, 4.5);
  eye(g, hx + 9, hy - 6, 8, 0.35, pose === 'open' ? 0.1 : 0.42);
  // Market porter's cap and scarf.
  g.fillStyle = '#6b3a5e';
  path(g, [hx - 28, hy - 14, hx - 22, hy - 36, hx + 10, hy - 38, hx + 20, hy - 20]);
  g.fill();
  g.fillStyle = '#4c2843';
  path(g, [hx + 2, hy - 20, hx + 36, hy - 15, hx + 32, hy - 9, hx, hy - 13]);
  g.fill();
  g.restore();
  // Wheels stay on the ground.
  for (const x of [70, 116]) {
    g.fillStyle = '#15191b';
    ellipse(g, x, 176, 14, 14);
    g.fillStyle = '#8c989b';
    ellipse(g, x, 176, 6, 6);
  }
}

function barrowby(g: G, pose: Pose): void {
  shadow(g, 96);
  const tuck = pose === 'brace';
  const tip = pose === 'windup' ? -0.13 : pose === 'open' ? 0.1 : pose === 'ready' ? 0.03 : 0;
  g.save();
  g.translate(104, 184);
  g.rotate(tip);
  g.translate(-104, -184);
  // Legs like bollards.
  g.fillStyle = '#5c6b47';
  for (const [x, w] of [[56, 27], [134, 29]]) {
    roundRect(g, x, tuck ? 164 : 148, w, tuck ? 22 : 38, 8);
    g.fill();
    g.fillStyle = '#d9cfa4';
    for (let i = 0; i < 3; i++) ellipse(g, x + 6 + i * 8, 183, 3, 3);
    g.fillStyle = '#5c6b47';
  }
  // Head and neck.
  if (!tuck) {
    g.strokeStyle = '#6f8056';
    g.lineWidth = 27;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(158, 142);
    g.quadraticCurveTo(184, 138, 190, pose === 'open' ? 136 : 112);
    g.stroke();
    const hy = pose === 'open' ? 130 : 100;
    g.fillStyle = '#7f9163';
    ellipse(g, 198, hy, 28, 21);
    g.fillStyle = '#93a676';
    ellipse(g, 194, hy - 8, 18, 9, -0.2);
    g.strokeStyle = '#3e4a2f';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(204, hy + 9);
    g.quadraticCurveTo(216, hy + (pose === 'open' ? 4 : 13), 224, hy + 5);
    g.stroke();
    eye(g, 204, hy - 5, 8.5, 0.3, pose === 'open' ? 0.2 : 0.52);
    g.fillStyle = '#3e4a2f';
    path(g, [194, hy - 17, 214, hy - (pose === 'open' ? 18 : 11), 213, hy - (pose === 'open' ? 14 : 7), 194, hy - 13]);
    g.fill();
  }
  // The shell: a stack of market crates under a tarpaulin.
  const crate = (x: number, y: number, w: number, h: number, wood: string, dark: string, label: string) => {
    g.fillStyle = dark;
    g.fillRect(x, y, w, h);
    g.fillStyle = wood;
    const slats = Math.max(2, Math.round(h / 13));
    for (let i = 0; i < slats; i++) g.fillRect(x + 2, y + 2 + (i * h) / slats, w - 4, h / slats - 4);
    g.fillStyle = dark;
    g.fillRect(x + 7, y, 5, h);
    g.fillRect(x + w - 12, y, 5, h);
    g.fillStyle = 'rgba(40,24,12,0.75)';
    g.font = '800 14px "Barlow Condensed", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Lettering still reads the right way round when he faces left.
    g.save();
    g.translate(x + w / 2, y + h / 2);
    if (mirrored) g.scale(-1, 1);
    g.fillText(label, 0, 0);
    g.restore();
  };
  const dy = tuck ? 18 : 0;
  g.fillStyle = '#6f8056';
  ellipse(g, 106, 150 + dy * 0.8, 72, 20);
  crate(36, 96 + dy, 74, 50, '#c0935a', '#7e5a32', 'PEARS');
  crate(108, 100 + dy, 62, 46, '#b98650', '#76522c', 'KIPPERS');
  crate(58, 50 + dy, 78, 47, '#cfa468', '#86613a', 'ADA M.');
  // Loose fruit on top, or rolling about.
  const fruit: [number, number, string][] = pose === 'open' ? [[60, 172, '#c8372d'], [180, 180, '#e0a63a'], [30, 180, '#c8372d']] : [[76, 46 + dy, '#c8372d'], [94, 43 + dy, '#e0a63a'], [112, 46 + dy, '#8fae4a']];
  for (const [x, y, c] of fruit) {
    g.fillStyle = c;
    ellipse(g, x, y, 9, 9);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    ellipse(g, x - 3, y - 3, 3, 2.4);
  }
  g.strokeStyle = '#e8dcb8';
  g.lineWidth = 3;
  path(g, [36, 120 + dy, 72, 48 + dy, 124, 48 + dy, 170, 116 + dy], false);
  g.stroke();
  if (tuck) {
    g.fillStyle = '#1c2216';
    ellipse(g, 164, 158, 15, 13);
    eye(g, 166, 157, 7, 0.3, 0.4);
  }
  g.restore();
}

let mirrored = false;
const DRAW: Record<Subject, (g: G, pose: Pose) => void> = { wickwing, clatterjack, reedling, dolly, barrowby };

/** A portrait canvas at the given CSS width. `flip` faces it left. */
export function drawPortrait(who: Subject, pose: Pose = 'ready', width = 240, flip = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const k = width / 240;
  c.width = Math.round(width * dpr);
  c.height = Math.round(200 * k * dpr);
  c.className = 'portrait';
  const g = c.getContext('2d')!;
  g.scale(k * dpr, k * dpr);
  if (flip) {
    g.translate(240, 0);
    g.scale(-1, 1);
  }
  mirrored = flip;
  DRAW[who](g, pose);
  return c;
}

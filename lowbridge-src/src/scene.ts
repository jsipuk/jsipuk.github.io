// The street scene draws the session. All rules live in src/rules; this file
// advances the fixed-step clock, drains session events, positions sprites and
// plays effects only after the session reports a committed change.

import Phaser from 'phaser';
import {
  ART_SCALE,
  PALETTE,
  drawBeam,
  drawCourier,
  drawCrab,
  drawExpress,
  drawFerry,
  drawFloodLamp,
  drawGlow,
  drawParcel,
  drawPatrol,
  drawPedestrian,
  drawPerson,
  drawPigeon,
  drawPin,
  drawPorter,
  drawRoofTile,
  drawSmall,
  drawStall,
  drawTunnelRoof,
  drawVan,
} from './art.ts';
import { drawStreet } from './street-art.ts';
import type { Hud } from './hud.ts';
import type { Input } from './input.ts';
import { STEP_SECONDS, createClock, framesToSteps, resetClock } from './rules/clock.ts';
import { clamp, forward } from './rules/math.ts';
import type { Vec } from './rules/math.ts';
import { TILE } from './rules/map.ts';
import { FLOOD_LAMPS, FOOTPRINTS, LOST_SITES, PLACES } from './rules/content.ts';
import { waterEdge } from './rules/missions.ts';
import { hasFlag } from './rules/progress.ts';
import type { Session, WorldEvent } from './rules/session.ts';
import { currentStep, destinations, driving, manyPins, openGates, phoneRinging, stepPin, stepSession } from './rules/session.ts';
import { EXPRESS, VAN } from './rules/vehicle.ts';

export interface SceneDeps {
  session(): Session;
  input: Input;
  hud: Hud;
  dpr: number;
  reduceMotion(): boolean;
  /** 0 dry, 1 steady rain, 2 a downpour. */
  rain(): number;
  touch(): boolean;
  /** Session events, drained once per frame after the simulation steps. */
  onEvents(events: WorldEvent[]): void;
  onReady(scene: StreetScene): void;
  onFrame(focus: Vec): void;
}

/** CSS-pixel zoom: show about 26 tiles across and at least 14 tiles top to bottom. */
export function cssZoom(cssW: number, cssH: number): number {
  return clamp(Math.min(cssW / (26 * TILE), cssH / (14 * TILE)), 1.25, 3);
}

const LABEL_STYLE = {
  fontFamily: '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif',
  fontSize: '8px',
  fontStyle: '800',
  color: PALETTE.ink,
  backgroundColor: PALETTE.cream,
  padding: { x: 2.5, y: 0.5 },
  resolution: 6,
};

export class StreetScene extends Phaser.Scene {
  private deps!: SceneDeps;
  private clock = createClock();
  private vanImg!: Phaser.GameObjects.Image;
  private expressImg!: Phaser.GameObjects.Image;
  private patrolImg!: Phaser.GameObjects.Image;
  private beam!: Phaser.GameObjects.Image;
  private courier!: Phaser.GameObjects.Image;
  private ferryDark!: Phaser.GameObjects.Image;
  private ferryLit!: Phaser.GameObjects.Image;
  private stallsLit: Phaser.GameObjects.Image[] = [];
  private pins: Record<string, Phaser.GameObjects.Image> = {};
  private wildCrab!: Phaser.GameObjects.Image;
  private pocketCrab!: Phaser.GameObjects.Image;
  private fx!: Phaser.GameObjects.Graphics;
  private ringLabel!: Phaser.GameObjects.Text;
  private peds: { img: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text | null; phase: number; last: Vec | null }[] = [];
  private birds: Phaser.GameObjects.Image[] = [];
  private vanKey = '';
  private weather!: Phaser.GameObjects.Graphics;
  private stallGlow: Phaser.GameObjects.Image[] = [];
  private ferryGlow!: Phaser.GameObjects.Image;
  private headGlow!: Phaser.GameObjects.Image;
  private viewGlow!: Phaser.GameObjects.Image;
  private brakeGlow!: Phaser.GameObjects.Image;
  private mothGlow!: Phaser.GameObjects.Image;
  private drops: { x: number; y: number; v: number; len: number }[] = [];
  private splashes: { x: number; y: number; t: number }[] = [];
  private spray: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  private manyPin: Phaser.GameObjects.Image[] = [];
  private pocketReed!: Phaser.GameObjects.Image;
  private tunnelRoof!: Phaser.GameObjects.Image;
  private flood!: Phaser.GameObjects.Graphics;
  private lampGlow: Phaser.GameObjects.Image[] = [];
  private water = 0;
  private lastSpeed = 0;
  private shake = 0;
  private wide = 0;
  private baseZoom = 1;
  private hornAt = -1;
  private hornPos: Vec = { x: 0, y: 0 };
  private camPos: Vec | null = null;
  private stride = { phase: 0, last: null as Vec | null, idle: 0 };
  private look: Vec = { x: 0, y: 0 };
  /** Times (scene ms) when committed changes happened this session, for their animations. */
  private anim = { ferry: -1, market: -1, shutter: -1 };

  constructor() {
    super({ key: 'street' });
  }

  init(data: SceneDeps): void {
    this.deps = data;
  }

  create(): void {
    const map = this.deps.session().map;
    const add = (key: string, c: HTMLCanvasElement) => this.textures.addCanvas(key, c);
    add('street', drawStreet(map));
    add('roofs', drawRoofTile());
    add('van-cream-teal', drawVan());
    add('express', drawExpress());
    add('patrol-0', drawPatrol(0));
    add('patrol-1', drawPatrol(1));
    add('beam', drawBeam());
    add('glow', drawGlow());
    add('ferry-dark', drawFerry(false));
    add('ferry-lit', drawFerry(true));
    add('mo', drawPerson('mo_vale'));
    add('nell', drawPerson('nell_price'));
    add('crab', drawCrab());
    add('pin', drawPin());
    add('porter', drawPorter());
    add('reedling', drawSmall('reedling'));
    add('dolly', drawSmall('dolly'));
    add('barrowby', drawSmall('barrowby'));
    add('flood-lamp', drawFloodLamp());
    add('parcel', drawParcel());
    const tunnel = map.gates.find((x) => x.id === 'goods_tunnel')!.rect;
    add('tunnel', drawTunnelRoof(tunnel.w, tunnel.h));
    map.stalls.forEach((_, i) => {
      add(`stall-dark-${i}`, drawStall(false, i));
      add(`stall-lit-${i}`, drawStall(true, i));
    });

    const img = (x: number, y: number, key: string, depth: number) =>
      this.add.image(x, y, key).setScale(1 / ART_SCALE).setDepth(depth);
    // Past the edge of the job area the town carries on as rooftops, so the screen never shows a black band.
    const margin = 8 * TILE;
    const around = { x: map.region.x - margin, y: map.region.y, w: map.region.w + margin * 2, h: map.region.h + margin };
    this.add
      .tileSprite(around.x, around.y, around.w * ART_SCALE, around.h * ART_SCALE, 'roofs')
      .setOrigin(0)
      .setScale(1 / ART_SCALE)
      .setAlpha(0.8)
      .setDepth(-1);
    this.add.image(map.region.x, map.region.y, 'street').setOrigin(0).setScale(1 / ART_SCALE).setDepth(0);

    const f = map.ferry;
    this.ferryDark = img(f.x, f.y, 'ferry-dark', 1).setOrigin(0);
    this.ferryLit = img(f.x, f.y, 'ferry-lit', 1).setOrigin(0).setAlpha(0);
    map.stalls.forEach((r, i) => {
      img(r.x, r.y, `stall-dark-${i}`, 1).setOrigin(0);
      this.stallsLit.push(img(r.x, r.y, `stall-lit-${i}`, 1).setOrigin(0).setAlpha(0));
    });
    this.fx = this.add.graphics().setDepth(2);
    this.beam = img(0, 0, 'beam', 2).setOrigin(0, 0.5).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD);
    this.weather = this.add.graphics().setDepth(9);
    const light = (x: number, y: number, r: number, tint: number, alpha: number, depth = 2) =>
      this.add
        .image(x, y, 'glow')
        .setScale((r * 2) / 128)
        .setTint(tint)
        .setAlpha(alpha)
        .setDepth(depth)
        .setBlendMode(Phaser.BlendModes.ADD);
    this.stallGlow = map.stalls.map((r) => light(r.x + r.w / 2, r.y + r.h + 4, 58, 0xffc46a, 0));
    this.ferryGlow = light(f.x + f.w / 2, f.y + f.h / 2, 150, 0xffc46a, 0, 0.5);
    this.headGlow = light(0, 0, 46, 0xfff0c4, 0);
    this.viewGlow = light(PLACES.viewpoint.x, PLACES.viewpoint.y - 14, 44, 0xffa23c, 0);
    this.brakeGlow = light(0, 0, 20, 0xff3b28, 0, 2.6);
    this.mothGlow = light(0, 0, 26, 0xffc874, 0, 3.5);
    this.vanImg = img(0, 0, 'van-cream-teal', 3);
    this.expressImg = img(0, 0, 'express', 3);
    this.patrolImg = img(0, 0, 'patrol-0', 3).setVisible(false);
    img(map.people.mo_vale.x, map.people.mo_vale.y, 'mo', 3);
    img(map.people.nell_price.x, map.people.nell_price.y, 'nell', 3);
    this.wildCrab = img(map.machine.x + 9, map.machine.y + 1, 'crab', 3).setVisible(false);
    this.pocketCrab = img(0, 0, 'crab', 4).setVisible(false);
    this.pocketReed = img(0, 0, 'reedling', 4).setVisible(false);
    this.flood = this.add.graphics().setDepth(2.4);
    this.tunnelRoof = img(tunnel.x, tunnel.y, 'tunnel', 5.5).setOrigin(0);
    img(map.porter.x, map.porter.y, 'porter', 3);
    img(map.porter.x - 21, map.porter.y + 3, 'barrowby', 3).setFlipX(true);
    img(map.porter.x + 14, map.porter.y - 7, 'dolly', 3);
    for (const l of FLOOD_LAMPS) {
      img(l.at.x, l.at.y, 'flood-lamp', 2.6);
      this.lampGlow.push(light(l.at.x, l.at.y, 92, 0xffa23c, 0, 5));
    }
    for (let i = 0; i < 8; i++) this.manyPin.push(img(0, 0, 'pin', 6).setOrigin(0.5, 1).setVisible(false));
    this.courier = img(0, 0, this.courierKey(0), 4);
    // People out for the evening, and the pigeons.
    for (const p of this.deps.session().ambient.peds) {
      const name = p.name ? this.add.text(p.x, p.y, p.name.toUpperCase(), LABEL_STYLE).setOrigin(0.5).setDepth(6).setVisible(false) : null;
      this.peds.push({ img: img(p.x, p.y, this.pedKey(p.coat, 0), 3), name, phase: 0, last: null });
    }
    for (let i = 0; i < 4; i++) add(`pigeon-${i}`, drawPigeon(i));
    for (const f of this.deps.session().ambient.flocks) for (const b of f.birds) this.birds.push(img(b.x, b.y, 'pigeon-0', 2.5));
    for (const id of ['mo_vale', 'nell_price', 'shutter', 'step']) this.pins[id] = img(0, 0, 'pin', 6).setOrigin(0.5, 1).setVisible(false);

    const label = (text: string, x: number, y: number) =>
      this.add.text(x, y, text, LABEL_STYLE).setOrigin(0.5).setDepth(6);
    label("BUILDERS' YARD", 30 * TILE, 26.5 * TILE);
    label('FERRY QUAY', 10 * TILE, 2.4 * TILE);
    label('NIGHT MARKET', 54.5 * TILE, 3.6 * TILE);
    label('MO', map.people.mo_vale.x, map.people.mo_vale.y + 12);
    label('ADA', map.porter.x, map.porter.y + 13);
    label('NELL', map.people.nell_price.x, map.people.nell_price.y + 12);
    this.ringLabel = label('RING', map.phone.x, map.phone.y - 14).setDepth(7);
    label('SWITCHBOARD', 2.5 * TILE, 37.4 * TILE);
    label('POST', PLACES.postBox.x, PLACES.postBox.y + 8);

    const cam = this.cameras.main;
    cam.setBackgroundColor(PALETTE.void);
    cam.setBounds(around.x, around.y, around.w, around.h);
    this.fitCamera();
    this.scale.on('resize', () => this.fitCamera());
    this.deps.onReady(this);
  }

  private fitCamera(): void {
    const { dpr } = this.deps;
    this.baseZoom = cssZoom(this.scale.width / dpr, this.scale.height / dpr) * dpr;
    this.cameras.main.setZoom(this.baseZoom);
  }

  /** A parcel sails from the van window to the doorstep. */
  private toss(from: Vec, to: Vec): void {
    const p = this.add.image(from.x, from.y, 'parcel').setScale(1 / ART_SCALE).setDepth(5);
    const mid = 14;
    const y0 = from.y;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: this.deps.reduceMotion() ? 1 : 360,
      onUpdate: (t) => {
        const k = t.getValue() ?? 1;
        p.setPosition(from.x + (to.x - from.x) * k, y0 + (to.y - y0) * k - Math.sin(k * Math.PI) * mid).setRotation(k * 7);
      },
      onComplete: () => {
        p.setPosition(to.x, to.y).setRotation(0.2);
        this.pop('delivered', to, PALETTE.amber);
        this.tweens.add({ targets: p, alpha: 0, delay: 3500, duration: 600, onComplete: () => p.destroy() });
      },
    });
  }

  /** Doors that are still shut, and the tunnel roof, which thins out when you are under it. */
  private gates(s: Session): void {
    const open = openGates(s);
    for (const gate of s.map.gates) {
      if (gate.id === 'yard_shutter') continue;
      const r = gate.rect;
      if (open.has(gate.flag)) continue;
      if (gate.id === 'service_stair') {
        this.fx.fillStyle(0x3f5a4a, 1);
        this.fx.fillRect(r.x, r.y + 4, r.w, 8);
        this.fx.fillStyle(0x2b4034, 1);
        for (let x = r.x + 5; x < r.x + r.w; x += 7) this.fx.fillRect(x, r.y + 4, 1, 8);
        this.fx.fillStyle(0xe3b34a, 1);
        this.fx.fillRect(r.x + r.w / 2 - 1, r.y + 7, 2.4, 2.4);
      } else {
        for (const y of [r.y - 3, r.y + r.h - 5]) {
          this.fx.fillStyle(0x54463a, 1);
          this.fx.fillRect(r.x, y, r.w, 8);
          this.fx.fillStyle(0x3a3028, 1);
          for (let x = r.x + 7; x < r.x + r.w; x += 9) this.fx.fillRect(x, y, 1.2, 8);
          this.fx.fillStyle(0xe3b34a, 1);
          this.fx.fillRect(r.x + r.w / 2 - 4, y + 3, 8, 2);
        }
      }
    }
    const t = s.map.gates.find((x) => x.id === 'goods_tunnel')!.rect;
    const d = driving(s);
    const me = d ? d.state : s.player;
    const under = me.x > t.x - 6 && me.x < t.x + t.w + 6 && me.y > t.y - 22 && me.y < t.y + t.h + 22;
    const a = this.tunnelRoof.alpha + ((under ? 0.24 : 1) - this.tunnelRoof.alpha) * 0.12;
    this.tunnelRoof.setAlpha(a);
  }

  /** What the later jobs put on the street: the coin, hidden rings, doors, lamps and the river. */
  private missions(s: Session, time: number, dt: number, still: boolean): void {
    const g = this.fx;
    if (s.tail) {
      const c = s.tail;
      const spin = still ? 1 : Math.abs(Math.cos(time / (c.bolt > 0 ? 45 : 95)));
      g.fillStyle(0x000000, 0.35);
      g.fillEllipse(c.x + 1, c.y + 3, 6, 2.4);
      g.fillStyle(0xc8372d, 1);
      g.fillEllipse(c.x, c.y, 1.6 + spin * 5, 6.6);
      g.fillStyle(0xffd9c8, 0.9);
      g.fillEllipse(c.x - 0.6, c.y - 1.2, 0.5 + spin * 1.6, 1.8);
      const pulse = still ? 0.5 : 0.35 + 0.35 * Math.sin(time / 180);
      g.lineStyle(1, 0xffb347, pulse);
      g.strokeCircle(c.x, c.y, 9);
    }
    if (s.signal > 0) {
      const d = driving(s);
      const at = d ? d.state : s.player;
      // Wickwing burns brighter the nearer the ringing is.
      this.mothGlow.setPosition(at.x, at.y).setAlpha(0.25 + s.signal * 0.75).setScale((24 + s.signal * 86) / 64);
      const beat = 1500 - s.signal * 1180;
      const k = (time % beat) / beat;
      if (!still) {
        g.lineStyle(1.4, 0xffe9a8, (1 - k) * (0.2 + s.signal * 0.7));
        g.strokeCircle(at.x, at.y, 8 + k * (12 + s.signal * 34));
      }
    } else this.mothGlow.setScale(26 / 64);
    if (s.daily) {
      for (const at of manyPins(s)) {
        g.lineStyle(1.4, 0xffb347, still ? 0.7 : 0.45 + 0.3 * Math.sin(time / 240 + at.x));
        g.strokeCircle(at.x, at.y, 10);
      }
    }
    const done = hasFlag(s.progress, 'warning_circuit_lit');
    FLOOD_LAMPS.forEach((l, i) => {
      const lit = done || s.tide?.lit.includes(l.id);
      const blink = still ? 0.8 : 0.45 + 0.45 * Math.abs(Math.sin(time / 520 + i * 0.8));
      this.lampGlow[i].setAlpha(lit ? (s.tide ? blink : blink * 0.6) : 0);
      if (lit) {
        g.fillStyle(0xffc066, 1);
        g.fillCircle(l.at.x, l.at.y, 3);
      }
    });
    // The river, up over the quay.
    const want = s.tide ? s.tide.level : 0;
    this.water += (want - this.water) * Math.min(1, dt * 1.4);
    const w = this.flood;
    w.clear();
    if (this.water < 0.012) return;
    const r = s.map.region;
    const edge = waterEdge(this.water);
    const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(r.x, r.y), new Phaser.Math.Vector2(r.x + 64 * TILE, r.y)];
    const wave = (x: number, k: number) => edge + (still ? 0 : Math.sin(x * 0.045 + time / 500 + k) * 3 + Math.sin(x * 0.11 - time / 340) * 1.6);
    for (let x = 64 * TILE; x >= 0; x -= 16) pts.push(new Phaser.Math.Vector2(x, wave(x, 0)));
    w.fillStyle(0x1a5468, 0.62);
    w.fillPoints(pts, true);
    w.lineStyle(2.2, 0xd6eef5, 0.62);
    w.beginPath();
    for (let x = 0; x <= 64 * TILE; x += 16) (x ? w.lineTo(x, wave(x, 0)) : w.moveTo(x, wave(x, 0)));
    w.strokePath();
    w.lineStyle(1, 0xbfe3ee, 0.3);
    for (let band = 1; band < 5; band++) {
      const y = edge - band * 13;
      if (y < 0) break;
      w.beginPath();
      for (let x = 0; x <= 64 * TILE; x += 24) (x ? w.lineTo(x, y + (still ? 0 : Math.sin(x * 0.05 + time / 600 + band) * 3)) : w.moveTo(x, y));
      w.strokePath();
    }
  }

  /** Headlight pool, brake lights and tyre spray for whatever the courier is driving. */
  private drive(v: { x: number; y: number; heading: number; speed: number } | null, halfLength: number, dt: number, still: boolean): void {
    if (!v) {
      this.headGlow.setAlpha(0);
      this.brakeGlow.setAlpha(0);
      this.lastSpeed = 0;
      this.spray.length = 0;
      return;
    }
    const f = forward(v.heading);
    const r = { x: -f.y, y: f.x };
    this.headGlow.setPosition(v.x + f.x * (halfLength + 34), v.y + f.y * (halfLength + 34)).setAlpha(0.34);
    const slowing = Math.abs(v.speed) < Math.abs(this.lastSpeed) - 0.6 || v.speed < -2;
    this.lastSpeed = v.speed;
    this.brakeGlow.setPosition(v.x - f.x * (halfLength + 3), v.y - f.y * (halfLength + 3)).setAlpha(slowing ? 0.95 : 0.4);
    if (!still && Math.abs(v.speed) > 55 && this.spray.length < 60) {
      for (const side of [-1, 1]) {
        this.spray.push({
          x: v.x - f.x * halfLength * 0.8 + r.x * side * 7,
          y: v.y - f.y * halfLength * 0.8 + r.y * side * 7,
          vx: r.x * side * (10 + Math.random() * 18) - f.x * 14,
          vy: r.y * side * (10 + Math.random() * 18) - f.y * 14,
          t: 0.4,
        });
      }
    }
    for (const p of this.spray) {
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.fx.fillStyle(0xcfe2ee, Math.max(0, p.t) * 0.9);
      this.fx.fillCircle(p.x, p.y, 0.8 + (0.4 - p.t) * 2.2);
    }
    this.spray = this.spray.filter((p) => p.t > 0);
  }

  /** Rain falling through the view, and the rings it leaves on the ground. */
  private rainfall(viewW: number, viewH: number, dt: number, still: boolean, falling: boolean): void {
    const g = this.weather;
    g.clear();
    const level = this.deps.rain();
    if (still || level <= 0) return;
    const cam = this.cameras.main;
    const left = cam.midPoint.x - viewW * 0.6;
    const top = cam.midPoint.y - viewH * 0.6;
    const w = viewW * 1.2;
    const h = viewH * 1.2;
    const want = Math.round(80 * level);
    while (this.drops.length < want) this.drops.push({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.7, len: 5 + Math.random() * 7 });
    this.drops.length = want;
    const step = falling ? Math.min(dt, 0.05) : 0;
    g.lineStyle(0.5, 0xc4dcec, 0.2 + 0.12 * level);
    for (const p of this.drops) {
      p.y += p.v * step * (1.4 + level * 0.5);
      p.x -= p.v * step * 0.16;
      if (p.y > 1) {
        p.y -= 1;
        p.x = Math.random();
        if (this.splashes.length < 40) this.splashes.push({ x: left + Math.random() * w, y: top + Math.random() * h, t: 0 });
      }
      if (p.x < 0) p.x += 1;
      const x = left + p.x * w;
      const y = top + p.y * h;
      g.lineBetween(x, y, x - p.len * 0.14, y + p.len);
    }
    for (const sp of this.splashes) {
      sp.t += step * 3;
      g.lineStyle(0.5, 0xd8eaf5, 0.4 * (1 - sp.t));
      g.strokeEllipse(sp.x, sp.y, 1.5 + sp.t * 6, 1 + sp.t * 3.4);
    }
    this.splashes = this.splashes.filter((sp) => sp.t < 1);
  }

  /** Texture for one walk frame in the saved jacket and hat, drawn the first time it is needed. */
  private courierKey(frame: number): string {
    const { jacket, hat } = this.deps.session().progress.style;
    const key = `courier-${jacket}-${hat}-${frame}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawCourier(jacket, frame, hat));
    return key;
  }

  private pedKey(coat: string, frame: number): string {
    const key = `ped-${coat}-${frame}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawPedestrian(coat, frame));
    return key;
  }

  /** The van in its saved paint. */
  private paintVan(): void {
    const { vanBody, vanStripe } = this.deps.session().progress.style;
    const key = `van-${vanBody}-${vanStripe}`;
    if (key === this.vanKey) return;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawVan(vanBody, vanStripe));
    this.vanImg.setTexture(key);
    this.vanKey = key;
  }

  /** Walk cycle from distance covered: left foot, together, right foot, together. */
  private courierFrame(p: Vec, dt: number): number {
    const st = this.stride;
    const moved = st.last ? Math.hypot(p.x - st.last.x, p.y - st.last.y) : 0;
    st.last = { x: p.x, y: p.y };
    if (moved > 0.05) {
      st.idle = 0;
      st.phase = (st.phase + moved / 6) % 4;
    } else {
      st.idle += dt;
      if (st.idle > 0.12) st.phase = 0;
    }
    if (st.idle > 0.12 && moved <= 0.05) return 0;
    return [1, 0, 2, 0][Math.floor(st.phase)];
  }

  /** Forget time that passed while paused, hidden or in a menu. */
  resetTime(): void {
    resetClock(this.clock);
  }

  /** Small floating word over the street, e.g. "bump". */
  pop(text: string, at: Vec, colour: string = PALETTE.cream): void {
    const t = this.add
      .text(at.x, at.y - 10, text, { ...LABEL_STYLE, color: colour, backgroundColor: 'rgba(17,32,31,0.85)' })
      .setOrigin(0.5)
      .setDepth(8);
    const still = this.deps.reduceMotion();
    this.tweens.add({
      targets: t,
      y: still ? t.y : t.y - 12,
      alpha: 0,
      delay: still ? 700 : 300,
      duration: still ? 300 : 900,
      onComplete: () => t.destroy(),
    });
  }

  /** Effects that follow committed changes. */
  private react(events: WorldEvent[]): void {
    const now = this.time.now;
    for (const e of events) {
      if (e.type === 'bump') {
        this.pop('bump', e.at);
        this.shake = Math.min(1, e.strength / 90);
      }
      if (e.type === 'delivered') {
        if (e.recipient === 'mo_vale') this.anim.ferry = now;
        else this.anim.market = now;
      }
      if (e.type === 'shutter_opened') this.anim.shutter = now;
      if (e.type === 'recruited') this.pop('Clatterjack joined', { x: this.deps.session().player.x, y: this.deps.session().player.y }, PALETTE.amber);
      if (e.type === 'ped_bump') this.pop('oof!', e.at);
      if (e.type === 'horn') {
        this.hornAt = now;
        this.hornPos = { ...e.at };
      }
      if (e.type === 'drop') this.toss(e.from, e.at);
      if (e.type === 'lamp') this.pop('Lit!', FLOOD_LAMPS.find((l) => l.id === e.id)!.at, PALETTE.amber);
      if (e.type === 'glass') this.pop(e.left ? 'tinkle' : 'crash', e.at);
      if (e.type === 'pigeons' && e.count >= 4) this.pop('flap flap', e.at);
    }
  }

  update(time: number, deltaMs: number): void {
    const s = this.deps.session();
    const dt = deltaMs / 1000;

    if (s.mode === 'world') {
      const steps = framesToSteps(this.clock, dt);
      for (let i = 0; i < steps && s.mode === 'world'; i++) stepSession(s, this.deps.input.read(), STEP_SECONDS);
    } else {
      resetClock(this.clock);
    }
    if (s.outbox.length) {
      const events = s.outbox.splice(0);
      this.react(events);
      this.deps.onEvents(events);
    }

    const still = this.deps.reduceMotion();
    const prog = s.progress;
    const map = s.map;

    // Vehicles.
    this.paintVan();
    const d = driving(s);
    this.vanImg.setPosition(s.van.x, s.van.y).setRotation(s.van.heading);
    this.expressImg.setPosition(s.express.x, s.express.y).setRotation(s.express.heading);
    if (d) {
      const f = forward(d.state.heading);
      const nose = (d.spec === VAN ? VAN : EXPRESS).halfLength - 1;
      this.beam.setVisible(true).setPosition(d.state.x + f.x * nose, d.state.y + f.y * nose).setRotation(d.state.heading);
    } else {
      this.beam.setVisible(false);
    }
    if (s.pursuit) {
      const c = s.pursuit.car;
      const flash = Math.floor(time / (still ? 600 : 250)) % 2;
      this.patrolImg.setVisible(true).setTexture(`patrol-${flash}`).setPosition(c.x, c.y).setRotation(c.heading);
    } else {
      this.patrolImg.setVisible(false);
    }

    // Courier, with Wickwing's glow and Clatterjack once recruited.
    const onFoot = s.locomotion === 'foot';
    if (!onFoot) this.stride.last = null;
    this.courier
      .setTexture(this.courierKey(onFoot ? this.courierFrame(s.player, dt) : 0))
      .setVisible(onFoot)
      .setPosition(s.player.x, s.player.y)
      .setRotation(s.player.facing);
    const recruited = prog.roster.includes('clatterjack');
    const behind = { x: s.player.x - Math.cos(s.player.facing) * 9, y: s.player.y - Math.sin(s.player.facing) * 9 };
    this.pocketCrab.setVisible(onFoot && prog.team.includes('clatterjack')).setPosition(behind.x + 4, behind.y + 3);
    const hopping = this.stride.idle < 0.12 && !still ? Math.abs(Math.sin(time / 110)) * 2.4 : 0;
    this.pocketReed
      .setVisible(onFoot && prog.team.includes('reedling'))
      .setPosition(behind.x - 5, behind.y - 4 - hopping)
      .setRotation(s.player.facing);

    // Street state from saved flags, animated when it changed this session.
    const ferryOn = hasFlag(prog, 'ferry_running');
    const ferryAlpha = !ferryOn ? 0 : this.anim.ferry < 0 ? 1 : clamp((time - this.anim.ferry) / 1500, 0, 1);
    this.ferryLit.setAlpha(ferryAlpha);
    const bob = ferryOn && !still ? Math.sin(time / 700) * 1.2 : 0;
    this.ferryLit.setY(map.ferry.y + bob);
    this.ferryDark.setY(map.ferry.y + bob);
    const marketOn = hasFlag(prog, 'market_lit');
    this.stallsLit.forEach((st, i) => {
      const a = !marketOn ? 0 : this.anim.market < 0 ? 1 : clamp((time - this.anim.market - i * 450) / 400, 0, 1);
      st.setAlpha(a);
    });

    this.fx.clear();
    // Ferry lights on the water, and a soft glow over lit stalls.
    this.ferryGlow.setAlpha(0.42 * ferryAlpha).setY(map.ferry.y + map.ferry.h / 2 + bob);
    this.stallGlow.forEach((l, i) => l.setAlpha(marketOn ? this.stallsLit[i].alpha * (still ? 0.6 : 0.56 + 0.05 * Math.sin(time / 210 + i * 2)) : 0));

    // The yard shutter: corrugated and shut, or rolled up once Clatterjack lifts it.
    const sh = map.shutter.rect;
    const open = hasFlag(prog, 'yard_shutter_open');
    const lift = !open ? 0 : this.anim.shutter < 0 ? 1 : clamp((time - this.anim.shutter) / 1200, 0, 1);
    const h = sh.h * (1 - lift) + 3 * lift;
    this.fx.fillStyle(0x8a8f86, 1);
    this.fx.fillRect(sh.x, sh.y, sh.w, h);
    this.fx.fillStyle(0x5c635d, 1);
    for (let x = sh.x + 2; x < sh.x + sh.w; x += 4) this.fx.fillRect(x, sh.y, 1, h);
    if (!open) {
      this.fx.fillStyle(0xf2c94c, 1);
      for (let x = sh.x; x < sh.x + sh.w; x += 8) this.fx.fillRect(x, sh.y + sh.h - 3, 4, 3);
    }

    this.gates(s);
    this.missions(s, time, dt, still);

    // Coins creeping uphill into the ticket machine while the crab lives there.
    const m = map.machine;
    if (!recruited) {
      for (let i = 0; i < 3; i++) {
        const t = still ? 0.3 + i * 0.25 : ((time / 900 + i / 3) % 1);
        this.fx.fillStyle(0xe8c25a, 1 - t * 0.6);
        this.fx.fillCircle(m.x + 9 - t * 9, m.y + 6 - t * 5, 1.1);
      }
    }
    const crabOut = hasFlag(prog, 'machine_noticed') && !recruited && s.mode !== 'encounter';
    const scuttle = still ? 0 : Math.sin(time / 260) * 2.5;
    this.wildCrab.setVisible(crabOut).setPosition(m.x + 11 + scuttle, m.y + 2);

    // Wickwing's glow beside the courier on foot.
    if (onFoot) {
      const a = still ? 0.8 : time / 500;
      this.fx.fillStyle(0xffe9a8, 0.9);
      this.fx.fillCircle(s.player.x + Math.cos(a) * 7, s.player.y + Math.sin(a) * 7 - 2, 1.4);
      this.mothGlow.setPosition(s.player.x + Math.cos(a) * 7, s.player.y + Math.sin(a) * 7 - 2).setAlpha(0.5);
    } else {
      this.mothGlow.setAlpha(0);
    }
    this.drive(d?.state ?? null, d?.spec.halfLength ?? 0, dt, still);

    // People: walk frames from distance covered; locals' names show when you're close.
    const me = d ? { x: d.state.x, y: d.state.y } : s.player;
    s.ambient.peds.forEach((p, i) => {
      const v = this.peds[i];
      const moved = v.last ? Math.hypot(p.x - v.last.x, p.y - v.last.y) : 0;
      v.last = { x: p.x, y: p.y };
      v.phase = (v.phase + moved / 5) % 2;
      const frame = p.state === 'stumble' ? 2 : moved > 0.02 ? Math.floor(v.phase) : 0;
      const wobble = p.state === 'stumble' && !still ? Math.sin(time / 40) * 0.25 : 0;
      v.img.setTexture(this.pedKey(p.coat, frame)).setPosition(p.x, p.y).setRotation(p.heading + wobble);
      if (v.name) {
        const near = Math.hypot(p.x - me.x, p.y - me.y) < 70;
        v.name.setVisible(near).setPosition(p.x, p.y - 11);
      }
    });
    // Pigeons: pecking on the ground, flapping when they scatter.
    let bi = 0;
    for (const f of s.ambient.flocks) {
      for (const [j, b] of f.birds.entries()) {
        const bird = this.birds[bi++];
        if (b.state === 'gone') {
          bird.setVisible(false);
          continue;
        }
        const up = b.state === 'flying' || b.state === 'landing';
        const frame = up ? 2 + (still ? 0 : Math.floor(time / 90 + j) % 2) : still ? 0 : (Math.floor(time / 400 + j * 1.7) % 5 === 0 ? 1 : 0);
        const rot = up ? Math.atan2(b.vy, b.vx) : j * 1.1;
        bird
          .setVisible(true)
          .setTexture(`pigeon-${frame}`)
          .setPosition(b.x, b.y)
          .setRotation(rot)
          .setDepth(up ? 5 : 2.5)
          .setScale((up ? 1.25 : 1) / ART_SCALE);
      }
    }
    // A horn blast ripples out from the van.
    if (this.hornAt >= 0 && time - this.hornAt < 500) {
      const k = (time - this.hornAt) / 500;
      this.fx.lineStyle(1.5, 0xfff1bf, (1 - k) * 0.6);
      this.fx.strokeCircle(this.hornPos.x, this.hornPos.y, 10 + k * (still ? 20 : 60));
    }

    // The payphone flashes while it rings: Mo's first call, or a wrong number later on.
    const ringing = phoneRinging(s) && s.mode !== 'paused';
    this.ringLabel.setVisible(ringing);
    if (ringing) {
      const on = Math.floor(time / 500) % 2 === 0;
      const ph = map.phone;
      if (still) {
        this.fx.lineStyle(2, 0xffb347, on ? 0.95 : 0.35);
        this.fx.strokeCircle(ph.x, ph.y, 12);
      } else {
        for (const offset of [0, 600]) {
          const phase = ((time + offset) % 1200) / 1200;
          this.fx.lineStyle(1.5, 0xffb347, (1 - phase) * 0.9);
          this.fx.strokeCircle(ph.x, ph.y, 8 + phase * 22);
        }
      }
      this.ringLabel.setAlpha(still || on ? 1 : 0.55);
    }

    // Shift one: wet footprints along the quay while you follow them.
    const step = currentStep(s);
    if (step?.id === 'rubbing') {
      this.fx.fillStyle(0x5d8f9a, 0.85);
      for (const [i, f] of FOOTPRINTS.entries()) {
        this.fx.fillEllipse(f.x, f.y + (i % 2 ? 2 : -2), 3, 2);
      }
    }
    // The heap of small change on the service stair, shuffling uphill.
    if (step?.id === 'coin_heap') {
      for (let i = 0; i < 26; i++) {
        const t = still ? 0 : (time / 2600 + i * 0.137) % 1;
        const x = PLACES.stairFoot.x - 13 + ((i * 7.7) % 26);
        const y = PLACES.stairFoot.y + 4 - ((i * 5.3) % 15) - t * 5;
        this.fx.fillStyle(i % 5 === 0 ? 0xc8372d : i % 3 ? 0xd9a62e : 0xb9c2c4, 0.95 - t * 0.3);
        this.fx.fillEllipse(x, y, 3.2, 2.4);
      }
    }
    // A lost thing waiting at its marked site.
    const q = prog.quick.active;
    if (q?.job === 'lost_property' && q.step === 0) {
      const site = LOST_SITES.find((x) => x.id === q.site)!;
      this.fx.fillStyle(0xd6b06b, 1);
      this.fx.fillRect(site.at.x - 3, site.at.y - 2, 6, 4);
    }
    // The riverside warning lamp, once the line is fixed.
    const lampLit = hasFlag(prog, 'warning_lamp_lit');
    if (lampLit) {
      const blink = still ? 1 : 0.55 + 0.45 * Math.abs(Math.sin(time / 400));
      this.fx.fillStyle(0xffb347, blink);
      this.fx.fillCircle(PLACES.viewpoint.x, PLACES.viewpoint.y - 14, 2.4);
      this.viewGlow.setAlpha(0.5 * blink);
    }
    // Reedlings along the mud, ringing in turn once you have watched them.
    const watching = s.prompts[0]?.kind === 'cutscene' || s.prompts[0]?.kind === 'close_choice';
    if (watching || prog.sightings.includes('reedling')) {
      for (let i = 0; i < 6; i++) {
        const x = PLACES.viewpoint.x - 75 + i * 30;
        const y = 12 + (i % 2) * 5;
        const lit = still ? i % 3 === 0 : Math.floor(time / 330) % 6 === i;
        this.fx.fillStyle(0x7fa57a, 1);
        this.fx.fillEllipse(x, y, 5, 3.5);
        if (lit) {
          this.fx.fillStyle(0xfff1bf, 0.9);
          this.fx.fillCircle(x, y - 2, 1.6);
          this.fx.lineStyle(1, 0xfff1bf, 0.5);
          this.fx.strokeCircle(x, y, 7);
        }
      }
    }

    // Pins: who can take the battery, the shutter once you can lift it, and the current step.
    const hop = still ? 0 : Math.abs(Math.sin(time / 300)) * 3;
    const targets = new Set<string>(destinations(s));
    if (prog.team.includes('clatterjack') && !open) targets.add('shutter');
    const stepAt = stepPin(s);
    if (stepAt) targets.add('step');
    for (const [id, pin] of Object.entries(this.pins)) {
      const at =
        id === 'shutter'
          ? { x: sh.x + sh.w / 2, y: sh.y }
          : id === 'step'
            ? (stepAt ?? { x: 0, y: 0 })
            : map.people[id as 'mo_vale' | 'nell_price'];
      pin.setVisible(targets.has(id)).setPosition(at.x, at.y - 8 - hop);
    }
    const many = manyPins(s);
    this.manyPin.forEach((pin, i) => {
      const at = many[i];
      pin.setVisible(!!at);
      if (at) pin.setPosition(at.x, at.y - 6 - (still ? 0 : Math.abs(Math.sin(time / 300 + i)) * 3));
    });

    // Camera: north-up, centred on the courier, leaning ahead of a moving vehicle.
    const focus: Vec = d ? { x: d.state.x, y: d.state.y } : { x: s.player.x, y: s.player.y };
    const cam = this.cameras.main;
    const viewW = cam.width / cam.zoom;
    const viewH = cam.height / cam.zoom;
    const fwd = d ? forward(d.state.heading) : { x: 0, y: 0 };
    const target = d
      ? {
          x: clamp(fwd.x * d.state.speed * 0.6, -viewW * 0.28, viewW * 0.28),
          y: clamp(fwd.y * d.state.speed * 0.6, -viewH * 0.28, viewH * 0.28),
        }
      : { x: 0, y: 0 };
    const k = s.mode === 'world' ? 1 - Math.exp(-Math.min(dt, 0.1) * 2.5) : 0;
    this.look.x += (target.x - this.look.x) * k;
    this.look.y += (target.y - this.look.y) * k;
    const want = { x: focus.x + this.look.x, y: focus.y + this.look.y };
    if (!this.camPos) this.camPos = { ...want };
    const follow = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    this.camPos.x += (want.x - this.camPos.x) * follow;
    this.camPos.y += (want.y - this.camPos.y) * follow;
    // Ease back at speed so the next junction shows sooner; a knock jolts the picture once.
    const fast = d && !still ? clamp((Math.abs(d.state.speed) - 60) / 90, 0, 1) : 0;
    this.wide += (fast - this.wide) * (1 - Math.exp(-Math.min(dt, 0.1) * 1.6));
    cam.setZoom(this.baseZoom * (1 - this.wide * 0.14));
    this.shake = Math.max(0, this.shake - dt * 4);
    const jolt = still ? 0 : this.shake * 2.2;
    cam.centerOn(this.camPos.x + Math.sin(time * 0.09) * jolt, this.camPos.y + Math.cos(time * 0.11) * jolt);
    this.rainfall(viewW, viewH, dt, still, s.mode !== 'paused');

    this.deps.hud.render(s, focus, this.deps.touch());
    this.deps.onFrame(focus);
  }
}

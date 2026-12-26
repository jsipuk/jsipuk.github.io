// Keyboard and touch both become one RawInput snapshot. Held state is dropped
// on any interruption, and a key still physically held afterwards must be
// pressed again before it counts.

import type { RawInput, SteeringPreset } from './rules/controls.ts';
import { clamp } from './rules/math.ts';

export interface InputHandlers {
  onInteract(): void;
  /** The van's horn (H, or the Horn button while driving). */
  onHorn(): void;
  onPauseToggle(): void;
  onPreset(preset: SteeringPreset): void;
  onMuteToggle(): void;
  /** The pad is a steering wheel just now: left and right only. */
  sideways(): boolean;
  /** Any press: used to unlock audio. */
  onGesture(): void;
  onTouchSeen(): void;
  /** False while the pause sheet is open, so its form controls get the keys. */
  worldKeysActive(): boolean;
}

export interface Input {
  read(): RawInput;
  clear(): void;
}

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  brake: ['Space'],
  go: ['ShiftLeft', 'ShiftRight'],
  boost: ['KeyB'],
};
const HELD_KEYS = new Set(Object.values(KEYS).flat());
const PAD_TRAVEL = 52;
/** Steering-wheel pad: nearest its centre may sit to the screen's edge, so there's always room to slide outwards. */
const EDGE = 44;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function createInput(h: InputHandlers): Input {
  const held = new Set<string>();
  const any = (codes: string[]) => codes.some((c) => held.has(c));

  // ---------------------------------------------------------- keyboard
  window.addEventListener('keydown', (e) => {
    h.onGesture();
    const target = e.target as HTMLElement | null;
    const onControl = !!target?.closest?.('.sheet, .dialogue, .shop, .contest, .echo, .title');
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) h.onPauseToggle();
      return;
    }
    if (!h.worldKeysActive()) return;
    // A focused prompt button handles Enter, Space, Tab and arrows itself; E still acts.
    if (onControl && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow'))) return;
    if (HELD_KEYS.has(e.code)) {
      e.preventDefault();
      // A repeat for a key we are not tracking means it was held through an interruption.
      if (e.repeat && !held.has(e.code)) return;
      held.add(e.code);
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Enter') {
      e.preventDefault();
      h.onInteract();
    } else if (e.code === 'KeyH') h.onHorn();
    else if (e.code === 'Digit1') h.onPreset('steer');
    else if (e.code === 'Digit2') h.onPreset('hybrid');
    else if (e.code === 'Digit3') h.onPreset('pad');
    else if (e.code === 'KeyM') h.onMuteToggle();
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
  });

  // ------------------------------------------------------------- touch
  window.addEventListener(
    'pointerdown',
    (e) => {
      h.onGesture();
      if (e.pointerType === 'touch') h.onTouchSeen();
    },
    { capture: true, passive: true },
  );

  const zone = $('pad-zone');
  const base = $('pad-base');
  const knob = $('pad-knob');
  let padPointer: number | null = null;
  let origin = { x: 0, y: 0 };
  let pad = { x: 0, y: 0 };

  const resetPad = () => {
    padPointer = null;
    pad = { x: 0, y: 0 };
    base.style.transform = '';
    knob.style.transform = '';
    base.classList.remove('active');
  };
  const placeBase = () => {
    base.style.transform = '';
    const br = base.getBoundingClientRect();
    base.style.transform = `translate(${origin.x - (br.left + br.width / 2)}px, ${origin.y - (br.top + br.height / 2)}px)`;
  };
  const movePad = (e: PointerEvent) => {
    if (h.sideways()) {
      let dx = e.clientX - origin.x;
      // Slide past the end and the pad comes along, so steering back the other way answers at once.
      if (Math.abs(dx) > PAD_TRAVEL + 6) {
        origin.x = e.clientX - Math.sign(dx) * PAD_TRAVEL;
        dx = Math.sign(dx) * PAD_TRAVEL;
        placeBase();
      }
      const x = clamp(dx, -PAD_TRAVEL, PAD_TRAVEL);
      knob.style.transform = `translateX(${x}px)`;
      pad = { x: x / PAD_TRAVEL, y: 0 };
      return;
    }
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const len = Math.hypot(dx, dy);
    const k = len > PAD_TRAVEL ? PAD_TRAVEL / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    pad = { x: (dx * k) / PAD_TRAVEL, y: (dy * k) / PAD_TRAVEL };
  };
  zone.addEventListener('pointerdown', (e) => {
    if (padPointer !== null) return;
    e.preventDefault();
    padPointer = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    // The pad re-centres under the thumb, kept inside its zone.
    const zr = zone.getBoundingClientRect();
    const br = base.getBoundingClientRect();
    const wide = h.sideways() ? EDGE : br.width / 2;
    const tall = br.height / 2;
    origin = { x: clamp(e.clientX, zr.left + wide, zr.right - wide), y: clamp(e.clientY, zr.top + tall, zr.bottom - tall) };
    placeBase();
    base.classList.add('active');
    movePad(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId === padPointer) movePad(e);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    zone.addEventListener(type, (e) => {
      if (e.pointerId === padPointer) resetPad();
    });
  }

  const holdButton = (el: HTMLElement) => {
    const pointers = new Set<number>();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.add(e.pointerId);
      el.classList.add('pressed');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      el.addEventListener(type, (e) => {
        pointers.delete(e.pointerId);
        el.classList.toggle('pressed', pointers.size > 0);
      });
    }
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return {
      held: () => pointers.size > 0,
      clear: () => {
        pointers.clear();
        el.classList.remove('pressed');
      },
    };
  };
  const go = holdButton($('go-btn'));
  const brake = holdButton($('brake-btn'));
  const boost = holdButton($('boost-btn'));

  // One tap, one action. A tap can open a card, and the click that follows it would land
  // on whatever button has just appeared under the finger. Swallow that click.
  let lastTapAt = -1e9;
  window.addEventListener(
    'click',
    (e) => {
      if (performance.now() - lastTapAt > 450 || e.detail === 0) return;
      if ((e.target as HTMLElement | null)?.closest?.('.hud-btn')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  const tapButton = (el: HTMLElement, fn: () => void) => {
    let lastPointerTap = 0;
    el.addEventListener('touchend', (e) => e.cancelable && e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('pressed');
    });
    el.addEventListener('pointerup', (e) => {
      el.classList.remove('pressed');
      const r = el.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        lastPointerTap = performance.now();
        lastTapAt = lastPointerTap;
        fn();
      }
    });
    el.addEventListener('pointercancel', () => el.classList.remove('pressed'));
    // Screen readers and switch access arrive as plain clicks.
    el.addEventListener('click', () => {
      if (performance.now() - lastPointerTap > 700) fn();
    });
  };
  tapButton($('act-btn'), () => h.onInteract());
  tapButton($('horn-btn'), () => h.onHorn());
  tapButton($('pause-btn'), () => h.onPauseToggle());

  return {
    read(): RawInput {
      let padX = pad.x;
      let padY = pad.y;
      if (padPointer === null) {
        const kx = Number(any(KEYS.right)) - Number(any(KEYS.left));
        const ky = Number(any(KEYS.down)) - Number(any(KEYS.up));
        const len = Math.hypot(kx, ky);
        padX = len ? kx / len : 0;
        padY = len ? ky / len : 0;
      }
      return {
        padX,
        padY,
        goButton: go.held() || any(KEYS.go) ? 1 : 0,
        brake: brake.held() || any(KEYS.brake),
        boost: boost.held() || any(KEYS.boost),
        keyUp: any(KEYS.up),
        keyDown: any(KEYS.down),
      };
    },
    clear() {
      held.clear();
      resetPad();
      go.clear();
      brake.clear();
      boost.clear();
    },
  };
}

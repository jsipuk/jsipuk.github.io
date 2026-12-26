// Per-device preferences. Browser storage can be missing or
// throw (private mode, blocked site data), so every access is guarded and the
// game runs without it. Story progress is saved in IndexedDB (src/rules/save.ts).

import type { SteeringPreset } from './rules/controls.ts';
import { DEFAULT_PRESET, isPreset } from './rules/controls.ts';
import { DEFAULT_JACKET, JACKETS } from './art.ts';

// v2: steering D arrived. Choices made between the older two aren't carried over.
const SETTINGS_KEY = 'lowbridge.settings.v2';

/** Which thumb gets the pad. The buttons take the other side. */
export type PadSide = 'left' | 'right';

export interface Settings {
  preset: SteeringPreset;
  side: PadSide;
  muted: boolean;
  music: boolean;
  /** null follows the system setting. */
  reduceMotion: boolean | null;
  jacket: string;
  /** First-time control hints still to show: 0 walking, 1 driving, 2 done. */
  tips: number;
  /** The last game put away with "New game". Its backup copy stays put away. */
  forgetSlot: string;
}

const DEFAULTS: Settings = { preset: DEFAULT_PRESET, side: 'right', muted: false, music: true, reduceMotion: null, jacket: DEFAULT_JACKET, tips: 0, forgetSlot: '' };

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Preferences are a convenience; the session carries on without them.
  }
}

/** Accept only what each setting allows; anything else falls back to the default. */
export function cleanSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  return {
    preset: isPreset(s.preset) ? s.preset : DEFAULTS.preset,
    side: s.side === 'left' || s.side === 'right' ? s.side : DEFAULTS.side,
    muted: s.muted === true,
    music: s.music !== false,
    reduceMotion: typeof s.reduceMotion === 'boolean' ? s.reduceMotion : null,
    jacket: JACKETS.some((j) => j.id === s.jacket) ? (s.jacket as string) : DEFAULTS.jacket,
    tips: typeof s.tips === 'number' ? s.tips : 0,
    forgetSlot: typeof s.forgetSlot === 'string' ? s.forgetSlot : '',
  };
}

export const loadSettings = (): Settings => cleanSettings(read(SETTINGS_KEY));
/** False on a first visit, and after the browser has cleared this site's storage. */
export const hasSettings = (): boolean => read(SETTINGS_KEY) !== null;

export const saveSettings = (s: Settings): void => write(SETTINGS_KEY, s);

export function systemPrefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

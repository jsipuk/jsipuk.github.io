import { DEFAULT_TIMEZONE, isValidDate, isValidTimezone } from './dates';

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  timezone: string;
  theme: Theme;
  /** Preferred reminder, for setup instructions only. Changing it does not change any OS reminder. */
  reminderTime: string;
  /** 0 = Monday … 6 = Sunday. */
  reminderDays: number[];
  baselineStartDate: string | null;
  lastExportAt: string | null;
  installTipDismissed: boolean;
  detailsOpen: boolean;
  storagePersisted: boolean | null;
}

export const DEFAULT_SETTINGS: Settings = {
  timezone: DEFAULT_TIMEZONE,
  theme: 'system',
  reminderTime: '17:25',
  reminderDays: [0, 1, 2, 3, 4],
  baselineStartDate: null,
  lastExportAt: null,
  installTipDismissed: false,
  detailsOpen: false,
  storagePersisted: null,
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Merge unknown input onto defaults, keeping only valid values. */
export function sanitiseSettings(raw: unknown): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS, reminderDays: [...DEFAULT_SETTINGS.reminderDays] };
  if (typeof raw !== 'object' || raw === null) return s;
  const r = raw as Record<string, unknown>;
  if (typeof r.timezone === 'string' && r.timezone.length <= 64 && isValidTimezone(r.timezone)) s.timezone = r.timezone;
  if (r.theme === 'light' || r.theme === 'dark' || r.theme === 'system') s.theme = r.theme;
  if (typeof r.reminderTime === 'string' && TIME_RE.test(r.reminderTime)) s.reminderTime = r.reminderTime;
  if (Array.isArray(r.reminderDays)) {
    const days = r.reminderDays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6);
    s.reminderDays = Array.from(new Set(days)).sort();
  }
  if (r.baselineStartDate === null || isValidDate(r.baselineStartDate)) s.baselineStartDate = (r.baselineStartDate as string | null) ?? null;
  if (typeof r.lastExportAt === 'string' && !Number.isNaN(Date.parse(r.lastExportAt))) s.lastExportAt = r.lastExportAt;
  if (typeof r.installTipDismissed === 'boolean') s.installTipDismissed = r.installTipDismissed;
  if (typeof r.detailsOpen === 'boolean') s.detailsOpen = r.detailsOpen;
  if (typeof r.storagePersisted === 'boolean') s.storagePersisted = r.storagePersisted;
  return s;
}

export function isValidTime(t: string): boolean {
  return TIME_RE.test(t);
}

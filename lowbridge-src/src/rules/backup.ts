// Two copies of a save, and which one to trust. iPhone browsers clear a site's
// storage after about a week without a visit, so a returning player can find an
// empty local save while an older, better copy survives elsewhere.

import type { Progress } from './progress.ts';
import type { SaveEnvelope } from './save.ts';

/** Roughly how much would be lost if this progress vanished. Zero for an untouched new game. */
export function progressWeight(p: Progress): number {
  const story = p.story.stage === 'offered' ? 0 : p.story.stage === 'carrying' ? 1 : 10;
  const free = Object.values(p.stats).reduce((a, b) => a + b, 0) > 0 ? 1 : 0;
  return story + p.shift.done.length * 10 + (p.roster.length - 1) * 5 + p.quick.runs * 2 + p.chatted.length + free;
}

export type Pick = 'local' | 'backup' | 'none';

/**
 * The same game: the later revision wins. Two different games: keep the local one, unless
 * it has barely started and the backup would lose real progress.
 */
export function pickSave(local: SaveEnvelope | null, backup: SaveEnvelope | null): Pick {
  if (!local && !backup) return 'none';
  if (!backup) return 'local';
  if (!local) return 'backup';
  if (local.slot && local.slot === backup.slot) return backup.revision > local.revision ? 'backup' : 'local';
  const mine = progressWeight(local.progress);
  const theirs = progressWeight(backup.progress);
  return mine < 10 && theirs > mine ? 'backup' : 'local';
}

export interface BackupTarget {
  put(envelope: SaveEnvelope): Promise<void>;
}

/**
 * Copies saves to a second place without ever holding up play: soon after real progress,
 * and at most once a minute for position-only checkpoints. Failures are quiet and retried
 * with the next save.
 */
export class BackupMirror {
  lastError = '';
  copies = 0;
  private target: BackupTarget;
  private pending: SaveEnvelope | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastAt = 0;
  private lastProgress = '';
  private now: () => number;
  private soonMs: number;
  private idleMs: number;

  constructor(target: BackupTarget, opts: { now?: () => number; soonMs?: number; idleMs?: number } = {}) {
    this.target = target;
    this.now = opts.now ?? (() => Date.now());
    this.soonMs = opts.soonMs ?? 1500;
    this.idleMs = opts.idleMs ?? 60_000;
  }

  saved(envelope: SaveEnvelope): void {
    const progress = JSON.stringify([envelope.progress, envelope.prefs]);
    const changed = progress !== this.lastProgress;
    if (!changed && this.now() - this.lastAt < this.idleMs) return;
    this.pending = envelope;
    this.lastProgress = progress;
    if (this.timer === null) this.timer = setTimeout(() => void this.flush(), this.soonMs);
  }

  /** Copy whatever is waiting now (the page is about to go away). */
  async flush(): Promise<void> {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const next = this.pending;
    if (!next) return;
    this.pending = null;
    this.lastAt = this.now();
    try {
      await this.target.put(next);
      this.copies += 1;
    } catch (err) {
      this.lastError = String(err);
      this.lastProgress = '';
      this.pending ??= next;
    }
  }
}

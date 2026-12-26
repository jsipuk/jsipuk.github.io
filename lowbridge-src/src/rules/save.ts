// Versioned save envelope and storage. A commit only lands if the stored
// revision is the one the caller last saw, so a double tap, a stale tab or a
// retry after a crash cannot apply the same handover twice. The previous
// snapshot is kept as a backup in the same transaction.

import type { Progress } from './progress.ts';
import { STYLE_CATALOGUE, initialProgress, migrateProgressV1, migrateProgressV2, migrateProgressV3 } from './progress.ts';
import { BEATS, CREATURES } from './content.ts';

/**
 * 1: M1 (Q01). 2: M2 adds shift beats, quick jobs, journal and sightings. 3: free-play style and
 * stats. 4: shifts two and three, contests, the Daily Round.
 */
export const SCHEMA_VERSION = 4;
export const EXPORT_FORMAT = 'lowbridge-save';
export const DB_NAME = 'lowbridge';
const STORE = 'saves';
const CURRENT = 'current';
const PREVIOUS = 'previous';
const PROBE = 'probe';

export interface PoseData {
  x: number;
  y: number;
  heading: number;
}

/** Where things were at the last safe moment. Positions are checked on load. */
export interface Checkpoint {
  locomotion: 'foot' | 'van' | 'express';
  player: { x: number; y: number; facing: number };
  van: PoseData;
  express: PoseData & { borrowed: boolean };
  /** A chase was on: restart it from the lay-by rather than mid-street. */
  pursuit: boolean;
  /** Last post clock so far (simulation seconds) and whether heat touched the run. */
  quickElapsed?: number;
  quickPursuit?: boolean;
}

export interface SaveEnvelope {
  schemaVersion: number;
  revision: number;
  savedAt: string;
  /** Which game this is: set when a new game starts, so two copies of one game can be told from two games. */
  slot?: string;
  progress: Progress;
  checkpoint: Checkpoint | null;
  /** Steering, sound and so on, carried along so they come back with a restored save. Checked by the game, not here. */
  prefs?: unknown;
}

export type CommitResult =
  | { ok: true; envelope: SaveEnvelope }
  | { ok: false; reason: 'conflict'; current: SaveEnvelope | null }
  | { ok: false; reason: 'error'; message: string };

export interface SaveStore {
  load(): Promise<SaveEnvelope | null>;
  loadPrevious(): Promise<SaveEnvelope | null>;
  /** Write `next` (revision expected + 1) only if the stored revision is `expected`. */
  commit(expected: number, next: SaveEnvelope): Promise<CommitResult>;
  clear(): Promise<void>;
  /** Can this store actually write here? Some embedded browsers expose storage that always fails. */
  probe?(timeoutMs?: number): Promise<boolean>;
}

/** Somewhere that takes a copy of a save, no questions asked. */
export interface SpareTarget {
  put(envelope: SaveEnvelope): Promise<void>;
}

/** Wait for `work`, but only so long: iPhone storage sometimes takes a request and never answers. */
export function withLimit<T>(work: Promise<T>, ms: number, late: () => T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      try {
        resolve(late());
      } catch (err) {
        reject(err);
      }
    }, ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

const noAnswer = (ms: number): never => {
  throw new Error(`Storage didn’t answer in ${ms} ms`);
};

export function freshEnvelope(): SaveEnvelope {
  return { schemaVersion: SCHEMA_VERSION, revision: 0, savedAt: '', progress: initialProgress(), checkpoint: null };
}

export type Validation =
  | { ok: true; envelope: SaveEnvelope; migratedFrom?: number }
  | { ok: false; reason: 'newer' | 'invalid'; detail: string };

const isInt = (v: unknown) => Number.isInteger(v);
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

/** Check shape, IDs and ranges. A newer schema is reported, never altered. */
export function validateEnvelope(raw: unknown): Validation {
  const bad = (detail: string): Validation => ({ ok: false, reason: 'invalid', detail });
  if (!raw || typeof raw !== 'object') return bad('not an object');
  const e = raw as Partial<SaveEnvelope>;
  if (!isInt(e.schemaVersion)) return bad('schemaVersion');
  if ((e.schemaVersion as number) > SCHEMA_VERSION) {
    return { ok: false, reason: 'newer', detail: `schema ${e.schemaVersion} is newer than ${SCHEMA_VERSION}` };
  }
  if (!isInt(e.revision) || (e.revision as number) < 0) return bad('revision');
  let p = e.progress as Progress | undefined;
  if (!p || typeof p !== 'object') return bad('progress');
  let migratedFrom: number | undefined;
  if (e.schemaVersion === 1) {
    // Older supported formats migrate in memory; the next commit writes the current schema.
    p = migrateProgressV1(p);
    migratedFrom = 1;
  }
  if ((e.schemaVersion as number) <= 2) {
    p = migrateProgressV2(p);
    migratedFrom ??= 2;
  }
  if ((e.schemaVersion as number) <= 3) {
    p = migrateProgressV3(p);
    migratedFrom ??= 3;
  }
  if (!['offered', 'carrying', 'delivered'].includes(p.story?.stage)) return bad('story.stage');
  if (!Array.isArray(p.cargo) || !Array.isArray(p.flags) || !Array.isArray(p.completed)) return bad('lists');
  for (const c of ['ferry', 'market'] as const) {
    if (!isInt(p.crews?.[c]) || p.crews[c] < -2 || p.crews[c] > 3) return bad(`crews.${c}`);
  }
  const creatures = Object.keys(CREATURES);
  if (!Array.isArray(p.roster) || !p.roster.every((c) => creatures.includes(c))) return bad('roster');
  if (!Array.isArray(p.team) || p.team.length > 2 || !p.team.every((c) => p.roster.includes(c))) return bad('team');
  if (p.recipient !== null && !['mo_vale', 'nell_price'].includes(p.recipient)) return bad('recipient');
  const beats = Object.keys(BEATS);
  const sh = p.shift;
  if (!sh || typeof sh !== 'object') return bad('shift');
  if (sh.lead !== null && !beats.includes(sh.lead)) return bad('shift.lead');
  if (sh.active !== null && (!beats.includes(sh.active?.beat) || !isInt(sh.active?.step) || sh.active.step < 0)) return bad('shift.active');
  if (!Array.isArray(sh.done) || !sh.done.every((b) => beats.includes(b))) return bad('shift.done');
  const q = p.quick;
  if (!q || typeof q !== 'object' || !Array.isArray(q.lostFound) || !isInt(q.runs)) return bad('quick');
  if (q.active !== null && !['last_post', 'lost_property'].includes(q.active?.job)) return bad('quick.active');
  for (const k of ['quiet', 'pursuit'] as const) {
    const v = q.bests?.[k];
    if (v !== null && (!isNum(v) || v < 0)) return bad(`quick.bests.${k}`);
  }
  if (!Array.isArray(p.journal) || !Array.isArray(p.sightings)) return bad('journal');
  for (const part of ['jacket', 'hat', 'vanBody', 'vanStripe'] as const) {
    if (!STYLE_CATALOGUE[part].some((i) => i.id === p!.style?.[part])) return bad(`style.${part}`);
  }
  for (const k of ['pigeons', 'chats', 'chips', 'calls', 'honks', 'pedBumps'] as const) {
    if (!isInt(p.stats?.[k]) || p.stats[k] < 0) return bad(`stats.${k}`);
  }
  if (!Array.isArray(p.chatted)) return bad('chatted');
  if (!p.contests || typeof p.contests !== 'object') return bad('contests');
  if (!isInt(p.daily?.runs) || !isInt(p.daily.golds) || typeof p.daily.best !== 'object') return bad('daily');
  for (const [d, b] of Object.entries(p.daily.best)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !isNum(b?.time) || b.time < 0 || !['gold', 'silver', 'bronze'].includes(b.medal)) return bad('daily.best');
  }
  const cp = e.checkpoint;
  if (cp) {
    const poses = [cp.player, cp.van, cp.express];
    if (!poses.every((q) => q && isNum(q.x) && isNum(q.y))) return bad('checkpoint positions');
    if (!['foot', 'van', 'express'].includes(cp.locomotion)) return bad('checkpoint locomotion');
  }
  const envelope = { ...(e as SaveEnvelope), schemaVersion: SCHEMA_VERSION, progress: p };
  return migratedFrom ? { ok: true, envelope, migratedFrom } : { ok: true, envelope };
}

// ------------------------------------------------------------ export/import

/** A versioned JSON file a player can keep and import elsewhere (Safari and Home Screen saves are separate). */
export function exportSave(envelope: SaveEnvelope, build: string): string {
  return JSON.stringify({ format: EXPORT_FORMAT, exportedAt: new Date().toISOString(), build, envelope }, null, 2);
}

export type ImportCheck =
  | { ok: true; envelope: SaveEnvelope; exportedAt: string; build: string; migratedFrom?: number }
  | { ok: false; reason: 'not_a_save' | 'newer' | 'invalid'; message: string };

/** Parse and check an exported save without touching storage. */
export function checkImport(text: string): ImportCheck {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not_a_save', message: 'That isn’t a Lowbridge save file.' };
  }
  const file = raw as { format?: unknown; envelope?: unknown; exportedAt?: unknown; build?: unknown };
  if (!file || file.format !== EXPORT_FORMAT || !file.envelope) {
    return { ok: false, reason: 'not_a_save', message: 'That isn’t a Lowbridge save file.' };
  }
  const v = validateEnvelope(file.envelope);
  if (!v.ok) {
    return v.reason === 'newer'
      ? { ok: false, reason: 'newer', message: 'That save comes from a newer version of the game. Update first.' }
      : { ok: false, reason: 'invalid', message: `That save is damaged (${v.detail}). Your current save is untouched.` };
  }
  return {
    ok: true,
    envelope: v.envelope,
    exportedAt: String(file.exportedAt ?? ''),
    build: String(file.build ?? ''),
    migratedFrom: v.migratedFrom,
  };
}

// ------------------------------------------------------------------ memory

/** In-memory store for tests. `failWrites` simulates a storage failure. */
export function createMemoryStore(opts: { failWrites?: boolean } = {}): SaveStore & { failWrites: boolean } {
  let current: SaveEnvelope | null = null;
  let previous: SaveEnvelope | null = null;
  const store = {
    failWrites: opts.failWrites ?? false,
    async load() {
      return current ? structuredClone(current) : null;
    },
    async loadPrevious() {
      return previous ? structuredClone(previous) : null;
    },
    async commit(expected: number, next: SaveEnvelope): Promise<CommitResult> {
      if (store.failWrites) return { ok: false, reason: 'error', message: 'Simulated storage failure' };
      const stored = current?.revision ?? 0;
      if (stored !== expected) return { ok: false, reason: 'conflict', current: current ? structuredClone(current) : null };
      previous = current;
      current = structuredClone(next);
      return { ok: true, envelope: structuredClone(next) };
    },
    async clear() {
      current = null;
      previous = null;
    },
  };
  return store;
}

// --------------------------------------------------------------- IndexedDB

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** IndexedDB store in a Lowbridge-only database. No call waits longer than two tries of `limitMs`. */
export function createIdbStore(idb: IDBFactory, name = DB_NAME, limitMs = 2000): SaveStore {
  let dbPromise: Promise<IDBDatabase> | null = null;
  /** Drop a connection that failed or went quiet, so the next call opens a new one. */
  const reconnect = () => {
    dbPromise?.then((db) => db.close()).catch(() => undefined);
    dbPromise = null;
  };
  const open = () => {
    dbPromise ??= new Promise((resolve, reject) => {
      const req = idb.open(name, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => {
        // The browser closes the connection itself when it clears a site's storage.
        req.result.onclose = () => (dbPromise = null);
        resolve(req.result);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
    return dbPromise;
  };
  const readOnce = async (key: string) => {
    const db = await open();
    const value = await request(db.transaction(STORE, 'readonly').objectStore(STORE).get(key));
    return (value as SaveEnvelope | undefined) ?? null;
  };
  const read = async (key: string): Promise<SaveEnvelope | null> => {
    try {
      return await withLimit(readOnce(key), limitMs, () => noAnswer(limitMs));
    } catch {
      reconnect();
      return withLimit(readOnce(key), limitMs, () => noAnswer(limitMs));
    }
  };
  const attempt = (expected: number, next: SaveEnvelope): Promise<CommitResult> => {
    let running: IDBTransaction | null = null;
    let gaveUp = false;
    const work = async (): Promise<CommitResult> => {
      const db = await open();
      if (gaveUp) return { ok: false, reason: 'error', message: 'too late' };
      return new Promise<CommitResult>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        running = tx;
        const store = tx.objectStore(STORE);
        let result: CommitResult = { ok: true, envelope: next };
        const get = store.get(CURRENT);
        get.onsuccess = () => {
          const current = (get.result as SaveEnvelope | undefined) ?? null;
          // An earlier try that seemed lost did land after all.
          if (current && next.slot && current.slot === next.slot && current.revision === next.revision && current.savedAt === next.savedAt) return;
          if ((current?.revision ?? 0) !== expected) {
            result = { ok: false, reason: 'conflict', current };
            return;
          }
          if (current) store.put(current, PREVIOUS);
          store.put(next, CURRENT);
        };
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => resolve({ ok: false, reason: 'error', message: String(tx.error ?? 'transaction failed') });
        tx.onabort = () => resolve({ ok: false, reason: 'error', message: String(tx.error ?? 'transaction aborted') });
      });
    };
    const failed = (err: unknown): CommitResult => ({ ok: false, reason: 'error', message: String(err) });
    return withLimit(work().catch(failed), limitMs, () => {
      gaveUp = true;
      try {
        running?.abort();
      } catch {
        // Already finished one way or the other; the next try finds out which.
      }
      return failed(`Storage didn’t answer in ${limitMs} ms`);
    });
  };
  return {
    load: () => read(CURRENT),
    loadPrevious: () => read(PREVIOUS),
    async probe(timeoutMs = 2500) {
      // Write and delete a scratch key. Some views hang instead of failing, so give up after a moment.
      const trial = (async () => {
        const db = await open();
        return await new Promise<boolean>((resolve) => {
          const tx = db.transaction(STORE, 'readwrite');
          const st = tx.objectStore(STORE);
          st.put({ at: Date.now() }, PROBE);
          st.delete(PROBE);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
          tx.onabort = () => resolve(false);
        });
      })().catch(() => false);
      const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
      return Promise.race([trial, timeout]);
    },
    async commit(expected, next) {
      // A storage error can be a dropped connection (iPhone web views lose it now and then):
      // reconnect and try once more before reporting a failure.
      const first = await attempt(expected, next);
      if (first.ok || first.reason !== 'error') return first;
      reconnect();
      return attempt(expected, next);
    },
    clear() {
      const work = async () => {
        const db = await open();
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        await new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      };
      return withLimit(work(), limitMs * 2, () => noAnswer(limitMs * 2));
    },
  };
}

// ------------------------------------------------------------------- spare

/** One save in the browser's simple storage, for when the database on the same device stops answering. */
export function createSpare(storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, key = 'lowbridge.spare.v1') {
  return {
    async put(envelope: SaveEnvelope): Promise<void> {
      storage().setItem(key, JSON.stringify(envelope));
    },
    load(): unknown {
      try {
        const raw = storage().getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    clear(): void {
      try {
        storage().removeItem(key);
      } catch {
        // Nothing kept there, then.
      }
    },
  };
}

// --------------------------------------------------------------- controller

export type SaveStatus = 'saved' | 'saving' | 'failed' | 'unsaved';

/**
 * Serialises writes from one tab. Each write carries the progress and a
 * checkpoint; on conflict it adopts the newer stored save and reports it.
 */
const newSlot = (): string => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);

export class SaveController {
  revision = 0;
  /** The last progress known to be stored. Checkpoint-only writes reuse it, so they never roll progress back. */
  committed: Progress | null = null;
  status: SaveStatus = 'unsaved';
  lastError = '';
  private queue: Promise<unknown> = Promise.resolve();
  private store: SaveStore;
  /** New saves are numbered above this, so a restored copy outranks the backup it came from. */
  minRevision = 0;
  /** Which game is being saved. Carried from the loaded save; a new game gets a fresh one. */
  slot = '';
  /** The device's preferences, to send along with each save. */
  prefs: (() => unknown) | null = null;
  /** Called with every envelope that reached storage, for a second copy elsewhere. */
  onSaved: (envelope: SaveEnvelope) => void = () => {};
  /** Called when another tab's newer save replaced ours. */
  onAdopt: (envelope: SaveEnvelope) => void = () => {};
  /** Where saves go once the main store fails or goes quiet, for the rest of this visit. */
  spare: SpareTarget | null = null;
  /** Saves are going to the spare. */
  moved = false;
  /** Called once when that happens, with the reason. */
  onMoved: (why: string) => void = () => {};
  /** Called when the stored save had vanished or gone backwards, and this game was written again. */
  onRepaired: (found: number, expected: number) => void = () => {};
  /** Called when a save of real progress is taking a while. */
  onSlow: () => void = () => {};
  /** The longest any one store may take. Longer than the database's own two tries. */
  limitMs = 8000;
  slowMs = 1200;

  constructor(store: SaveStore) {
    this.store = store;
  }

  async load(): Promise<Validation | null> {
    const raw = await this.store.load();
    if (!raw) return null;
    const v = validateEnvelope(raw);
    if (v.ok) {
      this.revision = v.envelope.revision;
      this.committed = v.envelope.progress;
      this.slot = v.envelope.slot ?? '';
    } else if (Number.isInteger((raw as SaveEnvelope).revision)) {
      // Keep the stored revision so a recovered save can be written over it.
      this.revision = (raw as SaveEnvelope).revision;
    }
    return v;
  }

  /** Save where things are, with the last committed progress. Skipped until something has been committed. */
  writeCheckpoint(checkpoint: () => Checkpoint): Promise<boolean> {
    return this.enqueue(() => (this.committed ? { progress: this.committed, checkpoint: checkpoint() } : null));
  }

  /** Commit progress (and where things are). Resolves true once it is durably stored. */
  write(progress: Progress, checkpoint: Checkpoint | null): Promise<boolean> {
    const slow = setTimeout(() => this.onSlow(), this.slowMs);
    return this.enqueue(() => ({ progress, checkpoint })).finally(() => clearTimeout(slow));
  }

  /** Stop using the main store for this visit, if there's a spare to use instead. */
  giveUp(why: string): void {
    this.lastError = why;
    if (this.moved || !this.spare) return;
    this.moved = true;
    this.onMoved(why);
  }

  private tryStore(expected: number, next: SaveEnvelope): Promise<CommitResult> {
    const failed = (err: unknown): CommitResult => ({ ok: false, reason: 'error', message: String(err) });
    return withLimit(this.store.commit(expected, next).catch(failed), this.limitMs, () => failed(`No answer in ${this.limitMs} ms`));
  }

  private async commit(next: SaveEnvelope): Promise<CommitResult> {
    if (!this.moved) {
      const expected = this.revision;
      let r = await this.tryStore(expected, next);
      // Our save is gone, or an older copy of this same game is back: the browser cleared or lost
      // it mid-visit. Nothing newer is at stake, so write this game again. A cleared controller
      // (New game) has revision 0 by now and is left alone.
      if (!r.ok && r.reason === 'conflict' && expected > 0 && this.revision === expected) {
        const found = r.current;
        if (!found || (found.slot === this.slot && found.revision < expected)) {
          r = await this.tryStore(found?.revision ?? 0, next);
          if (r.ok) this.onRepaired(found?.revision ?? 0, expected);
        }
      }
      if (r.ok || r.reason === 'conflict' || !this.spare) return r;
      this.giveUp(r.message);
    }
    try {
      await withLimit(this.spare!.put(next), this.limitMs, () => noAnswer(this.limitMs));
      return { ok: true, envelope: next };
    } catch (err) {
      return { ok: false, reason: 'error', message: String(err) };
    }
  }

  /** Previous good snapshot, for recovery when the current one is damaged. */
  async loadPrevious(): Promise<SaveEnvelope | null> {
    const prev = await this.store.loadPrevious();
    const v = prev ? validateEnvelope(prev) : null;
    return v && v.ok ? v.envelope : null;
  }

  private enqueue(make: () => { progress: Progress; checkpoint: Checkpoint | null } | null): Promise<boolean> {
    const run = async (): Promise<boolean> => {
      const item = make();
      if (!item) return false;
      const { progress, checkpoint } = item;
      this.status = 'saving';
      const next: SaveEnvelope = {
        schemaVersion: SCHEMA_VERSION,
        revision: Math.max(this.revision, this.minRevision) + 1,
        savedAt: new Date().toISOString(),
        slot: (this.slot ||= newSlot()),
        progress,
        checkpoint,
        ...(this.prefs ? { prefs: this.prefs() } : {}),
      };
      const r = await this.commit(next);
      if (r.ok) {
        this.revision = next.revision;
        this.committed = progress;
        this.status = 'saved';
        if (!this.moved) this.onSaved(next);
        return true;
      }
      if (r.reason === 'conflict') {
        if (r.current) {
          this.revision = r.current.revision;
          this.committed = r.current.progress;
          this.status = 'saved';
          this.onAdopt(r.current);
        }
        return false;
      }
      this.status = 'failed';
      this.lastError = r.message;
      return false;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /** Replace the stored save with another envelope's progress and checkpoint (import, restore previous). */
  replace(envelope: SaveEnvelope): Promise<boolean> {
    this.slot = envelope.slot ?? '';
    this.minRevision = Math.max(this.minRevision, envelope.revision);
    return this.write(envelope.progress, envelope.checkpoint);
  }

  clear(): Promise<void> {
    this.revision = 0;
    this.committed = null;
    this.slot = '';
    this.minRevision = 0;
    this.status = 'unsaved';
    return this.store.clear();
  }
}

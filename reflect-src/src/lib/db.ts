import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { validateAnswers, validateReflection, type Answers, type Reflection } from './reflection';
import { DEFAULT_SETTINGS, sanitiseSettings, type Settings } from './settings';

export const DB_NAME = 'reflect';
export const DB_VERSION = 1;

export interface Draft {
  reflectionDate: string;
  answers: Answers;
  /** updatedAt of the saved entry this draft was based on, or null for a new entry. */
  baseUpdatedAt: string | null;
  draftUpdatedAt: string;
}

interface ReflectDB extends DBSchema {
  reflections: { key: string; value: Reflection };
  drafts: { key: string; value: Draft };
  settings: { key: string; value: Settings };
}

export class StorageError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
  }
}
export class ConflictError extends Error {}

export type ReflectDatabase = IDBPDatabase<ReflectDB>;

/**
 * Ordered migrations. Each step runs once when upgrading past its version.
 * Never delete a store holding user data; add new stores or transform records instead.
 */
export function upgradeDatabase(db: IDBPDatabase<ReflectDB>, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore('reflections', { keyPath: 'reflectionDate' });
    db.createObjectStore('drafts', { keyPath: 'reflectionDate' });
    db.createObjectStore('settings');
  }
  // Future: if (oldVersion < 2) { ... transform records in place via the upgrade transaction ... }
}

export async function openReflectDb(name = DB_NAME): Promise<ReflectDatabase> {
  if (typeof indexedDB === 'undefined') throw new StorageError('This browser does not offer on-device storage (IndexedDB).');
  try {
    return await openDB<ReflectDB>(name, DB_VERSION, {
      upgrade(db, oldVersion) {
        upgradeDatabase(db, oldVersion);
      },
      blocked() {
        /* another tab holds an older version open; it will close on versionchange */
      },
    });
  } catch (e) {
    throw new StorageError('Could not open on-device storage. Private browsing or low storage can cause this.', e);
  }
}

async function guard<T>(what: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ConflictError || e instanceof StorageError) throw e;
    const name = e instanceof DOMException ? e.name : '';
    const hint = name === 'QuotaExceededError' ? ' The device may be low on storage.' : '';
    throw new StorageError(`Could not ${what}.${hint}`, e);
  }
}

export class Store {
  constructor(private readonly db: ReflectDatabase) {}

  close(): void {
    this.db.close();
  }

  getReflection(date: string): Promise<Reflection | null> {
    return guard('read the entry', async () => {
      const r = await this.db.get('reflections', date);
      return r ? validateReflection(r) : null;
    });
  }

  /** All valid saved entries, oldest first, plus a count of unreadable records left untouched. */
  getAllReflections(): Promise<{ entries: Reflection[]; unreadable: number }> {
    return guard('read your entries', async () => {
      const raw = await this.db.getAll('reflections');
      const entries: Reflection[] = [];
      let unreadable = 0;
      for (const r of raw) {
        try {
          entries.push(validateReflection(r));
        } catch {
          unreadable++;
        }
      }
      entries.sort((a, b) => a.reflectionDate.localeCompare(b.reflectionDate));
      return { entries, unreadable };
    });
  }

  /**
   * Save an entry and remove its draft in one transaction. Resolves only after commit.
   * If expectedUpdatedAt is given (null = expecting no entry) and the stored entry differs,
   * throws ConflictError so the caller can ask before overwriting.
   */
  saveReflection(entry: Reflection, expectedUpdatedAt?: string | null): Promise<Reflection> {
    return guard('save', async () => {
      const valid = validateReflection(entry);
      const tx = this.db.transaction(['reflections', 'drafts'], 'readwrite');
      const existing = await tx.objectStore('reflections').get(valid.reflectionDate);
      if (expectedUpdatedAt !== undefined && (existing?.updatedAt ?? null) !== expectedUpdatedAt) {
        tx.abort();
        await tx.done.catch(() => undefined);
        throw new ConflictError('This date already has a saved entry that changed since you started.');
      }
      const toStore: Reflection = existing
        ? { ...valid, id: existing.id, createdAt: existing.createdAt, timezone: existing.timezone }
        : valid;
      await tx.objectStore('reflections').put(toStore);
      await tx.objectStore('drafts').delete(valid.reflectionDate);
      await tx.done;
      return toStore;
    });
  }

  deleteReflection(date: string): Promise<void> {
    return guard('delete the entry', async () => {
      const tx = this.db.transaction(['reflections', 'drafts'], 'readwrite');
      await tx.objectStore('reflections').delete(date);
      await tx.objectStore('drafts').delete(date);
      await tx.done;
    });
  }

  getDraft(date: string): Promise<Draft | null> {
    return guard('read the draft', async () => {
      const d = await this.db.get('drafts', date);
      if (!d) return null;
      return { ...d, answers: validateAnswers(d.answers) };
    });
  }

  getAllDrafts(): Promise<Draft[]> {
    return guard('read drafts', () => this.db.getAll('drafts'));
  }

  putDraft(draft: Draft): Promise<void> {
    return guard('keep your draft', async () => {
      await this.db.put('drafts', draft);
    });
  }

  deleteDraft(date: string): Promise<void> {
    return guard('discard the draft', async () => {
      await this.db.delete('drafts', date);
    });
  }

  getSettings(): Promise<Settings> {
    return guard('read settings', async () => sanitiseSettings((await this.db.get('settings', 'settings')) ?? DEFAULT_SETTINGS));
  }

  putSettings(s: Settings): Promise<Settings> {
    return guard('save settings', async () => {
      const clean = sanitiseSettings(s);
      await this.db.put('settings', clean, 'settings');
      return clean;
    });
  }

  /** Apply an import atomically. Any failure aborts the whole transaction. */
  applyImport(toPut: Reflection[], replaceAll: boolean, settings: Settings | null): Promise<void> {
    return guard('import the backup', async () => {
      const valid = toPut.map((r) => validateReflection(r));
      const tx = this.db.transaction(['reflections', 'settings'], 'readwrite');
      const store = tx.objectStore('reflections');
      try {
        if (replaceAll) await store.clear();
        for (const r of valid) await store.put(r);
        if (settings) await tx.objectStore('settings').put(sanitiseSettings(settings), 'settings');
        await tx.done;
      } catch (e) {
        try {
          tx.abort();
        } catch {
          /* already finished */
        }
        throw e;
      }
    });
  }

  deleteAll(): Promise<void> {
    return guard('delete all data', async () => {
      const tx = this.db.transaction(['reflections', 'drafts', 'settings'], 'readwrite');
      await Promise.all([tx.objectStore('reflections').clear(), tx.objectStore('drafts').clear(), tx.objectStore('settings').clear()]);
      await tx.done;
    });
  }
}

/** Ask the browser not to evict storage. Reports the honest outcome. */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

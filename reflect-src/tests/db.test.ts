import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { ConflictError, DB_VERSION, openReflectDb, Store, StorageError } from '../src/lib/db';
import { buildReflection, emptyAnswers } from '../src/lib/reflection';
import { DEFAULT_SETTINGS } from '../src/lib/settings';
import { entry } from './fixtures';

let n = 0;
let name: string;
let store: Store;

beforeEach(async () => {
  name = `reflect-test-${++n}`;
  store = new Store(await openReflectDb(name));
});
afterEach(() => store.close());

describe('Store', () => {
  it('saves one entry per date and updates instead of duplicating', async () => {
    const a = entry('2026-11-30', { energy: 2 });
    await store.saveReflection(a, null);
    const b = buildReflection({ ...emptyAnswers(), energy: 5 }, '2026-11-30', 'Europe/London', a, new Date('2026-11-30T20:00:00Z'));
    await store.saveReflection(b, a.updatedAt);
    const { entries } = await store.getAllReflections();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.energy).toBe(5);
    expect(entries[0]!.createdAt).toBe(a.createdAt);
    expect(entries[0]!.id).toBe(a.id);
  });

  it('refuses to overwrite an entry that changed since the form loaded', async () => {
    await store.saveReflection(entry('2026-11-30', { energy: 2 }), null);
    await expect(store.saveReflection(entry('2026-11-30', { energy: 4 }), null)).rejects.toBeInstanceOf(ConflictError);
    const r = await store.getReflection('2026-11-30');
    expect(r!.energy).toBe(2);
  });

  it('removes the draft in the same transaction as the save', async () => {
    await store.putDraft({ reflectionDate: '2026-11-30', answers: { ...emptyAnswers(), focus: 3 }, baseUpdatedAt: null, draftUpdatedAt: new Date().toISOString() });
    expect(await store.getDraft('2026-11-30')).not.toBeNull();
    await store.saveReflection(entry('2026-11-30', { focus: 3 }), null);
    expect(await store.getDraft('2026-11-30')).toBeNull();
  });

  it('rejects invalid entries without writing', async () => {
    await expect(store.saveReflection({ ...entry('2026-11-30'), energy: 9 as never })).rejects.toBeInstanceOf(StorageError);
    expect((await store.getAllReflections()).entries).toHaveLength(0);
  });

  it('import is all-or-nothing', async () => {
    await store.saveReflection(entry('2026-11-01', { energy: 1 }));
    const good = entry('2026-11-02', { energy: 2 });
    const bad = { ...entry('2026-11-03'), energy: 7 } as never;
    await expect(store.applyImport([good, bad], true, null)).rejects.toBeInstanceOf(StorageError);
    const { entries } = await store.getAllReflections();
    expect(entries.map((e) => e.reflectionDate)).toEqual(['2026-11-01']);
  });

  it('replace import swaps everything in one transaction', async () => {
    await store.saveReflection(entry('2026-11-01'));
    await store.applyImport([entry('2026-10-01', { focus: 4 })], true, { ...DEFAULT_SETTINGS, reminderTime: '18:00' });
    const { entries } = await store.getAllReflections();
    expect(entries.map((e) => e.reflectionDate)).toEqual(['2026-10-01']);
    expect((await store.getSettings()).reminderTime).toBe('18:00');
  });

  it('delete one and delete all', async () => {
    await store.saveReflection(entry('2026-11-01', { energy: 3 }));
    await store.saveReflection(entry('2026-11-02', { energy: 3 }));
    await store.deleteReflection('2026-11-01');
    expect((await store.getAllReflections()).entries).toHaveLength(1);
    await store.putSettings({ ...DEFAULT_SETTINGS, reminderTime: '09:00' });
    await store.deleteAll();
    expect((await store.getAllReflections()).entries).toHaveLength(0);
    expect((await store.getSettings()).reminderTime).toBe('17:25');
  });

  it('reopening the database (as after an app update) keeps records', async () => {
    await store.saveReflection(entry('2026-11-30', { achievement: 4 }));
    store.close();
    store = new Store(await openReflectDb(name));
    expect((await store.getReflection('2026-11-30'))!.achievement).toBe(4);
  });

  it('skips unreadable stored records instead of crashing, and leaves them in place', async () => {
    store.close();
    const raw = await openDB(name, DB_VERSION);
    await raw.put('reflections', { reflectionDate: '2026-11-29', junk: true });
    raw.close();
    store = new Store(await openReflectDb(name));
    await store.saveReflection(entry('2026-11-30', { energy: 3 }));
    const res = await store.getAllReflections();
    expect(res.entries).toHaveLength(1);
    expect(res.unreadable).toBe(1);
  });

  it('settings default to Europe/London, 17:25 Monday–Friday', async () => {
    const s = await store.getSettings();
    expect(s.timezone).toBe('Europe/London');
    expect(s.reminderTime).toBe('17:25');
    expect(s.reminderDays).toEqual([0, 1, 2, 3, 4]);
  });
});

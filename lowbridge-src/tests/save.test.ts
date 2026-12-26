import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { acceptQ01, initialProgress } from '../src/rules/progress.ts';
import type { SaveEnvelope } from '../src/rules/save.ts';
import { SaveController, createIdbStore, createMemoryStore, createSpare, freshEnvelope, validateEnvelope } from '../src/rules/save.ts';
import { pickSave } from '../src/rules/backup.ts';

const env = (revision: number): SaveEnvelope => ({ ...freshEnvelope(), revision });

for (const [name, make] of [
  ['memory', () => createMemoryStore()],
  ['IndexedDB', () => createIdbStore(new IDBFactory())],
] as const) {
  test(`${name}: commits only on the expected revision and keeps the previous snapshot`, async () => {
    const store = make();
    assert.equal(await store.load(), null);
    assert.equal((await store.commit(0, env(1))).ok, true);
    assert.equal((await store.commit(1, env(2))).ok, true);
    const stale = await store.commit(1, env(2));
    assert.equal(stale.ok, false);
    assert.equal(!stale.ok && stale.reason, 'conflict');
    assert.equal((await store.load())!.revision, 2);
    assert.equal((await store.loadPrevious())!.revision, 1);
    await store.clear();
    assert.equal(await store.load(), null);
  });
}

test('two tabs: the stale one is refused and adopts the newer save', async () => {
  const store = createIdbStore(new IDBFactory());
  const a = new SaveController(store);
  const b = new SaveController(store);
  let adopted: SaveEnvelope | null = null;
  b.onAdopt = (e) => (adopted = e);
  const carrying = acceptQ01(initialProgress());
  assert.ok(carrying.ok);
  assert.equal(await a.write(carrying.progress, null), true);
  assert.equal(await b.write(initialProgress(), null), false);
  assert.equal(adopted!.progress.story.stage, 'carrying');
  assert.equal(b.revision, 1);
});

test('a storage failure is reported, not hidden', async () => {
  const store = createMemoryStore({ failWrites: true });
  const c = new SaveController(store);
  assert.equal(await c.write(initialProgress(), null), false);
  assert.equal(c.status, 'failed');
  store.failWrites = false;
  assert.equal(await c.write(initialProgress(), null), true);
  assert.equal(c.status, 'saved');
});

test('validation: newer schemas are reported untouched; bad data is rejected', () => {
  assert.equal(validateEnvelope(env(3)).ok, true);
  const newer = validateEnvelope({ ...env(1), schemaVersion: 99 });
  assert.equal(!newer.ok && newer.reason, 'newer');
  const bad = structuredClone(env(1));
  bad.progress.crews.ferry = 9;
  assert.equal(validateEnvelope(bad).ok, false);
  assert.equal(validateEnvelope({ nonsense: true }).ok, false);
});

test('a checkpoint save queued beside a story change never writes the older progress back', async () => {
  const store = createMemoryStore();
  const c = new SaveController(store);
  const start = initialProgress();
  await c.write(start, null);
  const accepted = acceptQ01(start);
  assert.ok(accepted.ok);
  const cp = () => ({
    locomotion: 'foot' as const,
    player: { x: 1, y: 2, facing: 0 },
    van: { x: 0, y: 0, heading: 0 },
    express: { x: 0, y: 0, heading: 0, borrowed: false },
    pursuit: false,
  });
  await Promise.all([c.write(accepted.progress, null), c.writeCheckpoint(cp)]);
  const saved = await store.load();
  assert.equal(saved!.progress.story.stage, 'carrying');
  assert.equal(saved!.checkpoint!.player.x, 1);
});

test('the storage probe passes where IndexedDB writes, and fails fast where it cannot', async () => {
  assert.equal(await createIdbStore(new IDBFactory()).probe!(), true);
  // Opens, but every transaction is refused (as in some embedded iPhone views).
  const refusing = new IDBFactory();
  const realOpen = refusing.open.bind(refusing);
  refusing.open = ((name: string, v?: number) => {
    const req = realOpen(name, v);
    req.addEventListener('success', () => {
      const db = req.result;
      db.transaction = (() => {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      }) as typeof db.transaction;
    });
    return req;
  }) as typeof refusing.open;
  assert.equal(await createIdbStore(refusing).probe!(), false);
  // Never answers at all: the probe gives up instead of hanging the boot.
  const silent = { open: () => ({}) } as unknown as IDBFactory;
  const t0 = Date.now();
  assert.equal(await createIdbStore(silent).probe!(50), false);
  assert.ok(Date.now() - t0 < 1000);
});

test('a dropped storage connection is retried once before a save is reported as failed', async () => {
  const factory = new IDBFactory();
  const realOpen = factory.open.bind(factory);
  let drops = 1;
  factory.open = ((name: string, v?: number) => {
    const req = realOpen(name, v);
    req.addEventListener('success', () => {
      const db = req.result;
      const real = db.transaction.bind(db);
      db.transaction = ((...args: Parameters<typeof real>) => {
        if (drops > 0) {
          drops--;
          throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', 'UnknownError');
        }
        return real(...args);
      }) as typeof db.transaction;
    });
    return req;
  }) as typeof factory.open;
  const saves = new SaveController(createIdbStore(factory));
  assert.equal(await saves.write(initialProgress(), null), true);
  assert.equal(saves.status, 'saved');
  // Two drops in a row is a real failure.
  drops = 2;
  assert.equal(await saves.write(initialProgress(), null), false);
  assert.equal(saves.status, 'failed');
});

// ------------------------------------------- storage that misbehaves mid-visit

/** A real fake database whose writes can be made to go silent, as iPhone storage sometimes does. */
function moody() {
  const idb = new IDBFactory();
  const mood = { silent: false, opened: 0 };
  const factory = {
    open(name: string, version?: number) {
      mood.opened += 1;
      const req = idb.open(name, version);
      const wrap = (db: IDBDatabase) =>
        new Proxy(db, {
          get(t, k) {
            if (k === 'transaction' && mood.silent) return () => ({ objectStore: () => ({ get: () => ({}), put() {}, clear() {} }), abort() {} });
            const v = Reflect.get(t, k);
            return typeof v === 'function' ? v.bind(t) : v;
          },
          set: (t, k, v) => Reflect.set(t, k, v),
        });
      return new Proxy(req, {
        get(t, k) {
          const v = Reflect.get(t, k);
          return k === 'result' ? wrap(v as IDBDatabase) : typeof v === 'function' ? v.bind(t) : v;
        },
        set: (t, k, v) => Reflect.set(t, k, v),
      });
    },
  } as unknown as IDBFactory;
  return { factory, idb, mood };
}

const carryingOn = () => {
  const r = acceptQ01(initialProgress());
  assert.ok(r.ok);
  return r.progress;
};

test('storage that never answers is given up on, retried on a new connection, then reported', async () => {
  const { factory, mood } = moody();
  const c = new SaveController(createIdbStore(factory, 'lowbridge', 20));
  assert.equal(await c.write(initialProgress(), null), true);
  mood.silent = true;
  const opened = mood.opened;
  assert.equal(await c.write(carryingOn(), null), false);
  assert.equal(c.status, 'failed');
  assert.match(c.lastError, /didn’t answer/);
  assert.equal(mood.opened, opened + 1);
  // It comes back: the next try lands, and nothing was written twice.
  mood.silent = false;
  assert.equal(await c.write(carryingOn(), null), true);
  assert.equal(c.revision, 2);
});

test('with a spare, a silent store costs one short wait and no progress', async () => {
  const { factory, mood } = moody();
  const c = new SaveController(createIdbStore(factory, 'lowbridge', 20));
  const kept = new Map<string, string>();
  const spare = createSpare(() => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }));
  c.spare = spare;
  const moves: string[] = [];
  c.onMoved = (why) => moves.push(why);
  assert.equal(await c.write(initialProgress(), null), true);
  mood.silent = true;
  assert.equal(await c.write(carryingOn(), null), true);
  const opened = mood.opened;
  assert.equal(await c.write(carryingOn(), null), true);
  assert.equal(mood.opened, opened, 'later saves go straight to the spare');
  assert.equal(moves.length, 1);
  // Next visit: the spare is further on than the main save of the same game, so it wins.
  mood.silent = false;
  const next = new SaveController(createIdbStore(factory, 'lowbridge', 200));
  const mine = await next.load();
  assert.ok(mine?.ok);
  const left = validateEnvelope(spare.load());
  assert.ok(left.ok);
  assert.equal(mine.envelope.revision, 1);
  assert.equal(left.envelope.revision, 3);
  assert.equal(pickSave(mine.envelope, left.envelope), 'backup');
  assert.equal(await next.replace(left.envelope), true);
  assert.equal(next.committed?.story.stage, 'carrying');
  spare.clear();
  assert.equal(spare.load(), null);
});

test('storage wiped mid-visit: the game in play is written again', async () => {
  const store = createIdbStore(new IDBFactory());
  const c = new SaveController(store);
  const repairs: number[][] = [];
  c.onRepaired = (found, expected) => repairs.push([found, expected]);
  assert.equal(await c.write(initialProgress(), null), true);
  assert.equal(await c.write(initialProgress(), null), true);
  await store.clear();
  assert.equal(await c.write(carryingOn(), null), true);
  assert.deepEqual(repairs, [[0, 2]]);
  assert.equal((await store.load())!.progress.story.stage, 'carrying');
  // An older copy of the same game coming back is no newer save either.
  await store.clear();
  assert.equal((await store.commit(0, { ...env(1), slot: c.slot })).ok, true);
  assert.equal(await c.write(carryingOn(), null), true);
  assert.deepEqual(repairs[1], [1, 3]);
});

test('“New game” in this tab is not undone by a save already on its way', async () => {
  const store = createIdbStore(new IDBFactory());
  const c = new SaveController(store);
  assert.equal(await c.write(carryingOn(), null), true);
  const clearing = c.clear();
  const late = c.writeCheckpoint(() => ({}) as never);
  await clearing;
  assert.equal(await late, false);
  assert.equal(await store.load(), null);
});

test('another game in the store still wins over a stale tab', async () => {
  const store = createIdbStore(new IDBFactory());
  const old = new SaveController(store);
  assert.equal(await old.write(carryingOn(), null), true);
  assert.equal(await old.write(carryingOn(), null), true);
  await store.clear();
  const fresh = new SaveController(store);
  assert.equal(await fresh.write(initialProgress(), null), true);
  assert.equal(await old.write(carryingOn(), null), false);
  assert.equal((await store.load())!.progress.story.stage, 'offered');
});

test('preferences travel with the save, and an old save without them still loads', async () => {
  const store = createIdbStore(new IDBFactory());
  const c = new SaveController(store);
  assert.equal(await c.write(initialProgress(), null), true);
  assert.equal((await store.load())!.prefs, undefined);
  c.prefs = () => ({ preset: 'pad', muted: true });
  assert.equal(await c.write(initialProgress(), null), true);
  const v = validateEnvelope(await store.load());
  assert.ok(v.ok);
  assert.deepEqual(v.envelope.prefs, { preset: 'pad', muted: true });
});

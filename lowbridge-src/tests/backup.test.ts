import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BackupMirror, pickSave, progressWeight } from '../src/rules/backup.ts';
import { acceptQ01, addStats, deliverBattery, initialProgress } from '../src/rules/progress.ts';
import type { Progress, Result } from '../src/rules/progress.ts';
import { SCHEMA_VERSION, SaveController, createMemoryStore } from '../src/rules/save.ts';
import type { SaveEnvelope } from '../src/rules/save.ts';
import { codeInHash, decodeSave, encodeSave, saveLink } from '../src/savelink.ts';

const ok = (r: Result): Progress => {
  assert.ok(r.ok);
  return r.progress;
};
const env = (progress: Progress, revision: number, slot?: string): SaveEnvelope => ({
  schemaVersion: SCHEMA_VERSION,
  revision,
  savedAt: '',
  slot,
  progress,
  checkpoint: null,
});
const played = () => ok(deliverBattery(ok(acceptQ01(initialProgress())), 'nell_price'));

test('a cleared phone gets its game back; a real local game is never replaced', () => {
  const fresh = initialProgress();
  assert.equal(progressWeight(fresh), 0);
  assert.equal(pickSave(null, null), 'none');
  assert.equal(pickSave(null, env(played(), 47, 'a')), 'backup');
  // The November bug: storage cleared, a new game already started, the old one still backed up.
  assert.equal(pickSave(env(ok(addStats(fresh, { pigeons: 6 })), 3, 'b'), env(played(), 47, 'a')), 'backup');
  assert.equal(pickSave(env(played(), 2, 'b'), env(played(), 47, 'a')), 'local');
  // Same game: whichever is further on.
  assert.equal(pickSave(env(played(), 50, 'a'), env(played(), 47, 'a')), 'local');
  assert.equal(pickSave(env(fresh, 1, 'a'), env(played(), 47, 'a')), 'backup');
});

test('a restored save is numbered above its backup, so the next visit keeps the newer one', async () => {
  const saves = new SaveController(createMemoryStore());
  const backup = env(played(), 47, 'a');
  assert.equal(await saves.replace(backup), true);
  assert.equal(saves.revision, 48);
  assert.equal(saves.slot, 'a');
  assert.equal(pickSave(env(saves.committed!, saves.revision, saves.slot), backup), 'local');
});

test('the mirror copies progress soon, position checkpoints rarely, and retries a failure', async () => {
  let now = 1_000_000;
  const got: number[] = [];
  let fail = false;
  const m = new BackupMirror(
    { put: async (e) => (fail ? Promise.reject(new Error('offline')) : void got.push(e.revision)) },
    { now: () => now, soonMs: 5 },
  );
  const p = played();
  m.saved(env(initialProgress(), 1));
  m.saved(env(p, 2));
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(got, [2]); // coalesced
  m.saved(env(p, 3)); // only the position changed
  await m.flush();
  assert.deepEqual(got, [2]);
  now += 61_000;
  m.saved(env(p, 4));
  await m.flush();
  assert.deepEqual(got, [2, 4]);
  fail = true;
  m.saved(env(ok(addStats(p, { honks: 1 })), 5));
  await m.flush();
  fail = false;
  await m.flush();
  assert.deepEqual(got, [2, 4, 5]);
});

test('a save survives the round trip through a link, and a damaged link is refused', async () => {
  const e = env(played(), 12, 'a');
  const link = saveLink('https://example.test/lowbridge/', await encodeSave(e, 'test'));
  assert.ok(link.length < 2000, `link is ${link.length} long`);
  const code = codeInHash(new URL(link).hash)!;
  assert.deepEqual(JSON.parse((await decodeSave(code))!).envelope, JSON.parse(JSON.stringify(e)));
  assert.equal(await decodeSave(code.slice(0, 40)), null);
  assert.equal(codeInHash('#other'), null);
});

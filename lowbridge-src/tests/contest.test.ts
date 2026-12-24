import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CreatureId } from '../src/rules/content.ts';
import type { ContestState, Move } from '../src/rules/contest.ts';
import { FULL, canSwap, intentOf, nextIntent, playTurn, rivalId, startContest, tellTurn } from '../src/rules/contest.ts';

const MOVES: Move[] = ['strike', 'special', 'brace', 'swap'];
const play = (c: ContestState, ...moves: Move[]) => moves.reduce((s, m) => playTurn(s, m).state, c);

/** Every line of play from here: fewest turns to win, and most resolve left at the end. */
function best(team: CreatureId[]): { turns: number; left: number } | null {
  let frontier = [startContest('ada', team)];
  const seen = new Set<string>();
  let found: { turns: number; left: number } | null = null;
  for (let turn = 1; turn <= 24 && frontier.length; turn++) {
    const next: ContestState[] = [];
    for (const c of frontier) {
      for (const m of MOVES) {
        if (m === 'swap' && !canSwap(c)) continue;
        const { state } = playTurn(c, m);
        if (state.over === 'won') {
          const left = state.team.reduce((a, t) => a + t.resolve, 0);
          found ??= { turns: turn, left };
          found.left = Math.max(found.left, left);
          continue;
        }
        if (state.over) continue;
        const key = JSON.stringify([state.rival, state.rivalResolve, state.step % 60, state.forced, state.team, state.active]);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(state);
      }
    }
    frontier = next;
  }
  return found;
}

test('Ada can be beaten by the starter alone, by timing', () => {
  const r = best(['wickwing'])!;
  assert.ok(r, 'no winning line');
  assert.ok(r.left >= 1);
  // A second creature gives you more room, not a different game.
  assert.ok(best(['wickwing', 'clatterjack'])!.left > r.left);
  assert.ok(best(['wickwing', 'reedling'])!.turns <= r.turns);
});

test('mashing strike loses with the starter: the cues matter', () => {
  let c = startContest('ada', ['wickwing']);
  for (let i = 0; i < 40 && !c.over; i++) c = playTurn(c, 'strike').state;
  assert.equal(c.over, 'lost');
});

test('brace takes a normal hit, softens a slam, and drops at the end of the turn', () => {
  const c = startContest('ada', ['wickwing']);
  assert.equal(intentOf(c), 'strike');
  assert.equal(nextIntent(c), 'strike');
  const braced = playTurn(c, 'brace');
  assert.equal(braced.state.team[0].resolve, FULL);
  assert.ok(braced.events.some((e) => e.type === 'blocked' && e.side === 'you'));
  const open = playTurn(playTurn(braced.state, 'brace').state, 'strike');
  assert.equal(open.state.rivalResolve, FULL - 2);
  const b: ContestState = { ...c, rival: 1, step: 4 };
  assert.equal(intentOf(b), 'slam');
  assert.equal(playTurn(b, 'brace').state.team[0].resolve, FULL - 1);
  assert.equal(playTurn(b, 'strike').state.team[0].resolve, FULL - 2);
  assert.equal(playTurn(b, 'special').state.team[0].resolve, FULL - 1); // Dim takes one off.
});

test('each special answers its own cue and nothing else', () => {
  const braced = (id: CreatureId): ContestState => ({ ...startContest('ada', [id]), rival: 1, step: 0 });
  assert.equal(intentOf(braced('wickwing')), 'brace');
  assert.equal(playTurn(braced('clatterjack'), 'strike').state.rivalResolve, FULL);
  assert.equal(playTurn(braced('clatterjack'), 'special').state.rivalResolve, FULL - 1);
  const lured = playTurn(braced('reedling'), 'special');
  assert.equal(lured.state.rivalResolve, FULL);
  assert.equal(intentOf(lured.state), 'open');
  assert.equal(playTurn(lured.state, 'strike').state.rivalResolve, FULL - 2);
  const striking = startContest('ada', ['clatterjack']);
  assert.ok(playTurn(striking, 'special').events.some((e) => e.type === 'miss'));
});

test('a tired creature is relieved by the other; when none are left it ends, and can start again', () => {
  let c = startContest('ada', ['wickwing', 'clatterjack']);
  c = { ...c, rival: 1, step: 4 };
  c = playTurn(c, 'strike').state; // Slammed for two, off balance next.
  c = { ...c, step: 4 };
  const r = playTurn(c, 'strike');
  assert.ok(r.events.some((e) => e.type === 'down' && e.side === 'you') || r.state.over === 'won');
  if (!r.state.over) assert.equal(r.state.team[r.state.active].id, 'clatterjack');
  const lost = playTurn({ ...startContest('ada', ['wickwing']), team: [{ id: 'wickwing', resolve: 1 }] }, 'strike');
  assert.equal(lost.state.over, 'lost');
  assert.deepEqual(play(lost.state, 'strike'), lost.state); // Nothing happens after the end.
  assert.equal(startContest('ada', ['wickwing']).team[0].resolve, FULL);
});

test('every turn can be told in words', () => {
  const names = { wickwing: 'Wickwing', clatterjack: 'Clatterjack', reedling: 'Reedling', dolly: 'Dolly', barrowby: 'Barrowby' };
  let c = startContest('ada', ['wickwing', 'reedling']);
  for (const m of ['brace', 'strike', 'swap', 'special', 'strike', 'special', 'brace', 'strike'] as Move[]) {
    const you = c.team[c.active].id;
    const rival = rivalId(c);
    const r = playTurn(c, m);
    assert.ok(tellTurn(r.events, you, rival, names).length > 5);
    c = r.state;
    if (c.over) break;
  }
});

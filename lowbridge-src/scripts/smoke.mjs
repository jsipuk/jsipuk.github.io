// Browser play-through, using only the player's keyboard and the on-screen
// buttons. Each scenario runs in a fresh browser profile, so it starts from a
// new IndexedDB save (some import a saved file first, through the menu).
//
//   npm run build && npm run preview      (in one terminal)
//   node scripts/smoke.mjs [url]          (in another; needs Playwright + Chromium)
//   SMOKE_ONLY=shift,offline node scripts/smoke.mjs
//
// M1: ferry ending (reload: welcome back), market ending, crab and shutter
// (reload: still open), patrol (pause freezes it), double tap, held key
// through blur, storage failure (?failsave).
// M2: the Mo branch from an imported M1 save to the shift close, Last post,
// export and import, and offline relaunch. Free play: pigeons, horn, Body &
// Paint, Second Thread, a chat, the journal. State is read through the
// read-only window.lowbridge.snapshot().

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { SCHEMA_VERSION } from '../src/rules/save.ts';
import { progressAt, saveAt } from '../tests/states.ts';

const url = process.argv[2] ?? 'http://localhost:4173/lowbridge/';
const shots = process.env.SMOKE_SHOTS ?? '';
const only = process.env.SMOKE_ONLY?.split(',');

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.error('Playwright is not available. Install it globally or set NODE_PATH to a folder that has it.');
    process.exit(2);
  }
}

const K = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', go: 'ShiftLeft', brake: 'Space' };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function player(page) {
  const held = new Set();
  const hold = async (want) => {
    for (const k of [...held]) if (!want.has(k)) {
      await page.keyboard.up(k);
      held.delete(k);
    }
    for (const k of want) if (!held.has(k)) {
      await page.keyboard.down(k);
      held.add(k);
    }
  };
  const snap = () => page.evaluate(() => window.lowbridge.snapshot());
  const dirKeys = (ang, threshold = 0.38) => {
    const want = new Set();
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    if (dx > threshold) want.add(K.right);
    if (dx < -threshold) want.add(K.left);
    if (dy > threshold) want.add(K.down);
    if (dy < -threshold) want.add(K.up);
    return want;
  };
  return {
    snap,
    hold,
    async press(key) {
      await hold(new Set());
      await page.keyboard.press(key);
      await page.waitForTimeout(120);
      // On a busy machine 120 ms can be less than one frame; wait for the game to have drawn a few.
      await page.evaluate(() => new Promise((done) => {
        let n = 5;
        const tick = () => (--n ? requestAnimationFrame(tick) : done());
        requestAnimationFrame(tick);
      }));
    },
    async walkTo(target, done = () => false, maxMs = 40_000) {
      const t0 = Date.now();
      let last = null;
      let still = 0;
      let sidestep = 0;
      let side = 1;
      for (;;) {
        const s = await snap();
        if (done(s)) break;
        const d = Math.hypot(target.x - s.player.x, target.y - s.player.y);
        if (d < 4 || Date.now() - t0 > maxMs) break;
        let ang = Math.atan2(target.y - s.player.y, target.x - s.player.x);
        // Walked into something (a parked van): step round it, as a person would.
        // Only treat it as stuck after a good half-second without movement (a slow page polls faster than it draws).
        still = last && Math.hypot(s.player.x - last.x, s.player.y - last.y) < 0.3 ? still + 1 : 0;
        last = s.player;
        if (still > 20) {
          sidestep = 20;
          side = -side;
          still = 0;
        }
        if (sidestep > 0) {
          sidestep--;
          ang += (side * Math.PI) / 2;
        }
        await hold(dirKeys(ang, 0.3));
        await page.waitForTimeout(25);
      }
      await hold(new Set());
    },
    /** Drive with the steering the game is set to, following the job arrow (or the route to `toward`), until `arrived(snapshot)`. */
    async followArrow(arrived, maxMs = 120_000, toward = null) {
      const t0 = Date.now();
      let stuck = 0;
      let reversing = 0;
      for (;;) {
        const s = await snap();
        if (arrived(s) || Date.now() - t0 > maxMs) break;
        const v = s.vehicle;
        const aim = toward ? s.routes[toward] : s.arrow;
        if (!v || !aim || s.mode !== 'world') {
          await hold(new Set());
          await page.waitForTimeout(50);
          continue;
        }
        const ang = Math.atan2(aim.y - v.y, aim.x - v.x);
        const toArrow = Math.hypot(aim.x - v.x, aim.y - v.y);
        const turn = Math.abs(wrap(ang - v.heading));
        const limit = toArrow < 70 || turn > 0.5 ? 42 : 85;
        const off = wrap(ang - v.heading);
        const slow = v.speed < limit;
        // Steering A drives towards the keys held. D is a wheel: tap towards the arrow. C points, and Go drives.
        let want = s.preset === 'steer' ? new Set(off > 0.14 ? [K.right] : off < -0.14 ? [K.left] : []) : dirKeys(ang);
        if (s.preset !== 'pad') {
          if (slow) want.add(K.go);
        } else if (!slow && (Math.abs(off) < 0.5 || v.speed > limit + 25)) want = new Set();
        stuck = Math.abs(v.speed) < 3 && slow ? stuck + 1 : 0;
        if (stuck > 30) {
          reversing = 25;
          stuck = 0;
        }
        if (reversing > 0) {
          reversing--;
          want = new Set([K.brake]);
        }
        await hold(want);
        await page.waitForTimeout(20);
      }
      // Stop.
      for (let i = 0; i < 80; i++) {
        const s = await snap();
        if (!s.vehicle || Math.abs(s.vehicle.speed) < 1) break;
        await hold(s.vehicle.speed > 0 ? new Set([K.brake]) : new Set());
        await page.waitForTimeout(25);
      }
      await hold(new Set());
    },
  };
}

async function newPage(browser, query = '') {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + query);
  await start(page);
  return { ctx, page, errors, p: player(page) };
}

/** A card on a small phone and upright, where text is most likely to spill. */
async function sizes(page, name) {
  if (!shots) return;
  for (const [tag, width, height] of [['small', 667, 324], ['tall', 402, 758], ['', 844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${shots}/${name}${tag && `-${tag}`}.png` });
  }
}

/** Past the title screen and into the street. */
async function start(page) {
  await page.waitForFunction(() => window.lowbridge?.snapshot());
  await page.click('#title-play');
  await page.waitForFunction(() => document.getElementById('title').hidden);
}

/** Open the game with a save already in this browser, as a returning player would. */
async function seeded(browser, envelope, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.lowbridge?.snapshot());
  await page.evaluate(async (env) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('lowbridge', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('saves', 'readwrite');
    tx.objectStore('saves').put(env, 'current');
    await new Promise((r) => (tx.oncomplete = r));
  }, envelope);
  await page.reload();
  await start(page);
  return { ctx, page, errors, p: player(page) };
}

const MO = { x: 208, y: 41.6 };
const NELL = { x: 920, y: 43.2 };

async function answerAndBoard(p) {
  await p.walkTo({ x: 92, y: 566 }, (s) => s.action.kind === 'answer');
  await p.press('KeyE');
  let s = await p.snap();
  if (s.prompt?.kind !== 'line') throw new Error(`expected Mo's call, got ${JSON.stringify(s.prompt)}`);
  await p.press('KeyE'); // hang up
  s = await p.snap();
  if (!s.progress.cargo.includes('spare_battery')) throw new Error('no battery after answering');
  await p.walkTo({ x: 70, y: 664 }, (x) => x.action.kind === 'enter_van');
  await p.press('KeyE');
  s = await p.snap();
  if (s.locomotion !== 'van') throw new Error(`could not get in the van: player ${Math.round(s.player.x)},${Math.round(s.player.y)} action ${JSON.stringify(s.action)} mode ${s.mode}`);
}

async function deliver(page, p, who) {
  const at = who === 'mo_vale' ? MO : NELL;
  // Pulled up in the road outside, or right beside them: either will do for a person.
  await p.followArrow((s) => s.vehicle && (Math.hypot(s.vehicle.x - at.x, s.vehicle.y - (at.y + 60)) < 45 || Math.hypot(s.vehicle.x - at.x, s.vehicle.y - at.y) < 62), 120_000, who);
  await p.press('KeyE'); // get out
  let s = await p.snap();
  if (s.locomotion !== 'foot') throw new Error(`could not get out near ${who}: ${s.action.reason}`);
  // Stopping on the very edge of someone's reach can leave you a hair outside it: take another step.
  for (let tries = 0; tries < 3 && s.action.kind !== 'give'; tries++) {
    await p.walkTo({ x: at.x, y: at.y + 20 }, (x) => x.action.kind === 'give');
    await page.waitForTimeout(80);
    s = await p.snap();
  }
  if (s.action.kind !== 'give') {
    throw new Error(`no handover next to ${who}: ${s.action.verb}; player ${Math.round(s.player.x)},${Math.round(s.player.y)} van ${Math.round(s.van.x)},${Math.round(s.van.y)} h ${s.van.heading.toFixed(2)}`);
  }
  await p.press('KeyE');
  await page.click('#prompt-choices button[data-choice="give"]');
  await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'result');
  return p.snap();
}

const FIXTURE = readFileSync(new URL('../tests/fixtures/save-v1-mo.json', import.meta.url), 'utf8');

/** Import a save file through the pause menu, as a player would, then resume. */
async function importThroughMenu(page, text) {
  await page.keyboard.press('Escape');
  await page.waitForSelector('#sheet:not([hidden])');
  await page.click('#import-btn');
  await page.fill('#import-text', text);
  await page.click('#import-check');
  await page.waitForSelector('#import-confirm:not([hidden])');
  await Promise.all([page.waitForEvent('load'), page.click('#import-yes')]);
  await start(page);
}

/** Answer whatever card is up, choosing by id where it matters. */
async function clickChoice(page, id) {
  await page.click(`#prompt-choices button[data-choice="${id}"]`);
  await page.waitForTimeout(150);
}

/** Walk or drive to the current step's pin, then stand where its button appears. */
async function goToPin(page, p, want = 'step') {
  for (let attempt = 0; attempt < 3; attempt++) {
    let s = await p.snap();
    if (process.env.SMOKE_DEBUG) console.log(`goToPin ${want} #${attempt}: ${s.locomotion} player ${Math.round(s.player.x)},${Math.round(s.player.y)} van ${Math.round(s.van.x)},${Math.round(s.van.y)} pin ${JSON.stringify(s.pin)} action ${s.action.kind}`);
    const pin = s.pin;
    if (!pin) throw new Error('no pin');
    const from = s.vehicle ?? s.player;
    const stand = { x: pin.x, y: pin.y + (pin.y < 70 ? 18 : pin.y > 540 && pin.y < 600 && pin.x > 300 ? -14 : pin.y < 340 ? 22 : 0) };
    if (s.locomotion === 'foot' && Math.hypot(pin.x - from.x, pin.y - from.y) < 170) {
      await p.walkTo(stand, (x) => x.action.kind === want);
      s = await p.snap();
      if (s.action.kind === want) return;
    }
    if (s.locomotion === 'foot') {
      // Step up to whichever side of the van is nearest, as a person would.
      const h = s.van.heading;
      const sides = [
        { x: s.van.x - Math.sin(h) * 20, y: s.van.y + Math.cos(h) * 20 },
        { x: s.van.x + Math.sin(h) * 20, y: s.van.y - Math.cos(h) * 20 },
        { x: s.van.x - Math.cos(h) * 26, y: s.van.y - Math.sin(h) * 26 },
        { x: s.van.x + Math.cos(h) * 26, y: s.van.y + Math.sin(h) * 26 },
      ].sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y));
      for (const side of sides) {
        await p.walkTo(side, (x) => x.action.kind === 'enter_van', 12_000);
        if ((await p.snap()).action.kind === 'enter_van') break;
      }
      await p.press('KeyE');
      if ((await p.snap()).locomotion !== 'van') throw new Error('could not get back in the van');
    }
    await p.followArrow((x) => x.vehicle && x.pin && Math.hypot(x.vehicle.x - x.pin.x, x.vehicle.y - x.pin.y) < 75);
    await p.press('KeyE');
    await p.walkTo(stand, (x) => x.action.kind === want);
    s = await p.snap();
    if (s.action.kind === want) return;
    // Blocked (often by the van we just parked): walk round by a detour, as a person would.
    for (const [dx, dy] of [[48, 0], [-48, 0], [0, 48], [0, -48], [64, 64], [-64, -64]]) {
      const here = (await p.snap()).player;
      await p.walkTo({ x: here.x + dx, y: here.y + dy }, () => false, 4000);
      await p.walkTo(stand, (x) => x.action.kind === want, 10_000);
      if ((await p.snap()).action.kind === want) return;
    }
  }
  const s = await p.snap();
  throw new Error(`could not reach the pin at ${JSON.stringify(s.pin)}: player ${Math.round(s.player.x)},${Math.round(s.player.y)} action ${s.action.verb}`);
}

const scenarios = {
  async ferry(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await answerAndBoard(p);
    const s = await deliver(page, p, 'mo_vale');
    if (s.progress.recipient !== 'mo_vale' || s.progress.crews.ferry !== 1) throw new Error('wrong outcome');
    if (shots) await page.screenshot({ path: `${shots}/m1-ferry-result.png` });
    await page.click('#prompt-choices button[data-choice="park"]');
    await page.waitForSelector('#sheet:not([hidden])');
    const parked = await page.textContent('#sheet-eyebrow');
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const lede = await page.textContent('#title-recap');
    if (!/gave Mo the battery/.test(lede)) throw new Error(`no welcome back line: ${lede}`);
    if (shots) await page.screenshot({ path: `${shots}/m1-ferry-welcome-back.png` });
    await ctx.close();
    return `delivered to Mo at ${s.handoverAt.toFixed(0)} s; "${parked}" sheet; reload says “${lede.slice(0, 40)}…”; errors ${errors.length}`;
  },

  async market(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await answerAndBoard(p);
    const s = await deliver(page, p, 'nell_price');
    if (s.progress.recipient !== 'nell_price' || s.progress.crews.market !== 1 || s.progress.crews.ferry !== -1) throw new Error('wrong outcome');
    // Making friends with the market unlocks looks; the toast says so.
    await page.waitForFunction(() => /New in the shops/.test(document.getElementById('toast').textContent), null, { timeout: 5000 }).catch(() => {
      throw new Error('no unlock toast after the market handover');
    });
    const toast = await page.textContent('#toast');
    if (shots) await page.screenshot({ path: `${shots}/m1-market-result.png` });
    await page.click('#prompt-choices button[data-choice="next"]');
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'line');
    const caller = (await p.snap()).prompt;
    await p.press('KeyE');
    const after = await p.snap();
    if (after.progress.shift.active?.beat !== 'Q02M') throw new Error('next call did not start Under the stalls');
    await ctx.close();
    return `delivered to Nell at ${s.handoverAt.toFixed(0)} s; “${toast}”; took the next call (${caller.title ?? 'Nell'}), Q02M active; errors ${errors.length}`;
  },

  async crab(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await answerAndBoard(p);
    await p.followArrow((s) => s.vehicle && s.vehicle.x > 290 && s.vehicle.y < 500);
    await p.press('KeyE');
    await p.walkTo({ x: 300, y: 520 });
    await p.walkTo({ x: 314, y: 552 });
    await p.walkTo({ x: 326, y: 552 }, (s) => s.action.kind === 'inspect');
    await p.press('KeyE');
    await page.waitForSelector('#encounter:not([hidden])');
    if (shots) await page.screenshot({ path: `${shots}/m1-encounter.png` });
    await page.click('#enc-choices button[data-act="offer_washer"]');
    await page.waitForTimeout(150);
    let s = await p.snap();
    if (s.progress.encounter.turn !== 1) throw new Error('early washer did not cost a turn');
    await page.click('#enc-choices button[data-act="dim"]');
    await page.waitForTimeout(150);
    await page.click('#enc-choices button[data-act="offer_washer"]');
    await page.waitForSelector('#enc-choices button[data-act="continue"]:not([hidden])');
    await page.click('#enc-choices button[data-act="continue"]');
    await p.walkTo({ x: 314, y: 552 });
    await p.walkTo({ x: 314, y: 500 });
    await p.walkTo({ x: 352, y: 442 }, (x) => x.action.kind === 'lift');
    await p.press('KeyE');
    s = await p.snap();
    if (!s.progress.flags.includes('yard_shutter_open')) throw new Error('shutter did not open');
    await page.waitForTimeout(1300);
    if (shots) await page.screenshot({ path: `${shots}/m1-shutter-open.png` });
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    s = await p.snap();
    const ok = s.progress.flags.includes('yard_shutter_open') && s.progress.roster.includes('clatterjack');
    if (!ok) throw new Error('shutter or recruit lost on reload');
    await ctx.close();
    return `recruited after one wasted turn, lifted the shutter; after reload: shutter open, Clatterjack in roster; errors ${errors.length}`;
  },

  async patrol(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await answerAndBoard(p);
    await p.followArrow((s) => s.vehicle && s.vehicle.x > 250 && s.vehicle.y < 500);
    await p.press('KeyE');
    let s = await p.snap();
    await p.walkTo({ x: s.express.x - 4, y: s.express.y - 18 }, (x) => x.action.kind === 'enter_express');
    await p.press('KeyE');
    s = await p.snap();
    if (!s.pursuit) throw new Error('no heat after taking the express car');
    await page.waitForTimeout(3500);
    const chip = await page.textContent('#heat');
    if (shots) await page.screenshot({ path: `${shots}/m1-patrol.png` });
    await p.press('Escape');
    const a = (await p.snap()).pursuit;
    await page.waitForTimeout(1500);
    const b = (await p.snap()).pursuit;
    if (a.x !== b.x || a.outOfSight !== b.outOfSight) throw new Error('pause did not freeze the chase');
    await page.click('#resume-btn');
    // Sit still: the patrol should box the car in and walk us back to the depot.
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'caught', null, { timeout: 40_000 });
    s = await p.snap();
    await p.press('KeyE');
    const back = await p.snap();
    if (!back.progress.cargo.includes('spare_battery')) throw new Error('battery lost on capture');
    await ctx.close();
    return `heat chip "${chip}"; pause froze the chase; caught and back at the depot on foot with the battery; errors ${errors.length}`;
  },

  async doubletap(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await answerAndBoard(p);
    await p.followArrow((s) => s.vehicle && Math.hypot(s.vehicle.x - MO.x, s.vehicle.y - (MO.y + 60)) < 45);
    await p.press('KeyE');
    await p.walkTo({ x: MO.x, y: MO.y + 20 }, (x) => x.action.kind === 'give');
    await p.press('KeyE');
    // Two taps in the same instant, as a fast finger would.
    await page.evaluate(() => {
      const b = document.querySelector('#prompt-choices button[data-choice="give"]');
      b.click();
      b.click();
    });
    await page.waitForTimeout(400);
    const s = await p.snap();
    if (s.progress.completed.length !== 1 || s.progress.crews.ferry !== 1) throw new Error('double tap paid twice');
    await ctx.close();
    return `one receipt, ferry trust +1; errors ${errors.length}`;
  },

  async interrupt(browser) {
    // A01: hold a key, lose focus, come back. Nothing may move until a fresh press.
    const { ctx, page, errors, p } = await newPage(browser);
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(200);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const a = await p.snap();
    await page.click('#resume-btn');
    await page.waitForTimeout(600);
    const b = await p.snap();
    await page.keyboard.up('ArrowUp');
    const moved = Math.hypot(b.player.x - a.player.x, b.player.y - a.player.y);
    if (a.mode !== 'paused' || moved > 0.5) throw new Error(`moved ${moved.toFixed(1)} px after resume with the key still held`);
    await ctx.close();
    return `paused on blur; 0 px of movement after resume with the key held; errors ${errors.length}`;
  },

  async shift(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await importThroughMenu(page, FIXTURE);
    let s = await p.snap();
    if (s.progress.shift.lead !== 'Q02F') throw new Error(`imported save has lead ${s.progress.shift.lead}`);
    await page.keyboard.press('Escape');
    await page.click('#board-btn');
    await clickChoice(page, 'take');
    const log = [];
    for (let guard = 0; guard < 40; guard++) {
      s = await p.snap();
      if (s.progress.shift.complete) break;
      if (s.prompt) {
        const ids = s.prompt.choices.map((c) => c.id);
        if (s.prompt.kind === 'puzzle') {
          await clickChoice(page, 'sym:waves');
          await clickChoice(page, 'sym:three_rings');
        } else if (s.prompt.kind === 'cutscene') await clickChoice(page, 'log');
        else if (s.prompt.kind === 'close_choice') await clickChoice(page, 'first:mo_vale');
        else if (ids.includes('take')) await clickChoice(page, 'take');
        else await clickChoice(page, ids[0]);
        continue;
      }
      if (s.mode !== 'world') {
        await page.waitForTimeout(200);
        continue;
      }
      const beat = s.progress.shift.active?.beat;
      await goToPin(page, p);
      s = await p.snap();
      log.push(`${beat}:${s.action.verb}`);
      await p.press('KeyE');
      await page.waitForTimeout(250);
    }
    s = await p.snap();
    if (!s.progress.shift.complete) throw new Error(`shift not complete; stopped after ${log.join(' > ')}`);
    if (shots) await page.screenshot({ path: `${shots}/m2-shift-complete.png` });
    while ((await p.snap()).prompt) {
      const pr = (await p.snap()).prompt;
      await clickChoice(page, pr.choices.some((c) => c.id === 'park') ? 'park' : pr.choices[0].id);
    }
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const lede = await page.textContent('#title-recap');
    if (!/Shift one is done/.test(lede)) throw new Error(`no shift-complete line on return: ${lede}`);
    await ctx.close();
    return `${log.length} steps: ${log.join(' > ')}; reload says “${lede.slice(0, 48)}…”; errors ${errors.length}`;
  },

  async lastpost(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await importThroughMenu(page, FIXTURE);
    await page.keyboard.press('Escape');
    await page.click('#board-btn');
    await clickChoice(page, 'quick:last_post');
    await goToPin(page, p, 'quick');
    await p.press('KeyE'); // collect the mail
    let s = await p.snap();
    if (!s.progress.cargo.includes('mail')) throw new Error('no mail collected');
    await goToPin(page, p, 'quick');
    await p.press('KeyE'); // post it
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'quick_result');
    s = await p.snap();
    const best = s.progress.quick.bests.quiet;
    if (best === null) throw new Error('no quiet best recorded');
    if (s.progress.crews.ferry !== 1 || s.progress.crews.market !== -1) throw new Error('quick job changed trust');
    await ctx.close();
    return `Last post quiet best ${best.toFixed(1)} s of simulation; trust unchanged; errors ${errors.length}`;
  },

  async saves(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    await importThroughMenu(page, FIXTURE);
    const before = (await p.snap()).progress;
    await page.keyboard.press('Escape');
    await page.click('#export-btn');
    const text = await page.inputValue('#export-text');
    const file = JSON.parse(text);
    if (file.format !== 'lowbridge-save' || file.envelope.schemaVersion !== SCHEMA_VERSION) throw new Error('bad export');
    await page.click('#import-btn');
    await page.fill('#import-text', '{"format":"lowbridge-save","envelope":{"schemaVersion":99}}');
    await page.click('#import-check');
    const newer = await page.textContent('#import-result');
    await page.fill('#import-text', 'definitely not a save');
    await page.click('#import-check');
    const junk = await page.textContent('#import-result');
    const after = (await p.snap()).progress;
    if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error('a refused import changed the save');
    // Round trip into a fresh profile.
    const second = await newPage(browser);
    await importThroughMenu(second.page, text);
    const moved = (await second.p.snap()).progress;
    if (JSON.stringify(moved) !== JSON.stringify(before)) throw new Error('round trip changed the save');
    await second.ctx.close();
    await ctx.close();
    return `export is schema ${SCHEMA_VERSION}; newer refused (“${newer.slice(0, 40)}…”); junk refused (“${junk.slice(0, 32)}…”); round trip identical; errors ${errors.length}`;
  },

  async offline(browser) {
    const { ctx, page, errors } = await newPage(browser);
    page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.waitForFunction(() => window.lowbridge.saveStatus().offlineReady === true, null, { timeout: 20_000 });
    const label = await page.textContent('#offline-state');
    await ctx.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot(), null, { timeout: 15_000 }).catch(() => {
      throw new Error(`offline reload did not boot: ${errors.join(' | ').slice(0, 400)}`);
    });
    const build = await page.evaluate(() => window.lowbridge.build);
    const caches = await page.evaluate(async () => (await window.caches.keys()).filter((k) => k.startsWith('lowbridge-')));
    await ctx.close();
    return `“${label}”; reloaded offline into ${build}; caches ${caches.join(', ')}; errors ${errors.length}`;
  },

  async freeplay(browser) {
    const { ctx, page, errors, p } = await newPage(browser);
    const log = [];
    await page.evaluate(() => {
      window.__events = [];
      window.addEventListener('lowbridge:event', (e) => window.__events.push(e.detail));
    });
    const events = () => page.evaluate(() => window.__events);
    // Walk through the pigeons by the depot.
    await p.walkTo({ x: 92, y: 470 }, (s) => s.pigeons.find((f) => f.id === 'depot').onGround === 0, 15_000);
    let s = await p.snap();
    if (s.pigeons.find((f) => f.id === 'depot').onGround !== 0) throw new Error('depot pigeons did not scatter');
    if (shots) await page.screenshot({ path: `${shots}/fp-pigeons.png` });
    log.push('pigeons scattered');
    // Into the van, a toot of the horn, then over to Body & Paint.
    await p.walkTo({ x: 70, y: 664 }, (x) => x.action.kind === 'enter_van');
    await p.press('KeyE');
    await p.press('KeyH');
    const BAY = { x: 720, y: 588 };
    const onBay = (x) => x.vehicle && Math.hypot(x.vehicle.x - BAY.x, x.vehicle.y - BAY.y) < 16;
    await p.followArrow(onBay, 120_000, 'paint');
    s = await p.snap();
    for (let i = 0; i < 3 && s.action.kind !== 'paint'; i++) {
      // Overshot: back up and creep onto the forecourt bay again.
      await p.hold(new Set(['Space']));
      await page.waitForTimeout(700);
      await p.hold(new Set());
      await p.followArrow(onBay, 20_000, 'paint');
      s = await p.snap();
    }
    if (s.action.kind !== 'paint') throw new Error(`no paint shop at ${Math.round(s.vehicle.x)},${Math.round(s.vehicle.y)}: ${s.action.verb}`);
    await p.press('KeyE');
    await page.waitForSelector('#shop:not([hidden])');
    await page.click('#shop-parts button[data-item="vanBody:red"]');
    await page.click('#shop-parts button[data-item="vanStripe:cream"]');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.style.vanBody === 'red');
    // A locked colour explains itself instead of applying.
    await page.click('#shop-parts button[data-item="vanBody:black"]', { force: true });
    const why = await page.textContent('#shop-status');
    if (!/horn 25 times/.test(why)) throw new Error(`locked paint gave no reason: ${why}`);
    if (shots) await page.screenshot({ path: `${shots}/fp-paint-shop.png` });
    await page.click('#shop-done');
    s = await p.snap();
    if (s.mode !== 'world' || s.progress.style.vanStripe !== 'cream') throw new Error('paint did not save');
    log.push('van painted red with a cream stripe');
    if (shots) await page.screenshot({ path: `${shots}/fp-painted-van.png` });
    // Out, across Station Road to Second Thread.
    await p.press('KeyE');
    await p.walkTo({ x: 672, y: 432 }, (x) => x.action.kind === 'tailor', 30_000);
    s = await p.snap();
    if (s.action.kind !== 'tailor') throw new Error(`no tailor: player ${Math.round(s.player.x)},${Math.round(s.player.y)} ${s.action.verb}`);
    await p.press('KeyE');
    await page.waitForSelector('#shop:not([hidden])');
    await page.click('#shop-parts button[data-item="jacket:teal"]');
    await page.click('#shop-parts button[data-item="hat:beanie"]');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.style.hat === 'beanie');
    if (shots) await page.screenshot({ path: `${shots}/fp-tailor.png` });
    await page.keyboard.press('Escape');
    s = await p.snap();
    if (s.mode !== 'world' || s.progress.style.jacket !== 'teal') throw new Error('Escape did not close the shop, or the jacket did not save');
    log.push('teal jacket and red beanie');
    // Find someone to talk to.
    let chatted = false;
    for (let i = 0; i < 4 && !chatted; i++) {
      s = await p.snap();
      const near = [...s.people].sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y))[0];
      const t0 = Date.now();
      while (Date.now() - t0 < 15_000) {
        const x = await p.snap();
        if (x.action.kind === 'talk_ped') break;
        const who = x.people.find((q) => q.id === near.id);
        await p.walkTo({ x: who.x, y: who.y }, (y) => y.action.kind === 'talk_ped', 600);
      }
      s = await p.snap();
      if (s.action.kind === 'talk_ped') {
        await p.press('KeyE');
        const card = await page.textContent('#prompt-speaker');
        await p.press('KeyE');
        log.push(`talked to ${card}`);
        chatted = true;
      }
    }
    if (!chatted) throw new Error('could not catch anyone to talk to');
    await page.waitForTimeout(2600);
    s = await p.snap();
    const st = s.progress.stats;
    if (st.honks < 1 || st.pigeons < 6 || st.chats < 1) throw new Error(`stats not saved: ${JSON.stringify(st)}`);
    // The journal counts it all.
    await page.keyboard.press('Escape');
    const journal = await page.textContent('#journal');
    if (!/Around town/.test(journal)) throw new Error('no Around town row');
    if (shots) await page.screenshot({ path: `${shots}/fp-journal.png` });
    const ev = await events();
    // Reload: the looks are in the save, not the browser.
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const back = (await p.snap()).progress.style;
    if (back.vanBody !== 'red' || back.hat !== 'beanie') throw new Error(`style lost on reload: ${JSON.stringify(back)}`);
    await ctx.close();
    return `${log.join('; ')}; stats ${JSON.stringify(st)}; ${ev.filter((e) => e.type === 'pigeons').length} pigeon events; style kept on reload; errors ${errors.length}`;
  },

  async nostorage(browser) {
    // The Claude app on iPhone: IndexedDB is there but every write is refused.
    const breakIdb = () => {
      IDBDatabase.prototype.transaction = function () {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      };
    };
    // With the test page's save slot (faked here with sessionStorage, which survives a reload).
    const hostSlot = () => {
      const key = 'fake-host-slot';
      const read = () => JSON.parse(sessionStorage.getItem(key) || '{"current":null,"previous":null}');
      window.lowbridgeHostStore = Promise.resolve({
        async load() { return read().current; },
        async loadPrevious() { return read().previous; },
        async commit(expected, next) {
          const b = read();
          if ((b.current ? b.current.revision : 0) !== expected) return { ok: false, reason: 'conflict', current: b.current };
          sessionStorage.setItem(key, JSON.stringify({ current: next, previous: b.current }));
          return { ok: true, envelope: next };
        },
        async clear() { sessionStorage.removeItem(key); },
      });
    };
    const results = [];
    for (const host of [true, false]) {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
      await ctx.addInitScript(breakIdb);
      if (host) await ctx.addInitScript(hostSlot);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url);
      await page.waitForFunction(() => window.lowbridge?.snapshot());
      const where = await page.evaluate(() => window.lowbridge.saveStatus().where);
      const next = await page.textContent('#title-next');
      await start(page);
      const p = player(page);
      await p.walkTo({ x: 92, y: 566 }, (s) => s.action.kind === 'answer');
      await p.press('KeyE');
      await p.press('KeyE');
      await page.waitForTimeout(300);
      const bar = await page.isVisible('#savebar');
      if (bar) throw new Error(`red save bar shown (${host ? 'host slot' : 'no storage'})`);
      if ((await p.snap()).progress.story.stage !== 'carrying') throw new Error('answering did not take');
      if (host) {
        if (where !== 'host' || !/test page/.test(next)) throw new Error(`expected the host slot, got ${where}: ${next}`);
        await page.reload();
        await page.waitForFunction(() => window.lowbridge?.snapshot());
        const back = await page.textContent('#title-eyebrow');
        const stage = (await p.snap()).progress.story.stage;
        if (stage !== 'carrying') throw new Error(`host slot lost progress on reload (${stage}, “${back}”)`);
        results.push(`host slot: saved, reload says “${back}”`);
      } else {
        if (where !== 'memory' || !/can’t save/.test(next)) throw new Error(`expected memory, got ${where}: ${next}`);
        results.push(`no storage: start screen says “${next.slice(next.indexOf('This'), next.indexOf('This') + 24)}…”, no red bar`);
      }
      if (errors.length) throw new Error(errors.join(' | '));
      await ctx.close();
    }
    return results.join('; ');
  },

  async restore(browser) {
    // iPhone clears a site's storage after a week or so. The host page's copy brings the game back.
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const old = saveAt(progressAt('nell_price', 'Q05', -1));
    await ctx.addInitScript((env) => {
      const key = 'fake-host';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ current: { ...env, revision: 47, slot: 'november' } }));
      const read = () => JSON.parse(localStorage.getItem(key));
      window.lowbridgeHostStore = Promise.resolve({
        load: async () => read().current,
        loadPrevious: async () => null,
        commit: async () => ({ ok: false, reason: 'error', message: 'not used' }),
        clear: async () => {},
        put: async (e) => localStorage.setItem(key, JSON.stringify({ current: e })),
      });
    }, old);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const eyebrow = await page.textContent('#title-eyebrow');
    if (!/backup/.test(eyebrow)) throw new Error(`not restored: “${eyebrow}”`);
    await start(page);
    const p = player(page);
    if ((await p.snap()).progress.recipient !== 'nell_price') throw new Error('restored the wrong game');
    // New progress reaches the copy too.
    await p.walkTo({ x: 92, y: 470 }, (s) => s.pigeons.find((f) => f.id === 'depot').onGround === 0, 10_000);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('fake-host')).current.progress.stats.pigeons >= 6, null, { timeout: 8000 });
    // A game put away on purpose stays away.
    await page.keyboard.press('Escape');
    await page.click('#new-game-btn');
    await Promise.all([page.waitForEvent('load'), page.click('#new-game-yes')]);
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const fresh = await page.evaluate(() => window.lowbridge.snapshot().progress.story.stage);
    if (fresh !== 'offered') throw new Error('New game brought the old one back');
    await ctx.close();
    return `“${eyebrow.slice(0, 40)}…”; new progress copied; New game stays new; errors ${errors.length}`;
  },

  async daily(browser) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    await page.click('#title-daily');
    const p = player(page);
    let s = await p.snap();
    if (!s.daily || s.daily.left.length !== 8) throw new Error('no round started from the title');
    await page.waitForFunction(() => window.lowbridge.snapshot().daily.count <= 0, null, { timeout: 25_000 });
    await p.followArrow((x) => !x.daily || x.daily.finished, 150_000);
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'daily_result', null, { timeout: 8000 }).catch(async () => {
      throw new Error(`round not finished: ${JSON.stringify((await p.snap()).daily)}`);
    });
    const title = await page.textContent('#prompt-title');
    await sizes(page, 'daily-result');
    await clickChoice(page, 'share');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    if (!/Lowbridge Daily Round/.test(copied) || !/lowbridge\/$/.test(copied)) throw new Error(`shared “${copied}”`);
    await clickChoice(page, 'daily_done');
    s = await p.snap();
    if (s.daily || s.locomotion !== 'foot' || s.progress.story.stage !== 'offered') throw new Error('the round did not hand the town back');
    await ctx.close();
    return `${title}; shared “${copied.split('\n').join(' / ')}”; story untouched; errors ${errors.length}`;
  },

  async steering(browser) {
    // Picked in the menu, kept with the save, and back after the browser forgets everything about the site.
    const ctx = await browser.newContext({ viewport: { width: 402, height: 758 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => {
      const read = () => JSON.parse(localStorage.getItem('fake-host') ?? '{"current":null}');
      window.lowbridgeHostStore = Promise.resolve({
        load: async () => read().current,
        loadPrevious: async () => null,
        commit: async () => ({ ok: false, reason: 'error', message: 'not used' }),
        clear: async () => {},
        put: async (e) => localStorage.setItem('fake-host', JSON.stringify({ current: e })),
      });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await start(page);
    const p = player(page);
    const first = (await p.snap()).preset;
    if (first !== 'pad') throw new Error(`a new player starts with “${first}”`);
    const padIsOn = () => page.evaluate(() => {
      const mid = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.left + r.width / 2; };
      return mid('pad-base') > innerWidth / 2 ? 'right' : 'left';
    });
    if ((await padIsOn()) !== 'right') throw new Error('the pad does not start on the right');
    await page.tap('#pause-btn');
    await page.waitForTimeout(600);
    await page.tap('.preset:has([value="steer"])');
    await page.tap('.preset:has([value="left"])');
    if ((await p.snap()).preset !== 'steer') throw new Error('the menu did not change the steering');
    await page.waitForFunction(() => {
      const kept = JSON.parse(localStorage.getItem('fake-host') ?? '{}').current?.prefs;
      return kept?.preset === 'steer' && kept.side === 'left';
    }, null, { timeout: 8000 });
    await page.goto('about:blank');
    const other = await ctx.newPage();
    await other.goto(`${url}manifest.webmanifest`).catch(() => {});
    await other.evaluate(async () => {
      for (const k of Object.keys(localStorage)) if (k !== 'fake-host') localStorage.removeItem(k);
      await new Promise((done) => {
        const del = indexedDB.deleteDatabase('lowbridge');
        del.onsuccess = del.onerror = del.onblocked = done;
      });
    });
    await other.close();
    await page.goto(url);
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const back = (await p.snap()).preset;
    if (back !== 'steer') throw new Error(`after a wipe the steering is “${back}”`);
    await start(page);
    await page.waitForTimeout(2500);
    if ((await padIsOn()) !== 'left') throw new Error('the pad went back to the right after a wipe');
    const copy = await page.evaluate(() => JSON.parse(localStorage.getItem('fake-host')).current.prefs.preset);
    if (copy !== 'steer') throw new Error('the copy lost the choice on the way back');
    await ctx.close();
    return `starts on One thumb, pad right; Wheel and pad left chosen, kept with the save, back after a wipe; errors ${errors.length}`;
  },

  async silent(browser) {
    // 24 December, on an iPhone: storage took a save and never answered. The van died after the last drop, with no card.
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript(() => {
      const real = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (stores, mode, opts) {
        if (!window.__silent || mode !== 'readwrite') return real.call(this, stores, mode, opts);
        return { objectStore: () => ({ get: () => ({}), put() {}, delete() {}, clear() {} }), abort() {} };
      };
      window.__log = [];
      window.addEventListener('lowbridge:event', (e) => window.__log.push(e.detail));
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.lowbridge?.snapshot() && window.lowbridge.saveStatus().status === 'saved');
    await page.evaluate(() => (window.__silent = true));
    await page.click('#title-daily');
    const p = player(page);
    await page.waitForFunction(() => window.lowbridge.snapshot().daily?.count <= 0, null, { timeout: 25_000 });
    await p.followArrow((x) => !x.daily || x.daily.finished, 150_000);
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'daily_result', null, { timeout: 5000 });
    const title = await page.textContent('#prompt-title');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.daily.runs === 1, null, { timeout: 15_000 });
    const moved = await page.evaluate(() => window.__log.find((e) => e.type === 'save_moved'));
    if (moved?.to !== 'device-spare') throw new Error(`saves did not move: ${JSON.stringify(moved)}`);
    if (!(await page.evaluate(() => document.getElementById('savebar').hidden))) throw new Error('the red bar is up although the spare took the save');
    // The next visit, with storage working again, carries on from the spare.
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot() && window.lowbridge.saveStatus().status === 'saved');
    const next = await page.evaluate(() => ({ runs: window.lowbridge.snapshot().progress.daily.runs, spare: localStorage.getItem('lowbridge.spare.v1') }));
    if (next.runs !== 1 || next.spare) throw new Error(`next visit: ${JSON.stringify(next).slice(0, 200)}`);
    await ctx.close();
    return `${title} with storage silent; kept by the spare; back on the next visit; errors ${errors.length}`;
  },

  async wiped(browser) {
    // Storage cleared under a running game: the game in play is written again, without a word to the player.
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript(() => {
      window.__log = [];
      window.addEventListener('lowbridge:event', (e) => window.__log.push(e.detail));
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.lowbridge?.snapshot() && window.lowbridge.saveStatus().status === 'saved');
    await start(page);
    await page.evaluate(() => new Promise((done, fail) => {
      const open = indexedDB.open('lowbridge');
      open.onerror = fail;
      open.onsuccess = () => {
        const tx = open.result.transaction('saves', 'readwrite');
        tx.objectStore('saves').clear();
        tx.oncomplete = () => (open.result.close(), done());
      };
    }));
    const p = player(page);
    await p.walkTo({ x: 92, y: 566 }, (s) => s.action.kind === 'answer');
    await p.press('KeyE');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.story.stage === 'carrying', null, { timeout: 6000 });
    const log = await page.evaluate(() => window.__log.filter((e) => e.type === 'save_repaired').length);
    if (log !== 1) throw new Error(`repaired ${log} times`);
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const stage = await page.evaluate(() => window.lowbridge.snapshot().progress.story.stage);
    if (stage !== 'carrying') throw new Error(`after a reload the story is “${stage}”`);
    await ctx.close();
    return `story carried on and survived a reload; errors ${errors.length}`;
  },

  async tilldoor(browser) {
    const { ctx, page, errors, p } = await seeded(browser, saveAt(progressAt('nell_price', 'Q05', 1), { player: { x: 880, y: 56 } }));
    const t0 = Date.now();
    while (Date.now() - t0 < 50_000) {
      const s = await p.snap();
      if (s.progress.shift.active?.step !== 1) break;
      const c = s.tail ?? s.player;
      if (Math.hypot(c.x - s.player.x, c.y - s.player.y) > 45) await p.walkTo(c, (x) => !x.tail || Math.hypot(x.tail.x - x.player.x, x.tail.y - x.player.y) < 40, 700);
      else await page.waitForTimeout(80);
    }
    let s = await p.snap();
    if (s.progress.shift.active?.step !== 2) throw new Error(`lost the coin: ${JSON.stringify(s.tail)}`);
    await p.walkTo({ x: 662, y: 164 }, (x) => x.action.kind === 'step');
    await p.press('KeyE');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.flags.includes('service_stair_open'));
    await p.walkTo({ x: 661, y: 172 });
    await p.walkTo({ x: 661, y: 204 }, (x) => x.player.y > 196 && x.action.kind === 'step');
    await p.press('KeyE');
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'beat_done', null, { timeout: 8000 }).catch(() => undefined);
    s = await p.snap();
    if (s.prompt?.kind !== 'beat_done' || s.progress.shift.lead !== 'Q06F') throw new Error(`ended with ${JSON.stringify(s.prompt)} ${s.progress.shift.lead}`);
    await ctx.close();
    return `tailed the coin to the stair, opened it and walked through; next call is Mo's; errors ${errors.length}`;
  },

  async reedling(browser) {
    const { ctx, page, errors, p } = await seeded(browser, saveAt(progressAt('mo_vale', 'Q07', 0), { player: { x: 112, y: 40 } }), { hasTouch: true, isMobile: true });
    await page.tap('#act-btn');
    await page.waitForSelector('#echo:not([hidden])');
    // One wrong answer first: it only asks again.
    const t0 = Date.now();
    while (Date.now() - t0 < 45_000) {
      const e = (await p.snap()).echo;
      if (!e || e.state === 'done') break;
      if (e.state !== 'reply') {
        await page.waitForTimeout(120);
        continue;
      }
      const want = e.rings[e.given.length];
      await page.tap(`#echo-pads button[data-pad="${e.misses ? want : (want + 1) % 3}"]`);
      await page.waitForTimeout(60);
    }
    const s = await p.snap();
    if (s.echo?.state !== 'done' || s.echo.misses !== 1 || !s.progress.roster.includes('reedling')) throw new Error(JSON.stringify(s.echo));
    await page.tap('#echo-leave');
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'beat_done');
    await clickChoice(page, 'park');
    // Swap it in from the menu.
    await page.click('#crew-cards button:nth-of-type(3)');
    await page.waitForFunction(() => window.lowbridge.snapshot().progress.team.includes('reedling'));
    const team = (await p.snap()).progress.team;
    await ctx.close();
    return `one miss forgiven, three rounds rung back, Reedling joined; team now ${team.join(' + ')}; errors ${errors.length}`;
  },

  async ada(browser) {
    const { ctx, page, errors, p } = await seeded(browser, saveAt(progressAt('mo_vale', 'Q08', 1), { player: { x: 878, y: 160 } }), { hasTouch: true, isMobile: true });
    await page.tap('#act-btn');
    await page.waitForSelector('#contest:not([hidden])');
    await page.waitForTimeout(500);
    if (!(await p.snap()).contest) throw new Error('the opening tap also pressed Leave');
    const answer = { Strike: 'brace', Brace: 'brace', 'Winding up': 'strike', Slam: 'brace', 'Off balance': 'strike' };
    let turns = 0;
    while (turns < 40 && !(await p.snap()).contest.over) {
      const cue = await page.textContent('#ct-intent-name');
      await page.tap(`#ct-moves button[data-move="${answer[cue]}"]`, { timeout: 2000 }).catch(() => undefined);
      turns++;
      // The winning blow is saved before it is shown.
      await page.waitForTimeout(150);
    }
    if ((await p.snap()).contest.over !== 'won') throw new Error('following the cues did not win');
    await page.tap('#ct-done');
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'beat_done');
    const flags = (await p.snap()).progress.flags;
    if (!flags.includes('goods_tunnel_open') || !flags.includes('riverside_mark')) throw new Error('no badge');
    await ctx.close();
    return `won in ${turns} turns by reading the cues; badge on, tunnel open; errors ${errors.length}`;
  },

  async flood(browser) {
    const { ctx, page, errors, p } = await seeded(browser, saveAt(progressAt('nell_price', 'Q10', 0), { player: { x: 98, y: 600 } }));
    await p.press('KeyE');
    await page.waitForFunction(() => window.lowbridge.snapshot().tide);
    await p.walkTo({ x: 60, y: 660 }, (x) => x.action.kind === 'enter_van');
    await p.press('KeyE');
    await p.followArrow((x) => !x.tide || x.tide.lit.length === 4 || x.mode === 'prompt', 150_000);
    await page.waitForFunction(() => window.lowbridge.snapshot().prompt?.kind === 'finale', null, { timeout: 6000 }).catch(async () => {
      const s = await p.snap();
      throw new Error(`no finale: ${JSON.stringify(s.tide)} ${s.prompt?.title} at ${Math.round(s.van.x)},${Math.round(s.van.y)}`);
    });
    const time = (await p.snap()).simTime;
    await sizes(page, 'finale');
    for (let i = 0; i < 3; i++) await clickChoice(page, 'ok');
    if ((await p.snap()).prompt?.kind !== 'chapter_end') throw new Error('no chapter card');
    await sizes(page, 'chapter-end');
    await clickChoice(page, 'close');
    await page.reload();
    await page.waitForFunction(() => window.lowbridge?.snapshot());
    const next = await page.textContent('#title-next');
    if (!/Chapter one complete/.test(next)) throw new Error(`after reload: ${next}`);
    await ctx.close();
    return `four lamps in ${time.toFixed(0)} s, finale and chapter card, still complete after a reload; errors ${errors.length}`;
  },

  async failsave(browser) {
    const { ctx, page, errors, p } = await newPage(browser, '?failsave=1');
    await p.walkTo({ x: 92, y: 566 }, (s) => s.action.kind === 'answer');
    await p.press('KeyE');
    await page.waitForSelector('#savebar:not([hidden])');
    const s = await p.snap();
    if (s.progress.story.stage !== 'offered') throw new Error('state changed without a save');
    if (shots) await page.screenshot({ path: `${shots}/m1-failsave.png` });
    await ctx.close();
    return `"Progress hasn’t saved" shown; nothing changed; errors ${errors.length}`;
  },
};

const browser = await chromium.launch();
let failed = 0;
const queue = Object.entries(scenarios).filter(([name]) => !only || only.includes(name));
// Each scenario has its own browser profile, so a few can run side by side.
const jobs = Math.max(1, Number(process.env.SMOKE_JOBS ?? 2));
await Promise.all(
  Array.from({ length: jobs }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, fn] = next;
      const t0 = Date.now();
      try {
        console.log(`PASS ${name}: ${await fn(browser)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      } catch (err) {
        failed++;
        console.log(`FAIL ${name}: ${err.message.split('\n').slice(0, 4).join(' | ')}`);
      }
    }
  }),
);
await browser.close();
console.log(failed ? `Smoke: ${failed} failed` : 'Smoke: pass');
process.exit(failed ? 1 : 0);

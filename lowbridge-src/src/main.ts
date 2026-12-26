import Phaser from 'phaser';
import './style.css';
import { DEFAULT_JACKET, JACKETS } from './art.ts';
import { createSfx } from './audio.ts';
import type { SheetInfo } from './hud.ts';
import { createHud } from './hud.ts';
import { createInput } from './input.ts';
import type { SteeringPreset } from './rules/controls.ts';
import { PRESETS } from './rules/controls.ts';
import { buildRiverside } from './rules/map.ts';
import type { Progress } from './rules/progress.ts';
import { initialProgress, isUnlocked, returnSummary } from './rules/progress.ts';
import { UNLOCKS, VAN_BODIES, VAN_STRIPES } from './rules/content.ts';
import { MEDALS, clock, shareText } from './rules/daily.ts';
import type { Checkpoint, SaveEnvelope, SaveStore } from './rules/save.ts';
import { SCHEMA_VERSION, SaveController, checkImport, createIdbStore, createMemoryStore, createSpare, exportSave, validateEnvelope, withLimit } from './rules/save.ts';
import { BackupMirror, pickSave, progressWeight } from './rules/backup.ts';
import { startOffline } from './offline.ts';
import { codeInHash, decodeSave, encodeSave, saveLink } from './savelink.ts';
import type { Commit, Session, WorldEvent } from './rules/session.ts';
import {
  canStartDaily,
  checkpoint,
  choose,
  chooseTeam,
  contestLeave,
  contestMove,
  contestRetry,
  createSession,
  echoAgain,
  echoHeard,
  echoLeave,
  echoTap,
  encounterChoose,
  endDaily,
  horn,
  interact,
  openBoard,
  pause,
  phoneRinging,
  rainLevel,
  resume,
  settled,
  shopChoose,
  shopClose,
  snapshot,
  startDaily,
} from './rules/session.ts';
import type { Mood } from './music.ts';
import { createMusic } from './music.ts';
import { StreetScene } from './scene.ts';
import { createTitleArt } from './title.ts';
import type { PadSide } from './settings.ts';
import { cleanSettings, hasSettings, loadSettings, saveSettings, systemPrefersReducedMotion } from './settings.ts';

const BUILD = __BUILD_ID__;
const params = new URLSearchParams(window.location.search);
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const map = buildRiverside();
/** False on a first visit, and in the Claude app every time, because it clears what pages store. */
const settingsKept = hasSettings();
const settings = loadSettings();
const sfx = createSfx();
sfx.setMuted(settings.muted);
const music = createMusic();
music.setOn(settings.music && !settings.muted);
/** Sound needs a gesture. The first one starts everything. */
function wakeSound(): void {
  sfx.unlock();
  const bus = sfx.bus();
  if (bus) music.start(bus.ctx, bus.master);
}

let touch = (() => {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
})();
const reduceMotion = () => settings.reduceMotion ?? systemPrefersReducedMotion();

// ------------------------------------------------------------------ saving

function makeStore(): { store: SaveStore; note: string } {
  if (params.has('failsave')) {
    return { store: createMemoryStore({ failWrites: true }), note: 'Test mode: saving is switched off (?failsave).' };
  }
  try {
    if (window.indexedDB) return { store: createIdbStore(window.indexedDB), note: '' };
  } catch {
    // Fall through to memory.
  }
  return { store: createMemoryStore(), note: 'This browser can’t keep progress. It lasts until you close the page.' };
}

let { store, note: storageNote } = makeStore();
let saves = new SaveController(store);
/** The same device's simple storage: a stand-in for the rest of a visit if its database stops answering. */
const localSpare = createSpare(() => window.localStorage);
/** Where progress is kept: this browser, a store the host page offers (the claude.ai test page), or nowhere. */
let saveWhere: 'device' | 'host' | 'memory' = 'device';
/** Seconds between position checkpoints during ordinary play. */
let checkpointEvery = 5;

/** A save slot the host page offers: the claude.ai test page keeps one per viewer. */
type HostStore = SaveStore & { put?(envelope: SaveEnvelope): Promise<void> };
const hostOffer = (window as { lowbridgeHostStore?: Promise<HostStore | null> }).lowbridgeHostStore;
const hostStore = (): Promise<HostStore | null> =>
  hostOffer
    ? Promise.race([hostOffer.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 8000))])
    : Promise.resolve(null);
let mirror: BackupMirror | null = null;

/** Keep a second copy with the host page, so a cleared browser doesn't lose the game. */
function mirrorTo(host: HostStore | null): void {
  if (!host?.put || saveWhere !== 'device' || mirror) return;
  mirror = new BackupMirror({ put: (e) => host.put!(e) });
  saves.onSaved = (e) => mirror?.saved(e);
}

/** What the test page's log can't see from outside: how saving is going. */
const report = (detail: Record<string, unknown>) =>
  window.dispatchEvent(new CustomEvent('lowbridge:event', { detail: { ...detail, simTime: session ? Number(session.simTime.toFixed(2)) : 0, build: BUILD } }));

/** Give the save controller somewhere to go if this browser's storage fails or goes quiet mid-visit. */
function backUp(c: SaveController): void {
  c.prefs = () => ({ preset: settings.preset, side: settings.side, muted: settings.muted, music: settings.music, reduceMotion: settings.reduceMotion, tips: settings.tips });
  let why = '';
  /** Log the move once, when the first copy has arrived somewhere. */
  const arrived = (to: 'host' | 'device-spare') => {
    if (why) report({ type: 'save_moved', to, why: why.slice(0, 200), revision: c.revision });
    why = '';
  };
  c.spare = {
    async put(e) {
      const host = saveWhere === 'device' ? await withLimit(hostStore(), 3000, () => null) : null;
      if (host?.put && (await withLimit(host.put(e).then(() => true).catch(() => false), 4000, () => false))) return arrived('host');
      await localSpare.put(e);
      arrived('device-spare');
    },
  };
  c.onMoved = (reason) => {
    why = reason || 'unknown';
    mirror = null;
    checkpointEvery = 15;
    storageNote = hostOffer ? 'This phone’s storage stopped answering, so saves go to the test page for now.' : 'This phone’s storage stopped answering, so a spare copy is kept for now.';
  };
  c.onRepaired = (found, expected) => report({ type: 'save_repaired', found, expected });
  c.onSlow = () => hud.toast('Saving…', 2);
}

/** Ask the browser not to clear this site's storage. Installed to the Home Screen, iPhone agrees. */
async function askToPersist(): Promise<void> {
  try {
    const kept = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
    byId('keep-safe').hidden = kept || mirror !== null;
  } catch {
    // Not offered here.
  }
}

/**
 * Some embedded browsers (the Claude app's page viewer on iPhone) expose IndexedDB but every
 * write fails. Find that out before play starts, then save to the host page's store if it
 * offers one, or keep progress in memory and say so on the start screen.
 */
async function pickStore(): Promise<void> {
  if (params.has('failsave')) return;
  if (store.probe && (await store.probe())) {
    backUp(saves);
    return;
  }
  const hosted = await hostStore();
  if (hosted) {
    store = hosted;
    saves = new SaveController(store);
    backUp(saves);
    saveWhere = 'host';
    checkpointEvery = 15;
    storageNote = 'Saving to the test page, because this view has no browser storage.';
    return;
  }
  store = createMemoryStore();
  saves = new SaveController(store);
  saveWhere = 'memory';
  storageNote = 'This view can’t save on this device. Progress lasts until you close it; Pause → Your save → Export keeps a copy.';
}
/** This device has forgotten its settings, but the save remembers them. */
function adoptPrefs(raw: unknown): void {
  if (settingsKept || !raw || typeof raw !== 'object') return;
  Object.assign(settings, cleanSettings({ ...settings, ...raw }));
  saveSettings(settings);
  sfx.setMuted(settings.muted);
  music.setOn(settings.music && !settings.muted);
  byId<HTMLInputElement>('reduce-motion').checked = reduceMotion();
  hud.syncSettings(settings);
}

let session: Session;
let scene: StreetScene | null = null;

const commit: Commit = async (progress) => {
  const ok = await saves.write(progress, checkpoint(session));
  updateSaveState();
  if (ok) return 'ok';
  return saves.status === 'failed' ? 'failed' : 'conflict';
};

function updateSaveState() {
  const failed = saves.status === 'failed';
  const text = failed ? 'progress hasn’t saved' : saves.status === 'saved' ? `saved (revision ${saves.revision})` : 'not saved yet';
  hud.setSaveState(storageNote ? `${text} · ${storageNote}` : text, failed);
}

function saveCheckpoint(): void {
  if (!session) return;
  void saves.writeCheckpoint(() => checkpoint(session)).then(updateSaveState);
}

// -------------------------------------------------------------------- HUD

const hud = createHud({
  onChoose: (id) => {
    if (id === 'share') void shareCard();
    void choose(session, id);
  },
  onContest: (move) => void contestMove(session, move),
  onContestEnd: (again) => {
    if (again) contestRetry(session);
    else {
      input.clear();
      contestLeave(session);
      scene?.resetTime();
    }
  },
  onEcho: (pad) => void echoTap(session, pad),
  onEchoHeard: () => echoHeard(session),
  onEchoAgain: () => echoAgain(session),
  onEchoLeave: () => {
    input.clear();
    echoLeave(session);
    scene?.resetTime();
  },
  ring: (pad) => sfx.ring(pad),
  onFinale: (showing) => {
    const el = byId<HTMLCanvasElement>('finale-art');
    el.hidden = !showing;
    if (showing) {
      const st = session.progress.style;
      finaleArt ??= createTitleArt(el, reduceMotion);
      finaleArt.setScene('finale');
      finaleArt.setVan(VAN_BODIES.find((b) => b.id === st.vanBody)?.fill ?? '#e6dcc0', VAN_STRIPES.find((b) => b.id === st.vanStripe)?.fill ?? '#2f7f7a');
      finaleArt.start();
    } else finaleArt?.stop();
  },
  onTeam: (team) =>
    void chooseTeam(session, team).then(() => {
      hud.showSheet(sheetFor('pause', session.progress), session.progress, true);
      sfx.chime();
    }),
  onEncounter: (action) => void encounterChoose(session, action),
  onRetrySave: () => {
    const retry = session.saveFailed?.retry;
    if (retry) void retry().then(updateSaveState);
    else saveCheckpoint();
  },
  onShop: (part, id) => {
    sfx.unlock();
    void shopChoose(session, part, id).then(() => {
      if (session.progress.style[part] !== id) return;
      if (part === 'vanBody' || part === 'vanStripe') sfx.rumble();
      else sfx.door();
      window.dispatchEvent(new CustomEvent('lowbridge:event', { detail: { type: 'style', part, id, simTime: Number(session.simTime.toFixed(2)), build: BUILD } }));
    });
  },
  onShopClose: () => {
    input.clear();
    shopClose(session);
    scene?.resetTime();
    saveCheckpoint();
  },
});

/** Today where the player is. Everyone on the same date drives the same round. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Start today's round from wherever it was asked for, or say why not. */
function playDaily(): void {
  if (!session) return;
  const why = canStartDaily(session);
  if (why) {
    byId('title-next').textContent = why;
    hud.toast(why, 4);
    return;
  }
  closeSheet();
  startDaily(session, today());
  scene?.resetTime();
}

/** Send the card on screen: a Daily Round result, or the end of the chapter. */
async function shareCard(): Promise<void> {
  const pr = session.prompts[0];
  if (!pr) return;
  const best = session.daily?.best;
  const text =
    pr.kind === 'daily_result' && session.daily && best
      ? shareText(session.daily.date, best)
      : `I got Riverside through the high water: four lamps, one van, ${session.progress.stats.pigeons} startled pigeons.\nLowbridge After Dark`;
  // The test page is private, so a link from there would go nowhere.
  const done = await shareOrCopy({ title: 'Lowbridge After Dark', text, url: hostOffer ? undefined : `${window.location.origin}${window.location.pathname}` });
  if (done === 'copied') hud.toast('Copied. Paste it to someone who thinks they can drive.', 4);
  if (done === 'none') hud.toast('Nothing sent.', 2);
}

function sheetFor(kind: 'start' | 'pause' | 'parked', p: Progress): SheetInfo {
  const sum = returnSummary(p);
  if (kind === 'parked') {
    return { eyebrow: 'Parked up', title: 'See you next shift', lede: sum.recall, next: sum.next, button: 'Keep driving' };
  }
  if (kind === 'pause') {
    return { eyebrow: 'Paused', title: 'Lowbridge After Dark', lede: sum.recall, next: sum.next, button: 'Resume' };
  }
  if (welcome === 'newer') {
    return {
      eyebrow: 'Save from a newer version',
      title: 'Lowbridge After Dark',
      lede: 'This device has a save from a newer version of the game. It has been left untouched. This session won’t save.',
      next: '',
      button: 'Play without saving',
    };
  }
  if (welcome === 'back' || welcome === 'recovered' || welcome === 'restored') {
    return {
      eyebrow:
        welcome === 'recovered'
          ? 'Recovered your last good save'
          : welcome === 'restored'
            ? 'Welcome back · your phone had cleared this save, so here’s the backup'
            : 'Welcome back',
      title: 'Lowbridge After Dark',
      lede: sum.recall,
      next: sum.next,
      button: 'Resume',
    };
  }
  return {
    eyebrow: 'Riverside · shift one',
    title: 'Lowbridge After Dark',
    lede: 'You drive nights for the depot in a British river town. Two crews need the same spare battery, and something small is living in the ticket machine.',
    next:
      saveWhere === 'device'
        ? 'About 5 minutes to a delivery. Progress saves on this device.'
        : saveWhere === 'host'
          ? 'About 5 minutes to a delivery. Progress saves to this test page.'
          : 'About 5 minutes to a delivery. This view can’t save, so progress lasts until you close it.',
    button: 'Start',
  };
}

function openSheet(kind: 'pause' | 'parked'): void {
  input.clear();
  pause(session);
  byId('daily-quit').hidden = !session.daily;
  byId('daily-btn').hidden = !!session.daily;
  hud.showSheet(sheetFor(kind, session.progress), session.progress);
  syncJackets();
}

/** Real time since the player first pressed Start, for the five-minute gate. */
let startedWall = 0;

function closeSheet(): void {
  if (!session) return; // Still loading the save.
  if (!startedWall) {
    startedWall = performance.now();
    void askToPersist();
  }
  input.clear();
  wakeSound();
  resume(session);
  scene?.resetTime();
  hud.hideSheet();
  leaveTitle();
}

// ------------------------------------------------------------------- title

let finaleArt: ReturnType<typeof createTitleArt> | null = null;
const titleEl = document.getElementById('title') as HTMLElement;
const titleArt = createTitleArt(document.getElementById('title-art') as HTMLCanvasElement, reduceMotion);
titleArt.start();

function showTitle(): void {
  const info = sheetFor('start', session.progress);
  const st = session.progress.style;
  titleArt.setVan(VAN_BODIES.find((b) => b.id === st.vanBody)?.fill ?? '#e6dcc0', VAN_STRIPES.find((b) => b.id === st.vanStripe)?.fill ?? '#2f7f7a');
  byId('title-eyebrow').textContent = welcome === 'new' ? '' : info.eyebrow;
  byId('title-recap').textContent = info.lede;
  byId('title-next').textContent = info.next;
  const play = byId<HTMLButtonElement>('title-play');
  play.textContent = info.button;
  play.disabled = false;
  byId<HTMLButtonElement>('title-menu').disabled = false;
  const daily = byId<HTMLButtonElement>('title-daily');
  daily.disabled = false;
  const best = session.progress.daily.best[today()];
  const note = document.createElement('small');
  note.textContent = best ? `${MEDALS[best.medal].glyph} ${clock(best.time)} today` : 'Same for everyone today';
  daily.replaceChildren('Daily Round', note);
  titleEl.hidden = false;
  titleEl.classList.remove('leaving');
  titleArt.start();
  play.focus({ preventScroll: true });
}

function leaveTitle(): void {
  if (titleEl.hidden || titleEl.classList.contains('leaving')) return;
  titleEl.classList.add('leaving');
  window.setTimeout(() => {
    titleEl.hidden = true;
    titleArt.stop();
  }, reduceMotion() ? 0 : 480);
}

const onTitle = () => !titleEl.hidden && !titleEl.classList.contains('leaving');

// ------------------------------------------------------------------ events

function onEvents(events: WorldEvent[]): void {
  for (const e of events) {
    switch (e.type) {
      case 'enter':
      case 'exit':
        sfx.door();
        break;
      case 'bump':
        sfx.bump(e.strength);
        break;
      case 'accepted':
      case 'recruited':
      case 'noticed':
        sfx.chime();
        break;
      case 'counteroffer':
        sfx.radio();
        break;
      case 'shutter_opened':
        sfx.rumble();
        break;
      case 'delivered':
        if (e.recipient === 'mo_vale') sfx.horn();
        else sfx.chime();
        break;
      case 'escaped':
      case 'step_done':
      case 'beat_done':
      case 'quick_done':
        sfx.chime();
        break;
      case 'call_taken':
      case 'quick_started':
        sfx.radio();
        break;
      case 'sighting':
        sfx.ringOnce();
        break;
      case 'shift_complete':
        sfx.horn();
        break;
      case 'daily_wanted':
        playDaily();
        break;
      case 'daily_count':
        sfx.count(false);
        break;
      case 'daily_go':
        sfx.count(true);
        break;
      case 'drop':
        sfx.drop();
        break;
      case 'daily_done':
        if (e.medal === 'gold') sfx.fanfare();
        else sfx.chime();
        break;
      case 'glass':
        sfx.glass(e.left);
        break;
      case 'lamp':
        sfx.lamp();
        break;
      case 'boost':
        sfx.boost();
        break;
      case 'contest_turn':
        for (const x of e.events) if (x.type === 'hit' || x.type === 'blocked') sfx.blow(x.type === 'hit');
        break;
      case 'contest_over':
        if (e.result === 'won') sfx.fanfare();
        break;
      case 'riverside_complete':
        sfx.fanfare();
        break;
      case 'echo_result':
        if (e.right) sfx.chime();
        break;
      case 'horn':
        sfx.honk();
        break;
      case 'pigeons':
        sfx.flutter(e.count);
        break;
      case 'chips':
      case 'wrong_call':
      case 'shop':
        sfx.shopBell();
        break;
      case 'unlocked':
        sfx.chime();
        hud.toast(`New in the shops: ${e.items.join(', ')}`, 5);
        break;
      case 'save_failed':
        // The red "Progress hasn't saved" bar stays up until a save succeeds.
        break;
      case 'checkpoint':
        saveCheckpoint();
        break;
      case 'parked':
        void settled(session).then(() => {
          saveCheckpoint();
          openSheet('parked');
        });
        break;
      default:
        break;
    }
    // A plain DOM hook for test harnesses; the game itself sends nothing anywhere.
    const detail: Record<string, unknown> = { type: e.type, simTime: Number(session.simTime.toFixed(2)), build: BUILD };
    if (e.type === 'delivered') {
      Object.assign(detail, {
        recipient: e.recipient,
        handoverAt: session.handoverAt,
        wallSeconds: startedWall ? Math.round((performance.now() - startedWall) / 1000) : null,
        shortcut: session.progress.flags.includes('yard_shutter_open'),
        recruited: session.progress.roster.includes('clatterjack'),
      });
    }
    if (e.type === 'bump') Object.assign(detail, { x: Math.round(e.at.x), y: Math.round(e.at.y) });
    if (e.type === 'enter') detail.vehicle = e.vehicle;
    if (e.type === 'call_taken' || e.type === 'beat_done') detail.beat = e.beat;
    if (e.type === 'step_done') Object.assign(detail, { beat: e.beat, step: e.step });
    if (e.type === 'shift_complete') detail.first = e.first;
    if (e.type === 'quick_done') Object.assign(detail, { job: e.job, time: e.time, category: e.category, improved: e.improved, site: e.site });
    if (e.type === 'pigeons') Object.assign(detail, { count: e.count, x: Math.round(e.at.x), y: Math.round(e.at.y) });
    if (e.type === 'ped_bump' || e.type === 'ped_brush' || e.type === 'ped_horn') Object.assign(detail, { who: e.id });
    if (e.type === 'unlocked') detail.items = e.items;
    if (e.type === 'save_failed') Object.assign(detail, { label: e.label, where: saveWhere, error: saves.lastError.slice(0, 200) });
    if (e.type === 'chat') detail.who = e.id;
    if (e.type === 'daily_go' || e.type === 'daily_done' || e.type === 'enter') Object.assign(detail, { preset: session.preset, side: settings.side });
    if (e.type === 'daily_done') Object.assign(detail, { date: e.date, time: e.time, knocks: e.knocks, medal: e.medal });
    if (e.type === 'contest_over') Object.assign(detail, { result: e.result, turns: e.turns });
    if (e.type === 'lamp') Object.assign(detail, { id: e.id, left: e.left });
    if (e.type === 'glass') detail.left = e.left;
    if (e.type === 'echo_result') Object.assign(detail, { right: e.right, round: e.round });
    if (e.type === 'drop') Object.assign(detail, { id: e.id, left: e.left });
    if (e.type === 'boost' || e.type === 'daily_count' || e.type === 'contest_turn') continue;
    if (e.type === 'shop') detail.shop = e.shop;
    // Ambient chatter is frequent; only bumps and pigeons reach the log.
    if (e.type === 'ped_brush' || e.type === 'ped_horn') continue;
    if (e.type !== 'checkpoint') window.dispatchEvent(new CustomEvent('lowbridge:event', { detail }));
  }
}

// ------------------------------------------------------------------ input

function setPreset(preset: SteeringPreset, announce: boolean): void {
  if (settings.preset === preset) return;
  settings.preset = preset;
  // Show the driving hint once more, for the new way of doing it.
  settings.tips = Math.min(settings.tips, 1);
  if (session) session.preset = preset;
  saveSettings(settings);
  hud.syncSettings(settings);
  input.clear();
  saveCheckpoint();
  report({ type: 'steering', preset, side: settings.side });
  if (announce) hud.toast(`Steering: ${PRESETS[preset].name}`, 2.5);
}

function setSide(side: PadSide): void {
  if (settings.side === side) return;
  settings.side = side;
  saveSettings(settings);
  hud.syncSettings(settings);
  input.clear();
  saveCheckpoint();
  report({ type: 'steering', preset: settings.preset, side });
}

function setMuted(muted: boolean): void {
  settings.muted = muted;
  sfx.setMuted(muted);
  music.setOn(settings.music && !muted);
  saveSettings(settings);
  hud.syncSettings(settings);
}

const input = createInput({
  onInteract: () => {
    if (!session) return;
    if (session.mode === 'world') void interact(session);
    else if (session.mode === 'prompt' && session.prompts[0]?.choices.length === 1) {
      void choose(session, session.prompts[0].choices[0].id);
    }
  },
  onHorn: () => session && horn(session),
  onPauseToggle: () => {
    if (!session) return;
    if (session.mode === 'shop') {
      shopClose(session);
      scene?.resetTime();
      return;
    }
    if (onTitle()) return;
    if (hud.sheetOpen()) closeSheet();
    else openSheet('pause');
  },
  onPreset: (p) => setPreset(p, true),
  sideways: () => !!session && session.locomotion !== 'foot' && session.preset === 'steer',
  onMuteToggle: () => {
    setMuted(!settings.muted);
    hud.toast(settings.muted ? 'Sound off' : 'Sound on', 2);
  },
  onGesture: wakeSound,
  onTouchSeen: () => (touch = true),
  worldKeysActive: () => !!session && session.mode !== 'paused',
});

// ----------------------------------------------------------------- menu

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
byId('resume-btn').addEventListener('click', closeSheet);
byId('title-play').addEventListener('click', closeSheet);
byId('title-daily').addEventListener('click', playDaily);
byId('daily-btn').addEventListener('click', playDaily);
byId('daily-quit').addEventListener('click', () => {
  if (!session) return;
  closeSheet();
  endDaily(session);
});
byId('title-menu').addEventListener('click', () => {
  if (!session) return;
  hud.showSheet(sheetFor('start', session.progress), session.progress);
  syncJackets();
  leaveTitle();
});
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="preset"]')) {
  radio.addEventListener('change', () => radio.checked && setPreset(radio.value as SteeringPreset, false));
}
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="side"]')) {
  radio.addEventListener('change', () => radio.checked && setSide(radio.value as PadSide));
}
const jacketList = byId('jackets');
for (const j of JACKETS) {
  const label = document.createElement('label');
  label.className = 'swatch';
  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'jacket';
  radio.value = j.id;
  radio.id = `jacket-${j.id}`;
  radio.addEventListener('change', () => {
    if (!radio.checked || !session) return;
    void shopChoose(session, 'jacket', j.id).then(syncJackets);
  });
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.background = j.fill;
  chip.style.borderColor = j.trim;
  const words = document.createElement('span');
  words.textContent = j.name;
  label.append(radio, chip, words);
  label.dataset.jacket = j.id;
  jacketList.append(label);
}

/** The menu jacket list follows the save: locked ones show how to earn them. */
function syncJackets(): void {
  if (!session) return;
  for (const label of jacketList.querySelectorAll<HTMLLabelElement>('label[data-jacket]')) {
    const j = JACKETS.find((x) => x.id === label.dataset.jacket)!;
    const radio = label.querySelector('input')!;
    const open = isUnlocked(session.progress, j);
    radio.checked = session.progress.style.jacket === j.id;
    radio.disabled = !open;
    label.classList.toggle('locked', !open);
    label.title = open || !j.unlock ? j.name : `Locked: ${UNLOCKS[j.unlock]}`;
  }
}
const muteBox = byId<HTMLInputElement>('mute');
muteBox.addEventListener('change', () => setMuted(muteBox.checked));
const musicBox = byId<HTMLInputElement>('music');
musicBox.addEventListener('change', () => {
  settings.music = musicBox.checked;
  music.setOn(settings.music && !settings.muted);
  saveSettings(settings);
});
const motionBox = byId<HTMLInputElement>('reduce-motion');
motionBox.checked = reduceMotion();
motionBox.addEventListener('change', () => {
  settings.reduceMotion = motionBox.checked;
  saveSettings(settings);
});
byId('new-game-btn').addEventListener('click', () => {
  byId('new-game-btn').hidden = true;
  byId('new-game-confirm').hidden = false;
});
byId('new-game-no').addEventListener('click', () => {
  byId('new-game-btn').hidden = false;
  byId('new-game-confirm').hidden = true;
});
byId('new-game-yes').addEventListener('click', () => {
  // Remember which game was put away, so its backup copy isn't brought back.
  settings.forgetSlot = saves.slot;
  saveSettings(settings);
  localSpare.clear();
  void saves
    .clear()
    .catch(() => undefined)
    .finally(() => window.location.reload());
});
byId('build-id').textContent = BUILD;

// ------------------------------------------------------ dispatch and saves

byId('board-btn').addEventListener('click', () => {
  if (!session) return;
  closeSheet();
  openBoard(session);
});

const importResult = byId('import-result');
const importConfirm = byId('import-confirm');
let pendingImport: SaveEnvelope | null = null;

function currentEnvelope(): SaveEnvelope {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: saves.revision,
    savedAt: new Date().toISOString(),
    progress: saves.committed ?? session.progress,
    checkpoint: checkpoint(session),
  };
}

byId('export-btn').addEventListener('click', () => {
  if (!session) return;
  const text = exportSave(currentEnvelope(), BUILD);
  byId('export-box').hidden = false;
  byId<HTMLTextAreaElement>('export-text').value = text;
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `lowbridge-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch {
    // Some views block downloads; the text box above still works.
  }
  importResult.textContent = 'Exported. Keep the file (or the text) somewhere safe.';
});

byId('link-btn').addEventListener('click', async () => {
  if (!session) return;
  const link = saveLink(`${window.location.origin}${window.location.pathname}`, await encodeSave(currentEnvelope(), BUILD));
  byId('export-box').hidden = false;
  byId<HTMLTextAreaElement>('export-text').value = link;
  const done = await shareOrCopy({ title: 'My Lowbridge save', text: 'Open this to carry on my game:', url: link });
  importResult.textContent =
    done === 'none' ? 'Copy the link above and send it to yourself.' : done === 'copied' ? 'Link copied. Send it to yourself; opening it loads this save.' : 'Sent. Opening the link loads this save.';
});

function previewImport(text: string): void {
  const c = checkImport(text);
  pendingImport = null;
  importConfirm.hidden = true;
  if (!c.ok) {
    importResult.textContent = c.message;
    return;
  }
  const sum = returnSummary(c.envelope.progress);
  const when = c.exportedAt ? new Date(c.exportedAt).toLocaleString('en-GB') : 'unknown time';
  importResult.textContent = `Save from ${when}${c.migratedFrom ? ' (older version, will be upgraded)' : ''}: ${sum.recall} ${sum.next}.`;
  pendingImport = c.envelope;
  importConfirm.hidden = false;
}

byId('import-btn').addEventListener('click', () => {
  byId('import-box').hidden = false;
  importResult.textContent = '';
});
byId('import-choose').addEventListener('click', () => byId<HTMLInputElement>('import-file').click());
byId<HTMLInputElement>('import-file').addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const text = await file.text();
  byId<HTMLTextAreaElement>('import-text').value = text;
  previewImport(text);
});
byId('import-check').addEventListener('click', () => previewImport(byId<HTMLTextAreaElement>('import-text').value));
byId('restore-btn').addEventListener('click', async () => {
  const prev = await saves.loadPrevious();
  if (!prev) {
    importResult.textContent = 'There’s no earlier save on this device yet.';
    importConfirm.hidden = true;
    return;
  }
  const sum = returnSummary(prev.progress);
  importResult.textContent = `The save before your last change: ${sum.recall}`;
  pendingImport = prev;
  importConfirm.hidden = false;
});
byId('import-no').addEventListener('click', () => {
  pendingImport = null;
  importConfirm.hidden = true;
  importResult.textContent = 'Kept your current save.';
});
byId('import-yes').addEventListener('click', async () => {
  if (!pendingImport) return;
  // The current save becomes "previous", so this can be undone with Restore previous save.
  const ok = await saves.replace(pendingImport);
  if (!ok) {
    importResult.textContent = 'That didn’t save. Your current save is untouched; try again.';
    return;
  }
  window.location.reload();
});

/** Share where the phone can, copy where it can't, and say which happened. */
async function shareOrCopy(what: { title: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'none'> {
  if (navigator.share && !hostOffer) {
    try {
      await navigator.share(what);
      return 'shared';
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return 'none';
    }
  }
  try {
    await navigator.clipboard.writeText([what.text, what.url].filter(Boolean).join('\n'));
    return 'copied';
  } catch {
    return 'none';
  }
}

let offlineReady = false;
const offline = startOffline((st) => {
  offlineReady = st.ready;
  byId('offline-state').textContent = !st.supported
    ? 'Offline play works when the game is opened from jsip.uk.'
    : st.ready
      ? 'Available offline on this device.'
      : `Getting ready for offline play${st.missing ? ` (${st.missing} files to go)` : ''}…`;
  byId('update-btn').hidden = !st.updateReady;
});
byId('update-btn').addEventListener('click', () => {
  saveCheckpoint();
  offline.applyUpdate();
});
hud.syncSettings(settings);

// --------------------------------------------------------- interruptions

document.addEventListener('visibilitychange', () => {
  if (!session) return;
  if (document.hidden) {
    if (session.mode !== 'paused') openSheet('pause');
    saveCheckpoint();
    void mirror?.flush();
    sfx.suspend();
  }
});
window.addEventListener('blur', () => session && session.mode !== 'paused' && openSheet('pause'));
window.addEventListener('pagehide', () => {
  if (!session) return;
  if (session.mode !== 'paused') openSheet('pause');
  saveCheckpoint();
  void mirror?.flush();
});
try {
  window.matchMedia('(orientation: portrait)').addEventListener('change', () => input.clear());
} catch {
  // Older engines: resize below still keeps the canvas right.
}

/** What the street sounds and looks like right now. */
const rainNow = (): number => (session ? rainLevel(session) : 1);
function moodNow(): Mood {
  if (onTitle()) return 'title';
  if (session.mode === 'paused') return 'quiet';
  if (session.pursuit) return 'chase';
  if (session.mode === 'contest') return 'contest';
  if (session.mode === 'echo') return 'quiet';
  if (session.tide) return 'tide';
  if (session.daily) return 'contest';
  const card = session.prompts[0]?.kind;
  if (card === 'finale' || card === 'chapter_end') return 'dawn';
  if (session.progress.flags.includes('riverside_complete') && session.locomotion === 'foot') return 'dawn';
  return session.locomotion === 'foot' ? 'foot' : 'drive';
}

// ------------------------------------------------------------------- boot

let welcome: 'new' | 'back' | 'recovered' | 'restored' | 'newer' = 'new';

async function loadSave(): Promise<{ progress: Progress; cp: Checkpoint | null }> {
  await pickStore();
  try {
    let v = await saves.load().catch((err: unknown) => {
      if (!saves.spare) throw err;
      saves.giveUp(String(err));
      return null;
    });
    // Other copies: the host page's, and the spare a troubled visit left on this device. Either can
    // be further on than the main save, or all that's left of it.
    if (!v || v.ok) {
      const mine = v?.ok ? v.envelope : null;
      const copies: unknown[] = [localSpare.load()];
      if (saveWhere === 'device') {
        // A real game here can start without the page's answer; an empty one is worth waiting for.
        const patience = mine && progressWeight(mine.progress) >= 10 ? 3000 : 8000;
        const host = await withLimit(hostStore(), patience, () => null);
        copies.push(host ? await withLimit(host.load().catch(() => null), 6000, () => null) : null);
        if (!saves.moved) mirrorTo(host);
      }
      let best = mine;
      for (const raw of copies) {
        const kept = raw ? validateEnvelope(raw) : null;
        if (!kept?.ok || (kept.envelope.slot && kept.envelope.slot === settings.forgetSlot)) continue;
        if (pickSave(best, kept.envelope) === 'backup') best = kept.envelope;
      }
      if (best && best !== mine) {
        // Before writing it back, or this device's defaults would replace the choices it carries.
        adoptPrefs(best.prefs);
        const kept = await saves.replace(best);
        if (kept && !saves.moved) localSpare.clear();
        welcome = progressWeight(best.progress) === 0 ? 'new' : mine && mine.slot === best.slot ? 'back' : 'restored';
        return { progress: best.progress, cp: best.checkpoint };
      }
      if (mine && !saves.moved) localSpare.clear();
      adoptPrefs(mine?.prefs);
    }
    if (!v) return { progress: initialProgress(), cp: null };
    if (v.ok) {
      welcome = 'back';
      return { progress: v.envelope.progress, cp: v.envelope.checkpoint };
    }
    if (v.reason === 'newer') {
      // Leave the newer save untouched and play this session in memory only.
      welcome = 'newer';
      store = createMemoryStore();
      saves = new SaveController(store);
      storageNote = 'A newer save on this device is being left alone; this session won’t save.';
      return { progress: initialProgress(), cp: null };
    }
    const prev = await saves.loadPrevious();
    if (prev) {
      welcome = 'recovered';
      saves.committed = prev.progress;
      return { progress: prev.progress, cp: prev.checkpoint };
    }
  } catch {
    storageNote = 'Saving isn’t available in this browser right now.';
  }
  return { progress: initialProgress(), cp: null };
}

async function boot(): Promise<void> {
  const { progress, cp } = await loadSave();
  session = createSession(map, settings.preset, progress, commit, cp);
  saves.onAdopt = (env) => {
    session.progress = env.progress;
    hud.toast('Another tab saved newer progress. This one has caught up.', 5);
  };
  // A fresh slot writes its starting state straight away, so later checkpoints have something to build on.
  if (welcome === 'new' || welcome === 'recovered') void saves.write(session.progress, checkpoint(session)).then(updateSaveState);
  pause(session);
  updateSaveState();
  // Jackets used to live in device settings. Carry an older choice into the save once.
  if (settings.jacket !== DEFAULT_JACKET && session.progress.style.jacket === DEFAULT_JACKET) {
    const old = settings.jacket;
    void shopChoose(session, 'jacket', old).then(() => {
      if (session.progress.style.jacket === old) {
        settings.jacket = DEFAULT_JACKET;
        saveSettings(settings);
      }
      syncJackets();
    });
  }
  showTitle();
  // Opened from a save link: offer to load it, in the menu's save section.
  const code = codeInHash(window.location.hash);
  if (code) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    hud.showSheet(sheetFor('start', session.progress), session.progress);
    leaveTitle();
    const text = await decodeSave(code);
    byId('import-box').hidden = false;
    if (text) previewImport(text);
    else importResult.textContent = 'That save link is damaged. Ask for it again.';
    byId('saves-title').scrollIntoView({ block: 'start' });
  }
  // For the test page's log: where progress is being kept on this device.
  window.dispatchEvent(
    new CustomEvent('lowbridge:event', { detail: { type: 'storage', where: saveWhere, welcome, revision: saves.revision, note: storageNote, build: BUILD } }),
  );

  // The street is painted once, words and all, so its lettering must have arrived.
  await Promise.race([
    Promise.all(['600 16px', '800 16px'].map((f) => document.fonts?.load(`${f} "Barlow Condensed"`))).catch(() => undefined),
    new Promise((r) => setTimeout(r, 1500)),
  ]);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#081012',
    width: Math.round(window.innerWidth * dpr),
    height: Math.round(window.innerHeight * dpr),
    scale: { mode: Phaser.Scale.NONE },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    banner: false,
    disableContextMenu: true,
  });

  // First-time hints beside the controls, gone for good once each has been used.
  const tip = byId('tip');
  let tipFrom: { x: number; y: number } | null = null;
  const teach = (focus: { x: number; y: number }, world: boolean) => {
    if (settings.tips >= 2) return;
    const foot = session.locomotion === 'foot';
    const stage = foot ? 0 : 1;
    if (!world || stage < settings.tips) {
      tip.hidden = true;
      return;
    }
    if (tip.dataset.stage !== String(stage) || !tipFrom) {
      tip.dataset.stage = String(stage);
      tipFrom = { ...focus };
      tip.textContent = foot ? 'Push here to walk' : { steer: 'Slide left or right to steer. Hold Go', hybrid: 'Point the van here, then hold Go', pad: 'Push the way you want to drive' }[session.preset];
    }
    tip.hidden = false;
    if (Math.hypot(focus.x - tipFrom.x, focus.y - tipFrom.y) < (foot ? 46 : 110)) return;
    settings.tips = stage + 1;
    saveSettings(settings);
    tipFrom = null;
    tip.hidden = true;
  };
  let lastCheckpoint = 0;
  game.scene.add('street', StreetScene, true, {
    session: () => session,
    input,
    hud,
    dpr,
    reduceMotion,
    rain: rainNow,
    touch: () => touch,
    onEvents,
    onReady: (ready: StreetScene) => (scene = ready),
    onFrame: (focus: { x: number; y: number }) => {
      const ph = map.phone;
      const world = session.mode === 'world';
      if (touch) teach(focus, world);
      sfx.updateRing(phoneRinging(session) && world, Math.hypot(ph.x - focus.x, ph.y - focus.y));
      const p = session.pursuit;
      music.setMood(moodNow());
      music.setRain(session.mode === 'paused' && !onTitle() ? 0.35 : rainNow());
      music.duck(session.mode === 'prompt' || session.mode === 'shop');
      const driven = session.locomotion === 'van' ? session.van : session.locomotion === 'express' ? session.express : null;
      music.setEngine(world && driven ? driven.speed : null, session.boost.on);
      sfx.updateSignal(world ? session.signal : 0);
      sfx.updateSiren(!!p && p.delay <= 0 && world, p ? Math.hypot(p.car.x - focus.x, p.car.y - focus.y) : 0);
      // Save where things are every five seconds of ordinary play, but not mid-chase.
      if (world && !p && session.simTime - lastCheckpoint > checkpointEvery) {
        lastCheckpoint = session.simTime;
        saveCheckpoint();
      }
    },
  });

  window.addEventListener('resize', () => {
    game.scale.resize(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr));
  });
}

// Read-only hook so a coding agent can check state while driving with the keyboard.
Object.defineProperty(window, 'lowbridge', {
  value: Object.freeze({
    build: BUILD,
    snapshot: () => (session ? snapshot(session) : null),
    saveStatus: () => ({ status: saves.status, revision: saves.revision, offlineReady, where: saveWhere }),
  }),
});

void boot();

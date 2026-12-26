// HTML overlay: the one-line job with its arrow, the labelled action button,
// captions, prompts with choices, the encounter, the patrol chip, the save
// warning and the pause/return sheet with the journal.

import { drawCourier, drawVan } from './art.ts';
import type { Pose, Subject } from './portraits.ts';
import { drawPortrait } from './portraits.ts';
import type { ContestEvent, Intent, Move } from './rules/contest.ts';
import { FIGHTERS, FULL, INTENTS, RIVALS, canSwap, intentOf, rivalId } from './rules/contest.ts';
import { PRESETS } from './rules/controls.ts';
import { MEDALS, clock, shortDate } from './rules/daily.ts';
import type { CreatureId } from './rules/content.ts';
import { BEATS, CREATURES, CREWS, JOURNAL, LOST_SITES, PEOPLE, SHOPS, UNLOCKS } from './rules/content.ts';
import type { Vec } from './rules/math.ts';
import type { Progress, StylePart } from './rules/progress.ts';
import { STYLE_CATALOGUE, isUnlocked } from './rules/progress.ts';
import { CAUGHT_SECONDS, ESCAPE_SECONDS } from './rules/pursuit.ts';
import type { Session } from './rules/session.ts';
import { availableAction, boostFitted, formatTime, objective } from './rules/session.ts';
import type { Settings } from './settings.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export interface HudHandlers {
  onChoose(choiceId: string): void;
  onEncounter(action: 'dim' | 'offer_washer' | 'leave' | 'continue'): void;
  onRetrySave(): void;
  onShop(part: StylePart, id: string): void;
  onShopClose(): void;
  onContest(move: Move): void;
  onContestEnd(again: boolean): void;
  onEcho(pad: number): void;
  /** The rings have finished playing. */
  onEchoHeard(): void;
  onEchoAgain(): void;
  onEchoLeave(): void;
  /** Sound one ring of the echo game. */
  ring(pad: number): void;
  onTeam(team: CreatureId[]): void;
  /** The end-of-chapter picture comes and goes behind the cards. */
  onFinale(showing: boolean): void;
}

const SHOP_PARTS: Record<'tailor' | 'paint', { part: StylePart; label: string }[]> = {
  tailor: [
    { part: 'jacket', label: 'Jackets' },
    { part: 'hat', label: 'Hats' },
  ],
  paint: [
    { part: 'vanBody', label: 'Body paint' },
    { part: 'vanStripe', label: 'Roof stripe' },
  ],
};

const SHOP_TEXT = {
  tailor: {
    eyebrow: 'Station Road',
    title: SHOPS.tailor.name,
    lede: 'Mrs Adeyemi’s secondhand rail. Try anything on; the depot pays. Locked pieces say how to earn them.',
  },
  paint: {
    eyebrow: 'Station Road forecourt',
    title: SHOPS.paint.name,
    lede: 'Gaz sprays the van while you wait. Free for depot vans, he says, “as long as it’s not beige again.”',
  },
};

/** How many style pieces are unlocked, for the journal. */
export function unlockCount(p: Progress): { have: number; all: number } {
  const items = Object.values(STYLE_CATALOGUE).flat();
  return { have: items.filter((i) => isUnlocked(p, i)).length, all: items.length };
}

export interface SheetInfo {
  eyebrow: string;
  title: string;
  lede: string;
  next: string;
  button: string;
}

export interface Hud {
  render(s: Session, focus: Vec, touch: boolean): void;
  toast(text: string, seconds?: number): void;
  /** `keep` leaves the menu scrolled where it was. */
  showSheet(info: SheetInfo, progress: Progress, keep?: boolean): void;
  hideSheet(): void;
  sheetOpen(): boolean;
  syncSettings(settings: Settings): void;
  setSaveState(text: string, failed: boolean): void;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function journal(p: Progress): [string, string][] {
  const rows: [string, string][] = [];
  const stage = p.story.stage;
  rows.push([
    'Job',
    stage === 'offered'
      ? 'Q01 One good battery · the depot payphone is ringing'
      : stage === 'carrying'
        ? 'Q01 One good battery · carrying the spare battery'
        : `Q01 done · battery to ${PEOPLE[p.recipient!].name}`,
  ]);
  const sh = p.shift;
  if (sh.active) rows.push(['Story', `${BEATS[sh.active.beat].name} in progress`]);
  else if (sh.lead) rows.push(['Next call', `${BEATS[sh.lead].name} · about ${BEATS[sh.lead].minutes} min · on the dispatch board`]);
  else if (p.flags.includes('riverside_complete')) rows.push(['Story', 'Chapter one, Riverside: complete.']);
  if (p.flags.includes('riverside_mark')) rows.push(['Mark', 'The Riverside mark: a porter’s brass badge, off Ada Marsh’s own coat.']);
  if (sh.done.length) rows.push(['Done', sh.done.map((b) => BEATS[b].name).join(' · ')]);
  for (const crew of ['ferry', 'market'] as const) {
    rows.push([CREWS[crew].name, `${PEOPLE[CREWS[crew].person].name} · trust ${signed(p.crews[crew])}`]);
  }
  if (p.sightings.includes('reedling') && !p.roster.includes('reedling')) rows.push(['Sighted', 'Reedling, reed-bed mimic. Seen ringing along the mud; not yet befriended.']);
  const ways = [
    p.flags.includes('yard_shutter_open') && 'the builders’ yard shutter',
    p.flags.includes('service_stair_open') && 'the service stair (on foot)',
    p.flags.includes('goods_tunnel_open') && 'the goods tunnel',
  ].filter(Boolean);
  if (ways.length) rows.push(['Shortcuts', `Open for good: ${ways.join(', ')}.`]);
  const days = Object.keys(p.daily.best).sort();
  if (days.length) {
    const d = days[days.length - 1];
    const b = p.daily.best[d];
    rows.push(['Daily Round', `${shortDate(d)}: ${MEDALS[b.medal].name}, ${clock(b.time)} · ${p.daily.runs} runs · ${p.daily.golds} gold${p.daily.golds === 1 ? '' : 's'}`]);
  }
  for (const key of p.journal) if (JOURNAL[key]) rows.push(['Notebook', JOURNAL[key]]);
  const st = p.stats;
  const town: string[] = [];
  if (st.pigeons) town.push(`${st.pigeons} pigeons scattered`);
  if (p.chatted.length) town.push(`${p.chatted.length} people met`);
  if (st.chips) town.push(`${st.chips} chips`);
  if (st.honks) town.push(`${st.honks} honks`);
  if (st.calls) town.push(`${st.calls} wrong numbers`);
  if (st.pedBumps) town.push(`${st.pedBumps} near misses`);
  const u = unlockCount(p);
  rows.push(['Around town', `${town.length ? `${town.join(' · ')}. ` : 'Chat to people, find the shops, mind the pigeons. '}Looks unlocked: ${u.have} of ${u.all}.`]);
  if (p.story.stage === 'delivered') {
    rows.push(['Last post', `Best quiet run ${formatTime(p.quick.bests.quiet)} · with a chase ${formatTime(p.quick.bests.pursuit)}`]);
    rows.push(['Lost property', `${p.quick.lostFound.length} of ${LOST_SITES.length} found`]);
  }
  return rows;
}

const FIELD_MARKS: [string, string][] = [
  ['recruited', 'Met'],
  ['field_use', 'Used on the job'],
  ['contest_cue', 'Won a contest'],
];

/** A card for each creature you've met, and a gap for each you haven't. */
function crewCards(p: Progress, onTeam: (team: CreatureId[]) => void): HTMLElement[] {
  return (Object.keys(CREATURES) as CreatureId[]).map((id) => {
    const info = CREATURES[id];
    const met = p.roster.includes(id);
    const riding = p.team.includes(id);
    const card = document.createElement(met ? 'button' : 'div');
    card.className = `crew-card${riding ? ' riding' : ''}${met ? '' : ' unmet'}`;
    if (met) {
      (card as HTMLButtonElement).type = 'button';
      card.setAttribute('aria-pressed', String(riding));
      card.append(drawPortrait(id, 'ready', 96));
    }
    const words = document.createElement('span');
    const name = document.createElement('b');
    name.textContent = met ? info.name : 'Not met yet';
    const kind = document.createElement('small');
    kind.textContent = met ? `${info.kind} · ${riding ? 'riding along' : 'at the depot'}` : info.habitat;
    words.append(name, kind);
    if (met) {
      const text = document.createElement('span');
      text.className = 'crew-text';
      text.textContent = `${info.guide} ${info.field}.`;
      const marks = document.createElement('small');
      marks.textContent = FIELD_MARKS.map(([k, label]) => `${(p.guide[id] ?? []).includes(k) ? '★' : '☆'} ${label}`).join('  ');
      words.append(text, marks);
      card.addEventListener('click', () => {
        // Tapping someone at the depot brings them along in place of whoever has ridden longest.
        const next = riding ? p.team.filter((c) => c !== id) : [...p.team.slice(p.team.length > 1 ? 1 : 0), id];
        if (next.length) onTeam(next);
      });
    }
    card.append(words);
    return card;
  });
}

/** The end of a chapter: who came with you, and what you got up to. */
function chapterCard(p: Progress): HTMLElement[] {
  const row = document.createElement('div');
  row.className = 'chapter-faces';
  for (const c of p.roster) row.append(drawPortrait(c, 'ready', 84));
  const dl = document.createElement('dl');
  dl.className = 'chapter-stats';
  const u = unlockCount(p);
  const items: [string, string][] = [
    ['Companions', `${p.roster.length} of 3`],
    ['Pigeons scattered', String(p.stats.pigeons)],
    ['People met', String(p.chatted.length)],
    ['Chips', String(p.stats.chips)],
    ['Lost things found', `${p.quick.lostFound.length} of ${LOST_SITES.length}`],
    ['Looks unlocked', `${u.have} of ${u.all}`],
  ];
  for (const [k, v] of items) {
    const box = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    box.append(dd, dt);
    dl.append(box);
  }
  const wrap = document.createElement('div');
  wrap.className = 'chapter-card';
  wrap.append(row, dl);
  return [wrap];
}

export function createHud(h: HudHandlers): Hud {
  const root = $('hud');
  const jobText = $('job-text');
  const jobArrow = $('job-arrow');
  const act = $('act-btn');
  const actVerb = $('act-verb');
  const actReason = $('act-reason');
  const caption = $('caption');
  const heat = $('heat');
  const savebar = $('savebar');
  const padLabel = $('pad-label');
  const promptEl = $('prompt');
  const promptTitle = $('prompt-title');
  const promptSpeakerRow = $('prompt-speaker-row');
  const promptSpeaker = $('prompt-speaker');
  const promptRole = $('prompt-role');
  const promptLine = $('prompt-line');
  const promptText = $('prompt-text');
  const promptChoices = $('prompt-choices');
  const enc = $('encounter');
  const encPortrait = $('enc-portrait');
  const encTurn = $('enc-turn');
  const encTitle = $('enc-title');
  const encCue = $('enc-cue');
  const encButtons = Array.from(enc.querySelectorAll<HTMLButtonElement>('button[data-act]'));
  const toastEl = $('toast');
  const sheet = $('sheet');
  const resumeBtn = $('resume-btn');
  const shopEl = $('shop');
  const shopParts = $('shop-parts');
  const shopPreview = $('shop-preview');
  const shopStatus = $('shop-status');
  $('shop-done').addEventListener('click', () => h.onShopClose());

  // Contest.
  const ct = $('contest');
  const ctMoves = $('ct-moves');
  const moveButtons = Array.from(ctMoves.querySelectorAll<HTMLButtonElement>('button[data-move]'));
  for (const b of moveButtons) b.addEventListener('click', () => h.onContest(b.dataset.move as Move));
  $('ct-leave').addEventListener('click', () => h.onContestEnd(false));
  $('ct-done').addEventListener('click', () => h.onContestEnd(false));
  $('ct-again').addEventListener('click', () => h.onContestEnd(true));
  const RIVAL_POSE: Record<Intent, Pose> = { strike: 'ready', brace: 'brace', windup: 'windup', slam: 'windup', open: 'open' };
  const pips = (el: HTMLElement, left: number) => {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${left} of ${FULL} resolve left`);
    el.textContent = '●'.repeat(left) + '○'.repeat(FULL - left);
  };
  /** Play a turn's knocks: a lunge from whoever acts, a shudder from whoever is hit. */
  const animate = (events: ContestEvent[]) => {
    const you = $('ct-you-pic');
    const them = $('ct-them-pic');
    const go = (el: HTMLElement, name: string, delay = 0) =>
      window.setTimeout(() => {
        el.classList.remove('hit', 'lunge', 'block', 'enter');
        void el.offsetWidth;
        el.classList.add(name);
      }, delay);
    let at = 0;
    for (const e of events) {
      if (e.type === 'hit') {
        go(e.side === 'rival' ? you : them, 'lunge', at);
        go(e.side === 'rival' ? them : you, 'hit', at + 130);
        at += 420;
      } else if (e.type === 'blocked') {
        go(e.side === 'rival' ? you : them, 'lunge', at);
        go(e.side === 'rival' ? them : you, 'block', at + 130);
        at += 420;
      } else if (e.type === 'swap' || e.type === 'enter') {
        go(e.type === 'enter' && e.side === 'rival' ? them : you, 'enter', at);
        at += 200;
      } else if (e.type === 'broken' || e.type === 'lured' || e.type === 'calm') go(them, 'block', at);
    }
  };
  let ctBeat = -1;
  let ctPics = '';

  // Echo.
  const echoEl = $('echo');
  const padButtons = Array.from($('echo-pads').querySelectorAll<HTMLButtonElement>('button[data-pad]'));
  const flash = (pad: number, ms = 300) => {
    const b = padButtons[pad];
    b.classList.add('ringing');
    window.setTimeout(() => b.classList.remove('ringing'), ms);
  };
  for (const b of padButtons) {
    b.addEventListener('click', () => {
      const pad = Number(b.dataset.pad);
      flash(pad, 180);
      h.ring(pad);
      h.onEcho(pad);
    });
  }
  $('echo-again').addEventListener('click', () => h.onEchoAgain());
  $('echo-leave').addEventListener('click', () => h.onEchoLeave());
  let echoPlayed = -1;
  let echoRun = 0;

  const boostBtn = $('boost-btn');
  const portraitInto = (el: HTMLElement, who: Subject, pose: Pose, width: number, flip = false) => el.replaceChildren(drawPortrait(who, pose, width, flip));

  for (const b of encButtons) b.addEventListener('click', () => h.onEncounter(b.dataset.act as never));
  $('save-retry').addEventListener('click', () => h.onRetrySave());

  const last: Record<string, string> = {};
  const set = (key: string, value: string, apply: (v: string) => void) => {
    if (last[key] === value) return;
    last[key] = value;
    apply(value);
  };
  let toastTimer = 0;

  return {
    render(s, focus, touch) {
      set('mode', s.mode, (v) => (root.dataset.mode = v));
      set('loco', s.locomotion === 'foot' ? 'foot' : 'van', (v) => (root.dataset.loco = v));
      set('preset', s.preset, (v) => (root.dataset.preset = v));
      set('touch', touch ? '1' : '0', (v) => (root.dataset.touch = v));
      const padText = s.locomotion === 'foot' ? 'Walk' : s.preset === 'pad' ? 'Drive' : 'Steer';
      set('padLabel', padText, (v) => (padLabel.textContent = v));

      const job = objective(s);
      set('job', job.text, (v) => (jobText.textContent = v));
      if (job.target && Math.hypot(job.target.x - focus.x, job.target.y - focus.y) > 40) {
        const angle = Math.atan2(job.target.y - focus.y, job.target.x - focus.x);
        set('arrow', angle.toFixed(2), (v) => {
          jobArrow.classList.remove('off');
          jobArrow.style.transform = `rotate(${v}rad)`;
        });
      } else {
        set('arrow', 'off', () => jobArrow.classList.add('off'));
      }

      const a = availableAction(s);
      set('actShown', String(s.mode === 'world' && a.kind !== null), (v) => (act.hidden = v !== 'true'));
      set('actVerb', a.verb, (v) => (actVerb.textContent = v));
      set('actReason', a.enabled ? '' : (a.reason ?? ''), (v) => (actReason.textContent = v));
      set('actEnabled', String(a.enabled), (v) => {
        act.classList.toggle('disabled', v !== 'true');
        act.setAttribute('aria-disabled', v === 'true' ? 'false' : 'true');
      });
      set('actLabel', a.enabled ? a.verb : `${a.verb}: ${a.reason ?? 'not available'}`, (v) => act.setAttribute('aria-label', v));

      const cap = s.mode === 'world' && s.caption ? `${s.caption.speaker ? `${s.caption.speaker}: ` : ''}${s.caption.text}` : '';
      set('caption', cap, (v) => {
        caption.hidden = v === '';
        caption.textContent = v;
        caption.classList.toggle('radio', !!s.caption?.speaker);
      });

      const p = s.pursuit;
      const heatText = !p
        ? ''
        : p.delay > 0
          ? 'Patrol on its way'
          : p.boxed > 0.2
            ? `Boxed in · ${p.boxed.toFixed(1)} / ${CAUGHT_SECONDS} s · move!`
            : p.inSight
              ? 'Patrol · in sight'
              : p.searching
                ? `Patrol · out of sight ${p.outOfSight.toFixed(1)} / ${ESCAPE_SECONDS} s`
                : 'Patrol · heading to where you took the car';
      set('heat', heatText, (v) => {
        heat.hidden = v === '';
        heat.textContent = v;
        heat.classList.toggle('danger', !!p && (p.inSight || p.boxed > 0.2));
      });
      set('savebar', String(!!s.saveFailed), (v) => (savebar.hidden = v !== 'true'));

      // Prompts: one at a time, with their choices as buttons.
      const pr = s.mode === 'prompt' ? s.prompts[0] : null;
      const key = pr ? `${pr.kind}|${pr.title ?? ''}|${pr.text ?? ''}|${pr.line?.text ?? ''}|${pr.choices.map((c) => c.id).join()}` : '';
      set('finale', String(pr?.kind === 'finale' || pr?.kind === 'chapter_end' || (last.finale === 'true' && pr?.kind === 'line')), (v) => h.onFinale(v === 'true'));
      set('prompt', key, () => {
        promptEl.hidden = !pr;
        if (!pr) return;
        promptEl.dataset.kind = pr.kind;
        promptTitle.textContent = pr.title ?? '';
        promptTitle.hidden = !pr.title;
        promptSpeakerRow.hidden = !pr.line;
        promptLine.hidden = !pr.line;
        if (pr.line) {
          promptSpeaker.textContent = pr.line.speaker;
          promptRole.textContent = pr.line.role;
          promptLine.textContent = `“${pr.line.text}”`;
        }
        promptText.textContent = pr.text ?? '';
        promptText.hidden = !pr.text;
        const extra = $('prompt-extra');
        extra.replaceChildren(...(pr.kind === 'chapter_end' ? chapterCard(s.progress) : []));
        extra.hidden = !extra.childElementCount;
        promptChoices.replaceChildren(
          ...pr.choices.map((c, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = c.label;
            b.dataset.choice = c.id;
            // The handover and dispatch choices carry equal weight; elsewhere the first is primary.
            if (pr.kind === 'result' || pr.kind === 'confirm' || i === 0) b.className = 'primary';
            b.addEventListener('click', () => h.onChoose(c.id));
            return b;
          }),
        );
        // Safe default focus: "Not yet" on a handover, the first choice otherwise.
        const focusIndex = pr.kind === 'confirm' ? pr.choices.length - 1 : 0;
        (promptChoices.children[focusIndex] as HTMLButtonElement | undefined)?.focus({ preventScroll: true });
      });

      // Encounter.
      const e = s.mode === 'encounter' ? s.encounter : null;
      const pose = s.progress.encounter?.pose ?? 'claws_lowered';
      const encKey = e ? `${pose}|${e.text}|${e.done}|${s.progress.encounter?.turn ?? 0}` : '';
      set('enc', encKey, () => {
        enc.hidden = !e;
        if (!e) return;
        portraitInto(encPortrait, 'clatterjack', pose === 'raised_claws' ? 'ready' : 'open', 230);
        encPortrait.dataset.pose = pose;
        encTurn.textContent = e.done ? 'Recruited' : `Turn ${(s.progress.encounter?.turn ?? 0) + 1}`;
        encTitle.textContent = e.done ? 'Clatterjack, bottle-cap crab' : 'A crab in the coin return';
        encCue.textContent = e.text;
        for (const b of encButtons) b.hidden = e.done ? b.dataset.act !== 'continue' : b.dataset.act === 'continue';
        encButtons.find((b) => !b.hidden)?.focus({ preventScroll: true });
      });

      // Boost: shown wherever the van has it, its edge draining and refilling.
      const fitted = boostFitted(s);
      set('boost', String(fitted), (v) => {
        boostBtn.hidden = v !== 'true';
        $('boost-key').hidden = v !== 'true';
      });
      if (fitted) {
        set('charge', s.boost.charge.toFixed(2), (v) => boostBtn.style.setProperty('--charge', `${Number(v) * 360}deg`));
        set('boosting', String(s.boost.on), (v) => boostBtn.classList.toggle('on', v === 'true'));
      }

      // Contest.
      const run = s.mode === 'contest' ? s.contest : null;
      const ctKey = run ? `${run.beat}|${run.practice}|${run.state.over}|${run.state.turn}` : '';
      set('contest', ctKey, () => {
        ct.hidden = !run;
        if (!run) {
          ctBeat = -1;
          ctPics = '';
          return;
        }
        const c = run.state;
        const me = c.team[c.active];
        const rival = rivalId(c);
        const intent = intentOf(c);
        const over = c.over !== null;
        const pics = `${me.id}|${rival}|${over ? c.over : intent}`;
        if (pics !== ctPics) {
          ctPics = pics;
          portraitInto($('ct-you-pic'), me.id, c.over === 'lost' ? 'open' : 'ready', 240);
          portraitInto($('ct-them-pic'), rival, c.over === 'won' ? 'open' : RIVAL_POSE[intent], 240, true);
        }
        $('ct-you-name').textContent = CREATURES[me.id].name;
        $('ct-them-name').textContent = RIVALS[rival].name;
        pips($('ct-you-pips'), me.resolve);
        pips($('ct-them-pips'), c.over === 'won' ? 0 : c.rivalResolve);
        const info = INTENTS[intent];
        $('ct-intent').hidden = over;
        $('ct-intent').dataset.intent = intent;
        $('ct-glyph').textContent = info.glyph;
        $('ct-intent-name').textContent = info.name;
        $('ct-intent-tip').textContent = info.tip;
        const cue = over ? (c.over === 'won' ? 'Ada takes her cap off to you.' : 'Ada holds up a hand. “That’ll do. Get your breath, and go again.”') : RIVALS[rival].cues[intent];
        $('ct-text').textContent = run.beat === 0 ? cue : `${run.text} ${cue}`;
        const kit = FIGHTERS[me.id];
        for (const b of moveButtons) {
          const [name, hint] = [b.querySelector('b')!, b.querySelector('small')!];
          if (b.dataset.move === 'strike') name.textContent = kit.strike;
          if (b.dataset.move === 'special') {
            name.textContent = kit.special.name;
            hint.textContent = kit.special.hint;
          }
          if (b.dataset.move === 'swap') {
            const other = c.team.find((_, i) => i !== c.active);
            b.hidden = !other;
            b.disabled = !canSwap(c);
            hint.textContent = other ? `${CREATURES[other.id].name} ${'●'.repeat(other.resolve)}` : '';
          }
        }
        ctMoves.hidden = over;
        $('ct-end').hidden = !over;
        $('ct-again').hidden = c.over === 'won' && !run.practice;
        $('ct-again').querySelector('b')!.textContent = c.over === 'won' ? 'Best of three?' : 'Go again';
        $('ct-done').querySelector('b')!.textContent = c.over === 'won' && !run.practice ? 'Take the badge' : 'Leave';
        if (run.beat !== ctBeat) {
          if (run.beat > 0) animate(run.events);
          else (over ? $('ct-done') : moveButtons[0]).focus({ preventScroll: true });
          ctBeat = run.beat;
        }
      });

      // Echo: play the rings when asked, then wait.
      const ec = s.mode === 'echo' ? s.echo : null;
      const ecKey = ec ? `${ec.play}|${ec.state}|${ec.given.length}|${ec.round}` : '';
      set('echo', ecKey, () => {
        echoEl.hidden = !ec;
        if (!ec) {
          echoPlayed = -1;
          echoRun += 1;
          return;
        }
        if (!$('echo-pic').childElementCount) portraitInto($('echo-pic'), 'reedling', 'ready', 240);
        $('echo-round').textContent = ec.state === 'done' ? 'Reedling joins you' : `Round ${ec.round + 1} of 3`;
        $('echo-text').textContent = ec.text;
        $('echo-given').textContent = ec.state === 'done' ? '' : ec.rings.map((_, i) => (i < ec.given.length ? ['●', '◆', '▲'][ec.given[i]] : '·')).join(' ');
        for (const b of padButtons) b.disabled = ec.state !== 'reply';
        $('echo-pads').hidden = ec.state === 'done';
        $<HTMLButtonElement>('echo-again').hidden = ec.state === 'done';
        $<HTMLButtonElement>('echo-again').disabled = ec.state !== 'reply';
        $('echo-leave').textContent = ec.state === 'done' ? 'Hello, you' : 'Not now';
        $('echo-leave').classList.toggle('primary', ec.state === 'done');
        if (ec.state === 'listen' && ec.play !== echoPlayed) {
          echoPlayed = ec.play;
          const run = ++echoRun;
          // It slows down for anyone finding it hard.
          const gap = ec.misses > 2 ? 760 : 520;
          ec.rings.forEach((pad, i) =>
            window.setTimeout(() => {
              if (run !== echoRun) return;
              flash(pad, gap * 0.7);
              h.ring(pad);
            }, 650 + i * gap),
          );
          window.setTimeout(() => run === echoRun && h.onEchoHeard(), 650 + ec.rings.length * gap);
        }
        if (ec.state === 'done') $('echo-leave').focus({ preventScroll: true });
      });

      // Shops: the tailor and Body & Paint.
      const shop = s.mode === 'shop' ? s.shop : null;
      const style = s.progress.style;
      const shopKey = shop
        ? `${shop}|${JSON.stringify(style)}|${SHOP_PARTS[shop].map(({ part }) => STYLE_CATALOGUE[part].map((i) => +isUnlocked(s.progress, i)).join('')).join()}`
        : '';
      set('shop', shopKey, () => {
        const wasOpen = !shopEl.hidden;
        shopEl.hidden = !shop;
        if (!shop) return;
        const text = SHOP_TEXT[shop];
        $('shop-eyebrow').textContent = text.eyebrow;
        $('shop-title').textContent = text.title;
        $('shop-lede').textContent = text.lede;
        const preview = shop === 'tailor' ? drawCourier(style.jacket, 1, style.hat) : drawVan(style.vanBody, style.vanStripe);
        preview.setAttribute('aria-hidden', 'true');
        shopPreview.replaceChildren(preview);
        const focusId = (document.activeElement as HTMLElement | null)?.dataset?.item;
        shopParts.replaceChildren(
          ...SHOP_PARTS[shop].map(({ part, label }) => {
            const fs = document.createElement('fieldset');
            fs.className = 'shop-part';
            const lg = document.createElement('legend');
            lg.textContent = label;
            const row = document.createElement('div');
            row.className = 'shop-items';
            for (const item of STYLE_CATALOGUE[part]) {
              const open = isUnlocked(s.progress, item);
              const b = document.createElement('button');
              b.type = 'button';
              b.className = open ? 'shop-item' : 'shop-item locked';
              b.dataset.item = `${part}:${item.id}`;
              b.setAttribute('aria-pressed', String(style[part] === item.id));
              const chip = document.createElement('span');
              chip.className = 'chip';
              chip.setAttribute('aria-hidden', 'true');
              chip.style.background = item.id === 'none' ? 'transparent' : item.fill;
              chip.style.borderColor = item.id === 'none' ? 'var(--line)' : item.trim;
              const words = document.createElement('span');
              words.textContent = item.name;
              if (!open && item.unlock) {
                const why = document.createElement('small');
                why.textContent = `Locked · ${UNLOCKS[item.unlock]}`;
                words.append(why);
                b.setAttribute('aria-disabled', 'true');
              }
              b.append(chip, words);
              b.addEventListener('click', () => {
                if (!open) {
                  shopStatus.textContent = item.unlock ? `${item.name}: ${UNLOCKS[item.unlock]}.` : '';
                  return;
                }
                h.onShop(part, item.id);
              });
              row.append(b);
            }
            fs.append(lg, row);
            return fs;
          }),
        );
        const u = unlockCount(s.progress);
        if (!wasOpen) shopStatus.textContent = `${u.have} of ${u.all} looks unlocked across both shops.`;
        const again = focusId ? shopParts.querySelector<HTMLButtonElement>(`[data-item="${focusId}"]`) : null;
        (again ?? (wasOpen ? null : $('shop-done')))?.focus({ preventScroll: true });
      });
    },

    toast(text, seconds = 4) {
      toastEl.textContent = text;
      toastEl.hidden = false;
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => (toastEl.hidden = true), seconds * 1000);
    },

    showSheet(info, progress, keep = false) {
      $('sheet-eyebrow').textContent = info.eyebrow;
      $('sheet-title').textContent = info.title;
      $('sheet-lede').textContent = info.lede;
      $('sheet-lede').hidden = !info.lede;
      $('sheet-next').textContent = info.next;
      $('sheet-next').hidden = !info.next;
      resumeBtn.textContent = info.button;
      $('journal').replaceChildren(
        ...journal(progress).flatMap(([k, v]) => {
          const dt = document.createElement('dt');
          dt.textContent = k;
          const dd = document.createElement('dd');
          dd.textContent = v;
          return [dt, dd];
        }),
      );
      $('crew-cards').replaceChildren(...crewCards(progress, h.onTeam));
      $('crew-note').textContent = progress.roster.length > 2 ? 'Two can ride along at a time. Tap to swap.' : progress.roster.length === 2 ? 'Two can ride along at a time.' : 'Just you and the moth, so far.';
      $('new-game-confirm').hidden = true;
      $('new-game-btn').hidden = false;
      sheet.hidden = false;
      if (!keep) {
        sheet.scrollTop = 0;
        resumeBtn.focus({ preventScroll: true });
      }
    },

    hideSheet() {
      sheet.hidden = true;
      (document.activeElement as HTMLElement | null)?.blur?.();
    },

    sheetOpen: () => !sheet.hidden,

    syncSettings(settings) {
      for (const input of document.querySelectorAll<HTMLInputElement>('input[name="preset"]')) {
        input.checked = input.value === settings.preset;
      }
      for (const input of document.querySelectorAll<HTMLInputElement>('input[name="side"]')) {
        input.checked = input.value === settings.side;
      }
      root.dataset.side = settings.side;
      $('preset-note').textContent = PRESETS[settings.preset].summary;
      $<HTMLInputElement>('mute').checked = settings.muted;
      $<HTMLInputElement>('music').checked = settings.music;
    },

    setSaveState(text, failed) {
      $('save-state').textContent = text;
      $('save-state').classList.toggle('failed', failed);
    },
  };
}

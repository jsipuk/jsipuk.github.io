// What each trailer clip shows, and how to get there.
import { progressAt, saveAt } from '../../tests/states.ts';
import { acceptQ01, initialProgress } from '../../src/rules/progress.ts';

export const clips = {
  // Take the red car, let the patrol close right up, then run: along Back Lane, up Depot Lane and into the wall.
  chase: {
    seconds: 2.4,
    skip: 2.6,
    // Extra pixels, so the cut can snap in on the crash.
    scale: 5,
    zoom: 1.7,
    save: () => {
      const s = saveAt(progressAt('mo_vale', 'Q05', 0), { player: { x: 500, y: 694 } });
      s.checkpoint.express = { x: 500, y: 712, heading: Math.PI, borrowed: false };
      return s;
    },
    async ready({ run, settle }) {
      await run(() => reel.tap('KeyE'));
      await settle(10);
      await run(() => {
        const gap = (s) => (s.pursuit && s.vehicle ? Math.hypot(s.pursuit.x - s.vehicle.x, s.pursuit.y - s.vehicle.y) : 1e9);
        reel.drive(
          reel.path([[260, 706], [205, 694], [172, 650], [154, 600], [152, 300]], {
            reach: 26,
            pace: (s) => gap(s) < (s.vehicle?.x > 330 ? 110 : 64) || s.vehicle?.y < 530,
          }),
        );
        reel.until((s) => !s.vehicle || s.vehicle.x < 470, 30);
      });
    },
  },
  /** The same run, seen as it starts along Back Lane. */
  get backlane() {
    return { ...this.chase, seconds: 0.8, skip: 0, scale: 3 };
  },
  // Mo gets the battery and the ferry lights up.
  ferry: {
    seconds: 1.2,
    zoom: 1.7,
    save: () => saveAt(acceptQ01(initialProgress()).progress, { player: { x: 208, y: 62 } }),
    async ready({ run, settle, tapOn }) {
      await run(() => reel.tap('KeyE'));
      await settle(40);
      await tapOn('#prompt-choices button[data-choice="give"]');
      await settle(3);
    },
    css: '#prompt{opacity:0!important}',
  },
  phone: { seconds: 2.4, skip: 2.35, zoom: 2.9, async ready({ run }) { await run(() => reel.drive(reel.path([[92, 566]], { reach: 3 }))); } },
  daily: {
    seconds: 5,
    zoom: 1.6,
    daily: true,
    hud: true,
    async ready({ run }) {
      await run(() =>
        reel.drive(
          reel.path([[110, 690], [152, 640], [152, 540], [180, 478], [240, 470], [430, 508], [452, 510], [648, 510], [850, 470], [872, 470], [1000, 480]], {
            boost: (s) => (s.vehicle.x > 255 && s.vehicle.x < 420) || (s.vehicle.x > 660 && s.vehicle.x < 840),
          }),
        ),
      );
      await run(() => reel.until((s) => s.vehicle.x > 185 && s.vehicle.y < 500, 14));
    },
  },
  // The river is over the quay: along Harbour Road through the water to light the market lamp.
  flood: {
    seconds: 4.4,
    zoom: 1.5,
    save: () => saveAt(progressAt('nell_price', 'Q10', 1), { loc: 'van', van: { x: 560, y: 132, heading: 0 } }),
    async ready({ run }) {
      await run(() => reel.until((s) => s.tide?.level > 0.52, 60, 100));
      await run(() => reel.drive(reel.path([[620, 132], [700, 118], [800, 96], [868, 88]], { reach: 30, boost: (s) => s.vehicle.x < 770 })));
    },
  },
  crab: {
    seconds: 0.8,
    hud: true,
    save: () => {
      const r = acceptQ01(initialProgress());
      const s = saveAt(r.progress, { player: { x: 322, y: 552 } });
      s.checkpoint.express = { x: 900, y: 480, heading: 0, borrowed: false };
      return s;
    },
    async ready({ run, settle }) {
      await run(() => reel.tap('KeyE'));
      await settle(4);
    },
  },
  pigeons: {
    seconds: 2.4,
    zoom: 2.4,
    save: () => saveAt(progressAt('mo_vale', 'Q05', 0), { player: { x: 92, y: 540 } }),
    skip: 0.45,
    async ready({ run }) {
      await run(() => reel.drive(reel.path([[92, 440]], { reach: 4 })));
    },
  },
  paint: {
    seconds: 1,
    hud: true,
    zoom: 2,
    save: () => saveAt(progressAt('mo_vale', 'Q05', 0), { loc: 'van', van: { x: 720, y: 588, heading: 1.57 } }),
    async ready({ run, settle }) {
      await run(() => reel.tap('KeyE'));
      await settle(4);
    },
    async at(t, { tapOn }) {
      if (Math.abs(t - 0.2) < 0.001) await tapOn('#shop-parts button[data-item="vanBody:red"]');
      if (Math.abs(t - 0.4) < 0.001) await tapOn('#shop-parts button[data-item="vanStripe:cream"]');
    },
  },
  reedling: { seconds: 1.4, save: () => saveAt(progressAt('mo_vale', 'Q07', 0), { player: { x: 112, y: 40 } }), hud: true, async ready({ run, settle }) { await run(() => reel.tap('KeyE')); await settle(4); } },
  ada: {
    seconds: 3.4,
    hud: true,
    // The caption goes where the buttons are.
    css: '.ct-moves,.ct-text{opacity:0!important}',
    save: () => saveAt(progressAt('mo_vale', 'Q08', 1), { player: { x: 878, y: 160 } }),
    async ready({ run, settle }) {
      await run(() => reel.tap('KeyE'));
      await settle(20);
    },
    async at(t, { snap, tapOn, run }) {
      if (Math.abs((t % 1) - 0.5) > 0.001) return;
      const cue = await run(() => document.getElementById('ct-intent-name').textContent);
      const move = { Strike: 'brace', Brace: 'brace', 'Winding up': 'strike', Slam: 'brace', 'Off balance': 'strike' }[cue];
      if (!(await snap()).contest?.over) await tapOn(`#ct-moves button[data-move="${t < 1 ? 'strike' : move}"]`);
    },
  },
  title: { seconds: 6.6, title: true, css: '.title-body,.title-foot{display:none!important}' },
};

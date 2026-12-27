// What each trailer clip shows, and how to get there. All of it is the released game, played by a script.
//   cues: things done at a moment in the clip, in seconds.
//   tall: a taller screen, so the action sits below the caption.   scale: extra pixels, for zooming in later.
import { progressAt, saveAt } from '../../tests/states.ts';
import { acceptQ01, initialProgress } from '../../src/rules/progress.ts';

const early = () => acceptQ01(initialProgress()).progress;
/** On the first job with the crab already in your pocket. */
const withCrab = () => {
  const p = early();
  return { ...p, roster: ['wickwing', 'clatterjack'], team: ['wickwing', 'clatterjack'], items: [], flags: [...p.flags, 'counteroffer_heard', 'machine_noticed'] };
};
const redCar = (player, express) => () => {
  const s = saveAt(progressAt('mo_vale', 'Q05', 0), { player });
  s.checkpoint.express = { ...express, borrowed: false };
  return s;
};

/** Take the red car and run: along Back Lane, up Depot Lane. Hang back if the patrol drops out of the picture. */
const run4it = async ({ run, settle }) => {
  await run(() => reel.tap('KeyE'));
  await settle(10);
  await run(() => {
    const lead = (s) => (s.pursuit && s.vehicle ? Math.hypot(s.pursuit.x - s.vehicle.x, s.pursuit.y - s.vehicle.y) : 1e9);
    reel.drive(
      reel.path([[260, 706], [205, 694], [172, 650], [154, 600], [152, 300]], {
        reach: 26,
        pace: (s) => lead(s) < (s.vehicle?.y < 670 ? 82 : s.vehicle?.x > 330 ? 76 : 64) || s.vehicle?.y < 560,
      }),
    );
    reel.until((s) => !s.vehicle || s.vehicle.x < 470, 30);
  });
};

export const clips = {
  // Round the corner with the patrol on your bumper, up Depot Lane and into the wall.
  crash: {
    seconds: 3.6,
    skip: 1.3,
    scale: 5,
    zoom: 1.35,
    save: redCar({ x: 500, y: 694 }, { x: 500, y: 712, heading: Math.PI }),
    ready: run4it,
  },
  // The depot phone starts to ring; you walk over and answer. The first second plays under black.
  phone: {
    seconds: 3.7,
    zoom: 2.4,
    tall: true,
    save: () => saveAt(initialProgress(), { player: { x: 93, y: 626 } }),
    css: '#prompt{opacity:0!important}',
    async ready({ run }) {
      await run(() => {
        const n = reel.rings;
        reel.until(() => reel.rings > n, 8);
      });
    },
    cues: [
      [0.95, ({ run }) => run(() => reel.drive(reel.path([[92, 566]], { reach: 3 })))],
      [2.15, ({ run }) => run(() => (reel.drive(null), reel.tap('KeyE')))],
    ],
  },
  // Up Depot Lane and flat out along Station Road.
  van: {
    seconds: 3.4,
    zoom: 1.9,
    tall: true,
    save: () => {
      const p = early();
      return saveAt({ ...p, flags: [...p.flags, 'van_tuned'] }, { loc: 'van', van: { x: 152, y: 640, heading: -Math.PI / 2 } });
    },
    async ready({ run }) {
      await run(() => {
        reel.drive(reel.path([[152, 540], [180, 478], [240, 470], [480, 484], [700, 484]], { boost: (s) => s.vehicle.x > 235 }));
        reel.until((s) => s.vehicle.y < 575, 10);
      });
    },
  },
  // Out of the van and into the red car by the ticket office. Nobody's looking.
  nick: {
    seconds: 3.2,
    zoom: 2.4,
    tall: true,
    save: () => {
      const s = saveAt(progressAt('mo_vale', 'Q05', 0), { player: { x: 290, y: 508 }, van: { x: 268, y: 486, heading: 0 } });
      s.checkpoint.express = { x: 344, y: 536, heading: 0, borrowed: false };
      return s;
    },
    async ready({ run }) {
      await run(() => reel.drive(reel.path([[338, 516]], { reach: 4 })));
    },
    cues: [
      [0.9, ({ run }) => run(() => (reel.drive(null), reel.tap('KeyE')))],
      [1.15, ({ run }) => run(() => reel.drive(reel.path([[420, 500], [900, 484]])))],
    ],
  },
  /** The same run from the start: along Back Lane with the patrol right behind. */
  get getaway() {
    return { ...this.crash, seconds: 3.4, skip: 0, scale: 4, zoom: 1.5 };
  },
  // "A crab in the coin return." Dim the moth, offer a washer, make a friend.
  crab: {
    seconds: 3.2,
    tall: true,
    hud: true,
    save: () => {
      const s = saveAt(early(), { player: { x: 322, y: 552 } });
      s.checkpoint.express = { x: 900, y: 480, heading: 0, borrowed: false };
      return s;
    },
    async ready({ run, settle }) {
      await run(() => reel.tap('KeyE'));
      await settle(4);
    },
    cues: [
      [1.0, ({ tapOn }) => tapOn('#enc-choices button[data-act="dim"]')],
      [1.9, ({ tapOn }) => tapOn('#enc-choices button[data-act="offer_washer"]')],
    ],
  },
  // The yard's the way through to the river, and it's shut.
  shut: {
    seconds: 2.6,
    zoom: 2.3,
    hud: true,
    css: '#pad-zone,#pad-base,#pad-knob,#pad-label{opacity:0!important}#act-btn{opacity:1!important;filter:none!important;background:#0d2a30!important;color:#efe4c8!important;transform:scale(1.6)!important;transform-origin:0 100%!important}',
    save: () => {
      const s = saveAt(early(), { player: { x: 356, y: 506 } });
      s.checkpoint.express = { x: 900, y: 480, heading: 0, borrowed: false };
      return s;
    },
    async ready({ run }) {
      await run(() => reel.drive(reel.path([[356, 450]], { reach: 4 })));
    },
  },
  // Strong claws: the crab rolls the yard shutter up and you walk in.
  shutter: {
    seconds: 3.2,
    zoom: 2.3,
    save: () => {
      const s = saveAt(withCrab(), { player: { x: 356, y: 452 } });
      s.checkpoint.express = { x: 900, y: 480, heading: 0, borrowed: false };
      return s;
    },
    cues: [
      [0.3, ({ run }) => run(() => reel.tap('KeyE'))],
      [1.4, ({ run }) => run(() => reel.drive(reel.path([[358, 340]], { reach: 4 })))],
    ],
  },
  // Up to Mo, hand over the battery, and the ferry lights up.
  ferry: {
    seconds: 4.2,
    zoom: 1.9,
    tall: true,
    save: () => saveAt(early(), { player: { x: 240, y: 70 } }),
    css: '#prompt{opacity:0!important}',
    async ready({ run }) {
      await run(() => reel.drive(reel.path([[208, 62]], { reach: 4 })));
    },
    cues: [
      [0.45, ({ run }) => run(() => (reel.drive(null), reel.tap('KeyE')))],
      [0.8, ({ tapOn }) => tapOn('#prompt-choices button[data-choice="give"]')],
      [1.25, ({ run }) => run(() => reel.drive(reel.path([[136, 54]], { reach: 5 })))],
    ],
  },
  title: { seconds: 6.6, title: true, css: '.title-body,.title-foot{display:none!important}' },
};

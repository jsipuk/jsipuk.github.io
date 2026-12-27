// The cut: 30 seconds at 120 beats a minute, so a beat is half a second and a bar is two.
//
// The story: a crash. Earlier that night the depot phone rings, and Mo needs a battery for the last ferry.
// You set off in the van, borrow a faster car, and the patrol notices; that's the crash. On foot now, you
// make friends with a crab, it opens the way through, and the ferry lights up.
export const LENGTH = 30;
export const FPS = 60;
/** The address on the end screen. Null leaves it off. */
export const LINK = null;
export const TITLE = 25;

/** `at`..`to` on the timeline; `from` is where in the clip it starts. `focus` is the point the camera pushes towards. */
export const SHOTS = [
  { at: 0, to: 1.5, clip: 'crash', from: 0.47, push: [1.22, 1.32], focus: [0.62, 0.82], gain: 1.7, beacon: [0.72, 1.04] },
  // Straight in on the car, and the game's own word for it.
  { at: 1.5, to: 2, clip: 'crash', from: 1.97, speed: 0.6, push: [2.5, 2.7], focus: [0.5, 0.78], gain: 1.2 },
  { at: 3, to: 6, clip: 'phone', from: 1, push: [1.0, 1.08], focus: [0.5, 0.5], gain: 0.95, sound: [2, 6, 0] },
  { at: 6, to: 9, clip: 'van', from: 0.1, push: [1.0, 1.05], focus: [0.5, 0.55], gain: 1.2 },
  { at: 9, to: 11.5, clip: 'nick', from: 0.05, push: [1.0, 1.05], punch: 0.06, focus: [0.5, 0.58], gain: 1.2 },
  { at: 11.5, to: 14.5, clip: 'getaway', from: 0.3, push: [1.12, 1.18], punch: 0.06, focus: [1, 0.7], gain: 1.4, beacon: [1.05, 0.62] },
  { at: 14.5, to: 15, clip: 'crash', from: 1.97, speed: 0.6, push: [2.5, 2.7], focus: [0.5, 0.78], gain: 1.2 },
  { at: 15, to: 18, clip: 'crab', from: 0.1, push: [1.0, 1.0], punch: 0.06, gain: 1.1 },
  { at: 18, to: 21, clip: 'shutter', from: 0.1, push: [1.12, 1.18], punch: 0.06, focus: [0.5, 0.35], gain: 1.3 },
  { at: 21, to: 25, clip: 'ferry', from: 0.02, push: [1.0, 1.1], focus: [0.5, 0.25], gain: 1.2 },
  { at: TITLE, to: 30, clip: 'title', from: 0.55, push: [1.06, 1.0], focus: [0.5, 0.72], gain: 0 },
];

/** Words land one at a time. An asterisk makes a word amber. `top` is the first line's baseline. */
export const CAPTIONS = [
  { at: 2.05, to: 3, lines: ['Earlier', 'that night…'], every: 0.15, quiet: true, top: 900 },
  { at: 3, to: 4.85, lines: ['Answer', 'the *phone.'], every: 0.25 },
  { at: 9, to: 11.3, lines: ['Borrow a', '*faster *car.'], every: 0.25 },
  { at: 12, to: 14.4, lines: ['They', '*noticed.'], every: 0.25, top: 1430 },
  { at: 15, to: 17.8, lines: ['Make an', '*odd *friend.'], every: 0.25, top: 270 },
  { at: 18.5, to: 20.8, lines: ['Handy', '*claws.'], every: 0.25, top: 1430 },
  { at: 21, to: 22.9, lines: ['Get the last', '*ferry *home.'], every: 0.25, top: 1370 },
];

/** Things people say, along the bottom unless `top` is set. These are their lines in the game. */
export const QUOTES = [
  { at: 4.95, to: 8.7, top: 170, who: 'Mo Vale', role: 'Ferry Crew', text: 'Starter’s dead. Last ferry’s full. Tell me you’ve still got that battery.' },
  { at: 23, to: 24.9, who: 'Mo Vale', role: 'Ferry Crew', text: 'Listen to her go. I owe you one.' },
];

/** Where the picture jolts: time, strength, and how much of a flash (the first frame stays clean: it's the thumbnail). */
export const HITS = [[0, 0.7, 0], [1.5, 1.8, 0.8], [9, 0.5, 0.15], [11.5, 0.5, 0.15], [14.5, 1.8, 0.8], [15, 0.4, 0.1], [18, 0.4, 0.1], [21, 0.4, 0.1], [TITLE, 1.4]];

// The cut: 30 seconds at 120 beats a minute, so a beat is half a second and a bar is two.
//
// The story, each scene causing the next: a crash. Earlier that night the depot phone rings; the last ferry's
// stuck and Mo needs a battery. You set off in the van, swap it for a faster car, and the patrol notices. That's
// the crash. The car's gone and the way through is shut, but strong claws could lift it, so you make friends with
// a crab. It lifts the shutter, you hand over the battery, and the ferry lights up.
export const LENGTH = 30;
export const FPS = 60;
/** The address on the end screen. Null leaves it off. */
export const LINK = 'jsip.uk/lowbridge';
export const TITLE = 26;

/** When the car meets the wall in the `crash` clip. */
const BUMP = 2.66;

/** `at`..`to` on the timeline; `from` is where in the clip it starts. `focus` is the point the camera pushes towards. */
export const SHOTS = [
  { at: 0, to: 2.5, clip: 'crash', from: BUMP - 2.5, push: [1.25, 1.42], focus: [1, 0.72], gain: 1.7, beacon: [1.05, 0.66, 0.5, 1.04] },
  // Straight in on the car, and the game's own word for it.
  { at: 2.5, to: 3, clip: 'crash', from: BUMP, speed: 0.6, push: [3.1, 3.35], focus: [0.45, 0.72], gain: 1.2 },
  { at: 4, to: 6.5, clip: 'phone', from: 1, push: [1.0, 1.07], focus: [0.5, 0.5], gain: 0.95, sound: [3, 6.5, 0] },
  { at: 6.5, to: 9.5, clip: 'van', from: 0.38, push: [1.0, 1.05], focus: [0.5, 0.55], gain: 1.2 },
  { at: 9.5, to: 12, clip: 'nick', from: 0.05, push: [1.0, 1.05], punch: 0.06, focus: [0.5, 0.58], gain: 1.2 },
  { at: 12, to: 14.5, clip: 'getaway', from: 0.7, push: [1.12, 1.18], punch: 0.06, focus: [1, 0.7], gain: 1.4, beacon: [1.05, 0.62, 0.8, 0.9] },
  { at: 14.5, to: 15, clip: 'crash', from: BUMP, speed: 0.6, push: [3.1, 3.35], focus: [0.45, 0.72], gain: 1.2 },
  { at: 15, to: 17, clip: 'shut', from: 0.5, push: [1.0, 1.0], punch: 0.05, gain: 1.2 },
  { at: 17, to: 19.5, clip: 'crab', from: 0.5, push: [1.0, 1.0], punch: 0.06, gain: 1.1 },
  { at: 19.5, to: 22, clip: 'shutter', from: 0.15, push: [1.12, 1.18], punch: 0.06, focus: [0.5, 0.35], gain: 1.3 },
  { at: 22, to: 26, clip: 'ferry', from: 0.1, push: [1.0, 1.1], focus: [0.5, 0.25], gain: 1.2 },
  { at: TITLE, to: 30, clip: 'title', from: 0.55, push: [1.06, 1.0], focus: [0.5, 0.72], gain: 0 },
];

/** Words land one at a time. An asterisk makes a word amber. `top` is the first line's baseline. */
export const CAPTIONS = [
  { at: 3.05, to: 4, lines: ['Earlier', 'that night…'], every: 0.15, quiet: true, top: 900 },
  { at: 4, to: 5.3, lines: ['Answer', 'the *phone.'], every: 0.2 },
  { at: 8, to: 9.5, lines: ['Deliver', 'the *battery.'], every: 0.125 },
  { at: 9.5, to: 11.95, lines: ['In a hurry?', 'Borrow a', '*faster *car.'], every: 0.125 },
  { at: 12.25, to: 14.45, lines: ['They', '*noticed.'], every: 0.25, top: 1430 },
  { at: 15, to: 16.95, lines: ['Car’s gone.', 'Way’s *shut.'], every: 0.25 },
  { at: 17, to: 19.4, lines: ['Make an', '*odd *friend.'], every: 0.125, top: 270 },
  { at: 19.75, to: 21.9, lines: ['Strong', '*claws.'], every: 0.25, top: 1430 },
  { at: 22, to: 23.8, lines: ['Save the', 'last *ferry.'], every: 0.125, top: 1370 },
];

/** Things people say, along the bottom unless `top` is set. These are their lines in the game. */
export const QUOTES = [
  { at: 5.3, to: 7.95, top: 170, who: 'Mo Vale', role: 'Ferry Crew', text: 'Starter’s dead. Last ferry’s full. Tell me you’ve still got that battery.' },
  { at: 23.85, to: 25.9, who: 'Mo Vale', role: 'Ferry Crew', text: 'Listen to her go. I owe you one.' },
];

/** Where the picture jolts: time, strength, and how much of a flash (the first frame stays clean: it's the thumbnail). */
export const HITS = [[0, 0.7, 0], [2.5, 1.8, 0.8], [9.5, 0.5, 0.15], [12, 0.5, 0.15], [14.5, 1.8, 0.8], [17, 0.4, 0.1], [19.5, 0.4, 0.1], [22, 0.4, 0.1], [TITLE, 1.4]];

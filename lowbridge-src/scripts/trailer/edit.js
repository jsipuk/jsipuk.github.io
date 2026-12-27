// The cut: 30 seconds at 120 beats a minute, so a beat is half a second and a bar is two.
export const LENGTH = 30;
export const FPS = 60;

/** `at`..`to` on the timeline; `from` is where in the clip it starts. `focus` is the point the camera pushes towards. */
export const SHOTS = [
  { at: 0, to: 1.5, clip: 'chase', from: 0.47, push: [1.22, 1.32], focus: [0.62, 0.82], gain: 1.7, beacon: true },
  // Straight in on the car, and the game's own word for it.
  { at: 1.5, to: 2, clip: 'chase', from: 1.97, speed: 0.6, push: [2.5, 2.7], focus: [0.5, 0.78], gain: 1.2 },
  { at: 2.5, to: 4, clip: 'phone', from: 0.5, push: [1.0, 1.1], focus: [0.5, 0.3], gain: 0.95, sound: [2, 4, 0] },
  { at: 4, to: 8, clip: 'daily', from: 0.2, push: [1, 1], punch: 0.1, gain: 1.1 },
  { at: 8, to: 10, clip: 'pigeons', from: 0.2, push: [1.0, 1.07], punch: 0.1, focus: [0.5, 0.45], gain: 1.2 },
  { at: 10, to: 11, card: 'wickwing' },
  { at: 11, to: 12, card: 'clatterjack' },
  { at: 12, to: 13, card: 'reedling' },
  { at: 13, to: 16, clip: 'ada', from: 0, push: [1.0, 1.0], punch: 0.1, gain: 1.2 },
  { at: 16, to: 20, clip: 'flood', from: 0.1, push: [1.0, 1.3], punch: 0.1, focus: [0.5, 0.36], gain: 1.2 },
  { at: 20, to: 20.5, clip: 'paint', from: 0.04, push: [1.0, 1.05], focus: [0.5, 0], gain: 1 },
  { at: 20.5, to: 21, clip: 'ferry', from: 0.02, speed: 2.3, push: [1.35, 1.45], focus: [0.12, 0.2], gain: 1 },
  { at: 21, to: 21.5, clip: 'crab', from: 0.1, push: [1.0, 1.05], focus: [0.5, 0.4], gain: 1 },
  { at: 21.5, to: 22, clip: 'backlane', from: 0, push: [1.25, 1.35], focus: [0.7, 0.55], gain: 1.4 },
  { at: 22, to: 22.5, clip: 'reedling', from: 0.05, push: [1.0, 1.05], focus: [0.5, 0.4], gain: 1.2 },
  { at: 22.5, to: 23, clip: 'daily', from: 4.3, push: [1.0, 1.06], focus: [0.5, 0.45], gain: 1.2 },
  { at: 24, to: 30, clip: 'title', from: 0.55, push: [1.06, 1.0], focus: [0.5, 0.72], gain: 0 },
];

/** Words land one at a time. An asterisk makes a word amber. */
export const CAPTIONS = [
  { at: 2.0, to: 3.7, lines: ['Earlier', 'that night…'], every: 0.25, quiet: true },
  { at: 4.0, to: 5.9, lines: ['Drive with', '*one *thumb'], every: 0.125 },
  { at: 6.0, to: 7.9, lines: ['Eight doors.', '*One *clock.'], every: 0.25 },
  { at: 8.0, to: 9.9, lines: ['Bother', '*pigeons.'], every: 0.5, low: true },
  { at: 13.0, to: 15.9, lines: ['Pick', '*odd *fights.'], every: 0.25, low: 1480 },
  { at: 16.0, to: 18.9, lines: ['The river’s', '*coming *up.'], every: 0.25, low: true },
];

export const CARDS = {
  wickwing: { name: 'Wickwing', line: 'Moth. Works nights.', poses: ['ready', 'brace'], light: '#c9762c', dark: '#1c1210' },
  clatterjack: { name: 'Clatterjack', line: 'Lives in a ticket machine.', poses: ['ready', 'open'], light: '#2f7f7a', dark: '#071a1f' },
  reedling: { name: 'The Reedling', line: 'Rings like a phone.', poses: ['ready', 'open'], light: '#4d6fa3', dark: '#0a1424' },
};

/** Where the picture jolts: time, strength, and how much of a flash (the first frame stays clean: it's the thumbnail). */
export const HITS = [[0, 0.7, 0], [1.5, 1.8, 0.8], [4, 0.5], [8, 0.35], [10, 0.5], [11, 0.5], [12, 0.5], [13, 0.5], [13.5, 0.6, 0.12], [14.5, 0.4, 0], [15.5, 0.7, 0.15], [16, 0.7], [20, 0.3], [20.5, 0.3], [21, 0.3], [21.5, 0.3], [22, 0.3], [22.5, 0.3], [24, 1.4]];

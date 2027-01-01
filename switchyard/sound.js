// Original mechanical Foley, synthesized from filtered noise.
(() => {
  'use strict';

  let context, master, noise, enabled = false;
  const active = new Set();
  const lastPlayed = new Map();

  function enable(value) {
    enabled = Boolean(value);
    if (!enabled) {
      if (context && master) {
        const now = context.currentTime;
        master.gain.setTargetAtTime(0, now, 0.008);
        for (const source of active) source.stop(now + 0.04);
      }
      lastPlayed.clear();
      return false;
    }

    try {
      if (!context || context.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        context = new Audio();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      master.gain.setTargetAtTime(0.44, context.currentTime, 0.01);
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {
      enabled = false;
    }
    return enabled;
  }

  function burst(at, length, type, startHz, endHz, volume, attack) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(startHz, at);
    filter.frequency.exponentialRampToValueAtTime(endHz, at + length);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.linearRampToValueAtTime(volume, at + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(level).connect(master);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      filter.disconnect();
      level.disconnect();
    };
    source.start(at, Math.random() * 0.9);
    source.stop(at + length + 0.01);
  }

  function play(cue) {
    if (!enabled || !context || context.state === 'closed') return;
    if (!['switch', 'depart', 'arrive'].includes(cue)) return;
    const at = context.currentTime + 0.015;
    if (at - (lastPlayed.get(cue) ?? -Infinity) < (cue === 'switch' ? 0.09 : 1.1)) return;
    lastPlayed.set(cue, at);
    if (cue === 'switch') {
      burst(at, 0.045, 'bandpass', 2800, 1100, 0.7, 0.002);
      burst(at + 0.035, 0.084, 'lowpass', 880, 220, 0.85, 0.004);
    } else if (cue === 'depart') {
      burst(at, 2.8, 'lowpass', 420, 140, 0.90, 0.45);
      const joints = [0.10, 0.22, 0.62, 0.72, 1.01, 1.09, 1.31, 1.38, 1.57, 1.63];
      joints.forEach((delay, i) => {
        burst(at + delay, 0.13, 'bandpass', 1250 - i * 55, 320, 0.62 - i * 0.045, 0.003);
      });
    } else {
      burst(at, 0.62, 'lowpass', 380, 105, 0.80, 0.045);
      burst(at + 0.08, 1.4, 'bandpass', 3500, 540, 0.35, 0.12);
      burst(at + 1.05, 0.14, 'lowpass', 1400, 240, 0.56, 0.005);
    }
  }

  window.YardSound = Object.freeze({enable, play});
})();

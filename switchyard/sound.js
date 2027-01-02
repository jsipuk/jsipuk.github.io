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

  function play(cue, world='rail') {
    if (!enabled || !context || context.state === 'closed') return;
    if (!['switch', 'depart', 'arrive'].includes(cue)) return;
    const at = context.currentTime + 0.015;
    if (at - (lastPlayed.get(cue) ?? -Infinity) < (cue === 'switch' ? 0.09 : 1.1)) return;
    lastPlayed.set(cue, at);
    // Each world uses its own mechanical or environmental Foley.
    if (world==='storm') {
      const count=cue==='switch'?1:cue==='depart'?3:5;
      for(let i=0;i<count;i++){
        burst(at+i*.1,.065,'bandpass',2400+i*190,650+i*130,.33,.008);
      }
      if(cue!=='switch') burst(at,.8,'lowpass',180,390,.44,.18);
      return;
    }
    if (world==='orbit') {
      if (cue==='depart') {
        burst(at,1.7,'lowpass',190,840,0.72,0.55);
        burst(at+0.54,1.5,'bandpass',1250,400,0.3,0.18);
      } else if(cue==='arrive') {
        burst(at,0.6,'lowpass',580,95,0.67,0.045);
        burst(at+0.54,0.18,'bandpass',910,240,0.6,0.008);
      } else burst(at,0.08,'bandpass',1800,2600,0.63,0.002);
      return;
    }
    if (world==='frontier') {
      const count=cue==='depart'?6:cue==='arrive'?3:1;
      for(let i=0;i<count;i++) {
        burst(at+i*0.19,0.19,'bandpass',950,400,0.52,0.02);
        burst(at+i*0.19+0.03,0.08,'lowpass',460,150,0.67,0.005);
      }
      return;
    }
    if (world==='field') {
      const count=cue==='switch'?1:cue==='depart'?4:3;
      for(let i=0;i<count;i++){
        burst(at+i*0.22,0.2,'highpass',1900,3300,0.13,0.055);
        burst(at+i*0.22+0.09,0.12,'bandpass',cue==='arrive'?3900:1100,1800,0.22,0.023);
      }
      return;
    }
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

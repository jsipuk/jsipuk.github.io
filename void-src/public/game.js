// ═══════════════════════════════════════════════════════
//  V O I D  ·  drag to survive  ·  nova to destroy
// ═══════════════════════════════════════════════════════

const C          = document.getElementById('c');
const ctx        = C.getContext('2d');
const hudEl      = document.getElementById('hud');
const timeEl     = document.getElementById('time');
const livesEl    = document.getElementById('lives');
const blastEl    = document.getElementById('blast');
const shareEl    = document.getElementById('share');
const pauseOL    = document.getElementById('pause-overlay');
const btnResume  = document.getElementById('btn-resume');
const btnMute    = document.getElementById('btn-mute');
const btnQuit    = document.getElementById('btn-quit');
const pauseBtn   = document.getElementById('pause-btn');
const privacyBtn = document.getElementById('privacy-btn');
const kofiEl     = document.getElementById('kofi');
const privacyDlg = document.getElementById('privacy');
const PI2        = Math.PI * 2;
const clamp      = (v,a,b)=>v<a?a:v>b?b:v;

// ── Constants ────────────────────────────────────────────
const PR=14, TRAIL=26, NOVA_MS=9500, NOVA_SPD=9;
const LERP=0.17, INV_MS=1600, BASE_INT=1750, BASE_SPD=1.25, LVL_INT=12000;
const MAX_LIVES=4, MAX_ENEMIES=90, MAX_ESPD=6.0;
const GRAZE=30, SLOW_MS=4500, SLOW_F=0.35;
const KEY_REACH=90;             // how far ahead keyboard sets the move target
const RESUME_MS=1500;           // 3-2-1 after unpausing
const OVER_LOCK_MS=700;         // ignore frantic taps right after dying
const LS_KEY='void_v4_hi';
const TOUCH=matchMedia('(pointer:coarse)').matches;
const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;

// Storage can throw (private mode, blocked cookies); the game must still run
function loadHi() { try { return +localStorage.getItem(LS_KEY)||0; } catch(e) { return 0; } }
// jsip.uk, the game's first home, forwards a player's best time as #best=<ms>
function adoptBest() {
  const m=/^#best=(\d{1,8})$/.exec(location.hash);
  if (!m) return;
  try { if (+m[1]>loadHi()) localStorage.setItem(LS_KEY,+m[1]); } catch(e){}
  history.replaceState(null,'',location.pathname+location.search);
}
function saveHi(ms) {
  if (ms<=G.hi) return;
  G.hi=ms;
  try { localStorage.setItem(LS_KEY,ms); } catch(e){}
}

// ── Canvas sizing (high-DPI aware) ──────────────────────
let W=0, H=0, vignette=null;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  C.width  = Math.round(W * dpr);
  C.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  vignette = ctx.createRadialGradient(W/2, H/2, 0, W/2, H/2, Math.max(W,H)*0.6);
  vignette.addColorStop(0, 'rgba(10,35,80,0.10)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.35)');
  if (G) {
    G.stars = makeStars();
    G.px = clamp(G.px, PR, W-PR); G.py = clamp(G.py, PR, H-PR);
    G.tx = clamp(G.tx, PR, W-PR); G.ty = clamp(G.ty, PR, H-PR);
  }
}

// ═══════════════════════════════════════════════════════
//  S P R I T E S  (pre-baked glows — shadowBlur only at bake
//  time, never in the frame loop: huge win on mobile GPUs)
// ═══════════════════════════════════════════════════════
const E_BASE = 24;                 // baked enemy radius (px)
const enemySprites = new Map();

function enemySprite(hue, lit) {
  const key = hue*1000 + lit;
  let s = enemySprites.get(key);
  if (s) return s;
  const size = E_BASE*5, cx = size/2;
  s = document.createElement('canvas'); s.width = s.height = size;
  const g = s.getContext('2d');
  const gr = g.createRadialGradient(cx,cx,E_BASE*0.45, cx,cx,E_BASE*2.2);
  gr.addColorStop(0, `hsla(${hue},90%,${lit}%,0.32)`);
  gr.addColorStop(1, `hsla(${hue},90%,${lit}%,0)`);
  g.fillStyle = gr; g.fillRect(0,0,size,size);
  g.shadowColor = `hsl(${hue},90%,${lit}%)`; g.shadowBlur = 12;
  g.fillStyle = 'rgba(0,0,8,0.85)';
  g.beginPath(); g.arc(cx,cx,E_BASE,0,PI2); g.fill();
  g.strokeStyle = `hsl(${hue},90%,${lit}%)`; g.lineWidth = 4.5;
  g.stroke();
  enemySprites.set(key, s);
  return s;
}

let playerSprite = null;
function bakePlayer() {
  // Radial gradients only — shadowBlur bleeds past the canvas edge and
  // shows up as a faint square halo around the orb.
  const r = PR*2, size = Math.ceil(r*6.5), cx = size/2;   // baked at 2x for crispness
  playerSprite = document.createElement('canvas');
  playerSprite.width = playerSprite.height = size;
  const g = playerSprite.getContext('2d');
  let gr = g.createRadialGradient(cx,cx,0, cx,cx,r*3);
  gr.addColorStop(0,'rgba(68,170,255,0.50)');
  gr.addColorStop(0.38,'rgba(68,170,255,0.20)');
  gr.addColorStop(1,'rgba(68,170,255,0)');
  g.fillStyle=gr; g.beginPath(); g.arc(cx,cx,r*3,0,PI2); g.fill();
  gr = g.createRadialGradient(cx,cx,0, cx,cx,r*1.5);
  gr.addColorStop(0,'rgba(136,221,255,0.85)');
  gr.addColorStop(0.65,'rgba(136,221,255,0.50)');
  gr.addColorStop(1,'rgba(136,221,255,0)');
  g.fillStyle=gr; g.beginPath(); g.arc(cx,cx,r*1.5,0,PI2); g.fill();
  gr = g.createRadialGradient(cx,cx,0, cx,cx,r*1.18);
  gr.addColorStop(0,'rgba(240,250,255,1)');
  gr.addColorStop(0.8,'rgba(240,250,255,1)');
  gr.addColorStop(1,'rgba(240,250,255,0)');
  g.fillStyle=gr; g.beginPath(); g.arc(cx,cx,r*1.18,0,PI2); g.fill();
}

const PICKUP_COL = { life:'#44ff88', slow:'#cc88ff', nova:'#00ccff' };
const pickupSprites = {};
function bakePickups() {
  for (const type of ['life','slow','nova']) {
    const size=72, cx=36, col=PICKUP_COL[type];
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(cx,cx,4, cx,cx,34);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha=0.38; g.fillStyle=gr; g.fillRect(0,0,size,size);
    g.globalAlpha=1;
    g.fillStyle='rgba(0,0,10,0.8)';
    g.beginPath(); g.arc(cx,cx,15,0,PI2); g.fill();
    g.strokeStyle=col; g.lineWidth=2;
    g.beginPath(); g.arc(cx,cx,15,0,PI2); g.stroke();
    g.fillStyle=col; g.strokeStyle=col;
    if (type==='life') {                       // plus
      g.fillRect(cx-2,cx-8,4,16); g.fillRect(cx-8,cx-2,16,4);
    } else if (type==='slow') {                // clock
      g.lineWidth=2;
      g.beginPath(); g.arc(cx,cx,7,0,PI2); g.stroke();
      g.beginPath(); g.moveTo(cx,cx); g.lineTo(cx,cx-5); g.moveTo(cx,cx); g.lineTo(cx+4,cx); g.stroke();
    } else {                                   // 4-point star
      g.beginPath();
      g.moveTo(cx,cx-9); g.lineTo(cx+2.5,cx-2.5); g.lineTo(cx+9,cx); g.lineTo(cx+2.5,cx+2.5);
      g.lineTo(cx,cx+9); g.lineTo(cx-2.5,cx+2.5); g.lineTo(cx-9,cx); g.lineTo(cx-2.5,cx-2.5);
      g.closePath(); g.fill();
    }
    pickupSprites[type] = c;
  }
}

// ═══════════════════════════════════════════════════════
//  C H I P T U N E   E N G I N E
// ═══════════════════════════════════════════════════════

// Music patterns (64 steps = 4 bars of 16th notes; the chord changes
// every 4 steps: C G Am Em F C G G, twice, with a varied answer phrase).
// Semitones from C4 (middle C = 261.63 Hz). null = rest.
const MEL = [
  // call
  16,null,19,null,24,null,23,null,   // E5 G5 C6 B5
  21,null,null,null,19,null,null,null,// A5 ... G5 ...
  17,null,21,null,24,null,21,null,   // F5 A5 C6 A5
  19,null,16,null,12,null,null,null, // G5 E5 C5 ...
  // answer
  24,null,null,null,23,null,19,null, // C6 ... B5 G5
  21,null,16,null,16,null,11,null,   // A5 E5 E5 B4
  17,null,21,null,16,null,12,null,   // F5 A5 E5 C5
  14,null,null,null,11,null,14,null  // D5 ... B4 D5
];
const BAS = [
  -12,null,null,null,-5,null,null,null,  // C3 ... G3 ...
  -3, null,null,null,-8,null,null,null,  // A3 ... E3 ...
  -7, null,null,null, 0,null,null,null,  // F3 ... C4 ...
  -5, null,null,null,-5,null,  2,null,   // G3 ... G3 D4
  -12,null,-12,null,-5,null,-5,null,     // busier second half
  -3, null,-3, null,-8,null,-8,null,
  -7, null,-7, null, 0,null,-7,null,
  -5, null,-5, null,-5,null,-1,null      // ... B3 leads back to C
];
// Arpeggio chord tones (one chord per 4 steps, looping every 32)
const ARPCH = [
  [12,16,19],[7,11,14],[9,12,16],[4,7,11],   // C  G  Am Em
  [5,9,12],[12,16,19],[7,11,14],[7,11,14]    // F  C  G  G
];
const KICK  = [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0];
const SNARE = [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0];
const HIHAT = [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0];

class Chiptune {
  constructor(ac) {
    this.ac       = ac;
    this._bpm     = 148;
    this.step     = 0;
    this.nextBeat = 0;
    this._tid     = null;
    this.playing  = false;
    this.layer    = 0;     // extra musical layers fade in as levels rise

    // Dedicated gain so SFX and music are independent
    this.gain = ac.createGain();
    this.gain.gain.value = 0.13;
    this.gain.connect(ac.destination);

    const pan = v => {
      if (ac.createStereoPanner) { const p=ac.createStereoPanner(); p.pan.value=v; return p; }
      return ac.createGain();
    };

    // Melody: soft lowpass to tame the square wave, panned slightly right,
    // with a dotted-eighth feedback echo panned left for width.
    this.melBus = ac.createGain();
    const melLP = ac.createBiquadFilter(); melLP.type='lowpass'; melLP.frequency.value=4200;
    const melPan = pan(0.12);
    this.melBus.connect(melLP); melLP.connect(melPan); melPan.connect(this.gain);
    this.echo = ac.createDelay(1); this.echo.delayTime.value = this._stepDur()*3;
    const fb  = ac.createGain(); fb.gain.value = 0.30;
    const wet = ac.createGain(); wet.gain.value = 0.20;
    const echoPan = pan(-0.2);
    this.melBus.connect(this.echo);
    this.echo.connect(fb); fb.connect(this.echo);
    this.echo.connect(wet); wet.connect(echoPan); echoPan.connect(this.gain);

    // Bass: lowpassed square = rounder, warmer
    this.basBus = ac.createGain();
    const basLP = ac.createBiquadFilter(); basLP.type='lowpass'; basLP.frequency.value=750;
    const basPan = pan(-0.08);
    this.basBus.connect(basLP); basLP.connect(basPan); basPan.connect(this.gain);

    // Arpeggio
    this.arpBus = ac.createGain();
    const arpPan = pan(-0.18);
    this.arpBus.connect(arpPan); arpPan.connect(this.gain);

    // Pre-bake noise buffers (avoid per-step allocation)
    const sr = ac.sampleRate;
    this._snBuf = this._bakeNoise(sr, 0.08);
    this._htBuf = this._bakeNoise(sr, 0.035);
  }

  _bakeNoise(sr, dur) {
    const n   = (sr * dur) | 0;
    const buf = this.ac.createBuffer(1, n, sr);
    const d   = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _stepDur() { return 60 / this._bpm / 4; } // 16th note seconds

  _osc(semi, t, type = 'square', dur = 0.11, vol = 0.26, bus = null) {
    const freq = 261.63 * Math.pow(2, semi / 12);
    const osc  = this.ac.createOscillator();
    const g    = this.ac.createGain();
    osc.connect(g); g.connect(bus || this.gain);
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.start(t); osc.stop(t + dur + 0.01);
  }

  _kick(t) {
    const osc = this.ac.createOscillator(), g = this.ac.createGain();
    osc.connect(g); g.connect(this.gain); osc.type = 'square';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.start(t); osc.stop(t + 0.2);
  }

  _noise(buf, t, hiFreq, vol, dur) {
    const src  = this.ac.createBufferSource();
    const filt = this.ac.createBiquadFilter();
    const g    = this.ac.createGain();
    src.buffer = buf;
    filt.type = 'highpass'; filt.frequency.value = hiFreq;
    src.connect(filt); filt.connect(g); g.connect(this.gain);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.start(t); src.stop(t + dur + 0.005);
  }

  _schedule() {
    const look = 0.12;
    while (this.nextBeat < this.ac.currentTime + look) {
      const s = this.step % 64, s32 = this.step % 32, t = this.nextBeat;
      if (MEL[s] !== null) {
        this._osc(MEL[s], t, 'square', 0.10, 0.24, this.melBus);
        // octave shimmer joins at higher levels
        if (this.layer >= 3) this._osc(MEL[s]+12, t, 'square', 0.08, 0.06, this.melBus);
      }
      if (BAS[s] !== null) this._osc(BAS[s], t, 'square', 0.10, 0.30, this.basBus);
      // gentle 8th-note arpeggio, louder once the game heats up
      if (s % 2 === 0) {
        const ch = ARPCH[s32 >> 2];
        this._osc(ch[(s>>1) % 3], t, 'triangle', 0.09, this.layer>0 ? 0.085 : 0.05, this.arpBus);
      }
      if (KICK[s32])  this._kick(t);
      if (SNARE[s32] || s===60 || s===62)             // drum fill closing each loop
        this._noise(this._snBuf, t, 1800, 0.22, 0.07);
      if (HIHAT[s32]) this._noise(this._htBuf, t, 6500, (s32%8===2)?0.085:0.05, 0.025);
      else if (this.layer >= 2 && s % 2 === 0)        // denser hats when frantic
        this._noise(this._htBuf, t, 7500, 0.03, 0.02);
      this.nextBeat += this._stepDur();
      this.step++;
    }
  }

  start() {
    if (this.playing) return;
    this.playing  = true;
    this.nextBeat = this.ac.currentTime + 0.06;
    this._tid     = setInterval(() => this._schedule(), 20);
  }

  stop() {
    this.playing = false;
    clearInterval(this._tid);
    this._tid = null;
  }

  speedUp() {            // called on level-up
    this._bpm = Math.min(195, this._bpm + 6);
    this.layer++;
    this.echo.delayTime.value = this._stepDur()*3;
  }
  mute(v)   { this.gain.gain.value = v ? 0 : 0.13; }
  resetBpm() {
    this._bpm = 148; this.layer = 0; this.step = 0;
    this.echo.delayTime.value = this._stepDur()*3;
  }
}

// ═══════════════════════════════════════════════════════
//  S F X  (short synthesized sound effects)
// ═══════════════════════════════════════════════════════
let AC = null, muted = false, music = null;

function ensureAudio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (AC.state !== 'running') AC.resume();
  return AC;
}

// iOS plays WebAudio through the "ambient" audio session, which the
// ring/silent switch mutes — so on most iPhones the game is silent.
// Keeping a looping (actually silent) <audio> element playing flips the
// session to "playback", which ignores the silent switch.
function makeSilentWav() {
  const sr=8000, n=sr/2, buf=new Uint8Array(44+n*2), dv=new DataView(buf.buffer);
  const wr=(o,s)=>{for(let i=0;i<s.length;i++)buf[o+i]=s.charCodeAt(i);};
  wr(0,'RIFF'); dv.setUint32(4,36+n*2,true); wr(8,'WAVE'); wr(12,'fmt ');
  dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,1,true);
  dv.setUint32(24,sr,true); dv.setUint32(28,sr*2,true); dv.setUint16(32,2,true); dv.setUint16(34,16,true);
  wr(36,'data'); dv.setUint32(40,n*2,true);
  let b=''; for(let i=0;i<buf.length;i++) b+=String.fromCharCode(buf[i]);
  return 'data:audio/wav;base64,'+btoa(b);
}

let sessionAudio=null;
function unlockAudio() {
  ensureAudio();   // touchend/click are the most reliable unlock gestures on iOS
  try {
    if (!sessionAudio) {
      sessionAudio = new Audio(makeSilentWav());
      sessionAudio.loop = true;
      sessionAudio.setAttribute('playsinline','');
    }
    if (sessionAudio.paused) sessionAudio.play().catch(()=>{});  // retried on the next gesture
  } catch(e) {}
}
['touchend','mousedown','keydown'].forEach(ev=>document.addEventListener(ev,unlockAudio));

function sndHit() {
  if (muted) return;
  const ac=ensureAudio(),osc=ac.createOscillator(),g=ac.createGain();
  osc.connect(g);g.connect(ac.destination);osc.type='sawtooth';
  osc.frequency.setValueAtTime(220,ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38,ac.currentTime+0.2);
  g.gain.setValueAtTime(0.4,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.22);
  osc.start();osc.stop(ac.currentTime+0.22);
}

function sndNovaPing() {
  if (muted) return;
  const ac=ensureAudio();
  [440,554,659].forEach((f,i)=>{
    const osc=ac.createOscillator(),g=ac.createGain();
    osc.connect(g);g.connect(ac.destination);osc.type='sine';osc.frequency.value=f;
    const t=ac.currentTime+i*0.07;
    g.gain.setValueAtTime(0.2,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.28);
    osc.start(t);osc.stop(t+0.29);
  });
}

function sndNovaFire() {
  if (muted) return;
  const ac=ensureAudio();
  const osc=ac.createOscillator(),filt=ac.createBiquadFilter(),g=ac.createGain();
  filt.type='bandpass';filt.frequency.value=900;filt.Q.value=1.2;
  osc.connect(filt);filt.connect(g);g.connect(ac.destination);osc.type='sawtooth';
  osc.frequency.setValueAtTime(1400,ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(70,ac.currentTime+0.65);
  g.gain.setValueAtTime(0.45,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.65);
  osc.start();osc.stop(ac.currentTime+0.66);
}

function sndLevelUp() {
  if (muted) return;
  const ac=ensureAudio();
  [330,392,494,659].forEach((f,i)=>{
    const osc=ac.createOscillator(),g=ac.createGain();
    osc.connect(g);g.connect(ac.destination);osc.type='triangle';osc.frequency.value=f;
    const t=ac.currentTime+i*0.085;
    g.gain.setValueAtTime(0.16,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.2);
    osc.start(t);osc.stop(t+0.21);
  });
}

function sndPickup() {
  if (muted) return;
  const ac=ensureAudio();
  [660,880,1320].forEach((f,i)=>{
    const osc=ac.createOscillator(),g=ac.createGain();
    osc.connect(g);g.connect(ac.destination);osc.type='sine';osc.frequency.value=f;
    const t=ac.currentTime+i*0.05;
    g.gain.setValueAtTime(0.18,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.14);
    osc.start(t);osc.stop(t+0.15);
  });
}

function sndDead() {
  if (muted) return;
  const ac=ensureAudio(),osc=ac.createOscillator(),g=ac.createGain();
  osc.connect(g);g.connect(ac.destination);osc.type='sawtooth';
  osc.frequency.setValueAtTime(190,ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(26,ac.currentTime+0.95);
  g.gain.setValueAtTime(0.4,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.95);
  osc.start();osc.stop(ac.currentTime+0.96);
}

// ── Haptics & wake lock ──────────────────────────────────
// iOS Safari has no navigator.vibrate; toggling a switch-style checkbox
// produces a haptic tick on iOS 17.4+ (no-op elsewhere).
const hapEl = document.getElementById('hap');
function buzz(p) {
  if (navigator.vibrate) { try { navigator.vibrate(p); } catch(e){} }
  else { try { hapEl.click(); } catch(e){} }
}

let wakeLock = null;
async function reqWake() {
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
    if (G.phase!=='play'||G.paused) relWake();   // paused or died while waiting
  } catch(e){}
}
function relWake() {
  if (wakeLock) { wakeLock.release().catch(()=>{}); wakeLock = null; }
}

// ═══════════════════════════════════════════════════════
//  G A M E   S T A T E
// ═══════════════════════════════════════════════════════
let G;
function initGame() {
  G = {
    phase:'start', px:W/2,py:H/2, tx:W/2,ty:H/2,
    trail:[],trailAcc:0,enemies:[],sparks:[],texts:[],pickups:[],stars:makeStars(),
    t:0,            // game clock (ms): only advances during play, so pausing is free
    elapsedMs:0,lives:3,level:1,
    novaCharge:0,novaReady:false,burst:null,burstId:0,
    shakeAmt:0,invUntil:0,slowUntil:0,flash:0,
    spawnMs:BASE_INT,eSpd:BASE_SPD,
    lastSpawn:-BASE_INT,lastLevel:0,nextPickup:14000+Math.random()*8000,
    paused:false,countdown:0,overAt:0,
    hi:loadHi(),
  };
}

function makeStars() {
  const n = clamp(Math.round(W*H/9000), 70, 170);
  return Array.from({length:n},()=>({
    x:Math.random()*W,y:Math.random()*H,
    r:Math.random()*1.3+0.15,a:Math.random()*0.65+0.12,
    ph:Math.random()*PI2,spd:Math.random()*0.018+0.004,
  }));
}

// ── Enemies ──────────────────────────────────────────────
// Types: 0 chaser · 1 speeder · 2 weaver · 3 splitter
function pickType(sec) {
  const w1 = sec>25 ? Math.min(5,(sec-25)*0.12) : 0;
  const w2 = sec>55 ? Math.min(4,(sec-55)*0.10) : 0;
  const w3 = sec>90 ? Math.min(3,(sec-90)*0.08) : 0;
  let r = Math.random()*(10+w1+w2+w3);
  if ((r-=10)<0) return 0;
  if ((r-=w1)<0) return 1;
  if ((r-=w2)<0) return 2;
  return 3;
}

function spawnEnemy() {
  if (G.enemies.length >= MAX_ENEMIES) return;
  const type=pickType(G.t/1000);
  const side=(Math.random()*4)|0, m=28;
  let x,y;
  if(side===0){x=Math.random()*W;y=-m;}
  else if(side===1){x=W+m;y=Math.random()*H;}
  else if(side===2){x=Math.random()*W;y=H+m;}
  else{x=-m;y=Math.random()*H;}

  let spd=G.eSpd*(0.75+Math.random()*0.5), r, hue, wAmp=0;
  if (type===1)      { r=4.5+Math.random()*3;  spd*=1.75; hue=[24,34,16][(Math.random()*3)|0]; }
  else if (type===2) { r=8+Math.random()*5;    spd*=0.95; hue=[286,300,272][(Math.random()*3)|0]; wAmp=1.4+Math.random()*1.4; }
  else if (type===3) { r=16+Math.random()*5;   spd*=0.55; hue=350; }
  else               { r=7+Math.random()*10;               hue=[355,12,330,348,20][(Math.random()*5)|0]; }
  const lit=56+4*((Math.random()*5)|0);
  G.enemies.push({x,y,r,type,hue,lit,col:`hsl(${hue},90%,${lit}%)`,
    spr:enemySprite(hue,lit),spd,ph:Math.random()*PI2,
    wAmp,wPh:Math.random()*PI2,ignoreBurst:0});
}

function splitEnemy(e, burstId) {
  for (let k=0;k<2;k++) {
    const a=Math.random()*PI2, lit=68;
    G.enemies.push({x:e.x+Math.cos(a)*16,y:e.y+Math.sin(a)*16,
      r:5.5+Math.random()*2,type:0,hue:e.hue,lit,col:`hsl(${e.hue},90%,${lit}%)`,
      spr:enemySprite(e.hue,lit),spd:e.spd*1.9,ph:Math.random()*PI2,
      wAmp:0,wPh:0,ignoreBurst:burstId});
  }
}

// ── Pickups ──────────────────────────────────────────────
function spawnPickup(now) {
  const types=['slow','nova'];
  if (G.lives<MAX_LIVES) types.push('life');
  const type=types[(Math.random()*types.length)|0];
  let x,y,tries=0;
  do {
    x=60+Math.random()*(W-120); y=90+Math.random()*(H-180);
  } while (Math.hypot(x-G.px,y-G.py)<140 && ++tries<8);
  const a=Math.random()*PI2;
  G.pickups.push({x,y,type,born:now,vx:Math.cos(a)*0.25,vy:Math.sin(a)*0.25,ph:Math.random()*PI2});
}

function applyPickup(p, now) {
  if (p.type==='life')      { G.lives=Math.min(MAX_LIVES,G.lives+1); addText(p.x,p.y,'+1 LIFE',PICKUP_COL.life); }
  else if (p.type==='slow') { G.slowUntil=now+SLOW_MS; addText(p.x,p.y,'TIME WARP',PICKUP_COL.slow); }
  else {
    G.novaCharge=1;
    if (!G.novaReady) { G.novaReady=true; blastEl.classList.add('ready'); }
    addText(p.x,p.y,'NOVA CHARGED',PICKUP_COL.nova);
  }
  spk(p.x,p.y,PICKUP_COL[p.type],16,4);
  sndPickup(); buzz(12);
}

function spk(x,y,col,n=14,ms=4) {
  for(let i=0;i<n;i++){
    const a=Math.random()*PI2,v=Math.random()*ms+0.8;
    G.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.random()*2.8+0.7,a:1,col,decay:Math.random()*0.028+0.018});
  }
}

function addText(x,y,txt,col) {
  G.texts.push({x,y:y-22,txt,col,a:1});
}

// ═══════════════════════════════════════════════════════
//  I N P U T
// ═══════════════════════════════════════════════════════
// targetTouches, not touches: a thumb resting on NOVA must not steer the orb
function onTouchStart(e) {
  if(e.cancelable) e.preventDefault();
  if(G.phase!=='play'){ startGame(); return; }
  const t=e.targetTouches[0]; G.tx=t.clientX; G.ty=t.clientY;
}
function onTouchMove(e) {
  if(e.cancelable) e.preventDefault();
  if(G.paused) return;
  const t=e.targetTouches[0]; G.tx=t.clientX; G.ty=t.clientY;
}
C.addEventListener('touchstart', onTouchStart, {passive:false});
C.addEventListener('touchmove',  onTouchMove,  {passive:false});
C.addEventListener('touchend', e=>{if(e.cancelable)e.preventDefault();}, {passive:false});
C.addEventListener('mousedown', e=>{G.tx=e.clientX;G.ty=e.clientY;if(G.phase!=='play')startGame();});
C.addEventListener('mousemove', e=>{if(G.phase==='play'&&!G.paused){G.tx=e.clientX;G.ty=e.clientY;}});

// ── Keyboard ──────────────────────────────────────────
const KEYS = new Set();
const MOVE_KEYS = ['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'];
document.addEventListener('keydown', e => {
  if (privacyDlg.open) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;      // leave browser shortcuts alone
  const k = e.key.toLowerCase();
  if ((k==='enter' || k===' ') && /^(BUTTON|A)$/.test(document.activeElement?.tagName)) return;  // focused button or link wins
  if (MOVE_KEYS.includes(k) || k===' ') e.preventDefault();
  KEYS.add(k);
  if (e.repeat) return;
  if (k==='p' || k==='escape') {
    if (G.phase==='play') { G.paused ? resumeGame() : pauseGame(); }
  }
  if (k===' ' || k==='spacebar') fireNova();
  if (k==='m') toggleMute();
  if (k==='enter' && G.phase!=='play') startGame();
});
document.addEventListener('keyup', e => KEYS.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { KEYS.clear(); pauseGame(); });

function keyboardMove() {
  const kx=(KEYS.has('arrowright')||KEYS.has('d')?1:0)-(KEYS.has('arrowleft')||KEYS.has('a')?1:0);
  const ky=(KEYS.has('arrowdown')||KEYS.has('s')?1:0)-(KEYS.has('arrowup')||KEYS.has('w')?1:0);
  if (kx||ky) {
    const n=Math.hypot(kx,ky);
    G.tx=clamp(G.px+kx/n*KEY_REACH,PR,W-PR);
    G.ty=clamp(G.py+ky/n*KEY_REACH,PR,H-PR);
  }
}

function addBtn(el,fn) {
  el.addEventListener('touchstart',e=>{e.preventDefault();e.stopPropagation();fn();},{passive:false});
  el.addEventListener('click',e=>{
    if(e.detail) el.blur();     // mouse click: hand SPACE/ENTER back to the game
    fn();
  });
}
addBtn(blastEl,   fireNova);
addBtn(pauseBtn,  pauseGame);
addBtn(btnResume, resumeGame);
addBtn(btnMute,   toggleMute);
addBtn(btnQuit,   quitGame);
addBtn(shareEl,   shareScore);
// Plain clicks here: addBtn's touchstart handler would tap through to the open panel
kofiEl.addEventListener('click', e=>{if(e.detail) kofiEl.blur();});
let privacyByPointer=false;
privacyBtn.addEventListener('click', e=>{privacyByPointer=e.detail>0;privacyDlg.showModal();});
privacyDlg.addEventListener('close', ()=>{if(privacyByPointer) privacyBtn.blur();});   // hand ENTER back to the game
document.getElementById('privacy-close').addEventListener('click', ()=>privacyDlg.close());

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    pauseGame();
    if(sessionAudio) sessionAudio.pause();   // don't hold the phone's audio in the background
  }else if(AC&&AC.state!=='running'){
    AC.resume().catch(()=>{});   // iOS suspends the context when backgrounded
  }
});

// ═══════════════════════════════════════════════════════
//  A C T I O N S
// ═══════════════════════════════════════════════════════
function fireNova() {
  if(G.phase==='play'&&G.novaReady&&!G.burst&&!G.paused&&G.countdown<=0){
    G.burst={id:++G.burstId,x:G.px,y:G.py,r:PR+4,
      maxR:Math.hypot(Math.max(G.px,W-G.px),Math.max(G.py,H-G.py))+60};   // reaches the farthest corner
    G.novaCharge=0;G.novaReady=false;
    blastEl.classList.remove('ready');
    spk(G.px,G.py,'#0cf',32,7);sndNovaFire();buzz(20);
  }
}

// Anonymous tally, if the player allows it (counts.js listens)
const count=name=>document.dispatchEvent(new CustomEvent('void:count',{detail:name}));

function startGame() {
  if(G.phase==='play') return;
  if(G.phase==='over'&&performance.now()-G.overAt<OVER_LOCK_MS) return;
  ensureAudio();
  if(!music) music=new Chiptune(AC);
  else music.resetBpm();
  music.mute(muted);
  const hi=G.hi;initGame();G.hi=hi;
  G.phase='play';
  hudEl.classList.remove('hidden');
  blastEl.classList.add('show');blastEl.classList.remove('ready');
  shareEl.classList.remove('show');shareEl.textContent='SHARE SCORE';shareEl.tabIndex=-1;
  music.start();
  reqWake();
  privacyBtn.classList.add('hidden');kofiEl.classList.add('hidden');
  count('game_started');
}

function endGame() {
  G.phase='over';G.elapsedMs=G.t;G.overAt=performance.now();
  G.newBest=G.t>G.hi;
  saveHi(G.t);
  hudEl.classList.add('hidden');blastEl.classList.remove('show','ready');
  spk(G.px,G.py,'#8df',46,8);spk(G.px,G.py,'#fff',18,5);
  G.enemies=[];G.pickups=[];G.trail=[];G.burst=null;
  if(music) music.stop();
  sndDead();buzz([60,40,90]);
  relWake();
  count('game_finished');
}

function pauseGame() {
  if(G.phase!=='play'||G.paused) return;
  G.paused=true;G.countdown=0;pauseOL.classList.remove('hidden');
  blastEl.classList.remove('show');
  if(music) music.stop();
  relWake();
}

function resumeGame() {
  if(!G.paused) return;
  G.paused=false;pauseOL.classList.add('hidden');
  G.countdown=RESUME_MS;     // time to find your orb again before enemies move
  blastEl.classList.add('show');
  ensureAudio();
  if(music) music.start();
  reqWake();
}

function quitGame() {
  saveHi(G.t);
  pauseOL.classList.add('hidden');
  if(music) music.stop();
  const hi=G.hi;initGame();G.hi=hi;
  hudEl.classList.add('hidden');blastEl.classList.remove('show','ready');
  shareEl.classList.remove('show');shareEl.tabIndex=-1;
  privacyBtn.classList.remove('hidden');kofiEl.classList.remove('hidden','over');
  relWake();
}

function toggleMute() {
  muted=!muted;
  btnMute.textContent=muted?'UNMUTE':'MUTE';
  if(music) music.mute(muted);
  if(!muted) sndNovaPing();
}

function shareScore() {
  const txt=`I survived ${msToTime(G.elapsedMs)} in VOID — can you beat it?`, url=location.origin+'/';
  if (navigator.share) {
    navigator.share({title:'VOID',text:txt,url}).then(()=>count('score_shared')).catch(()=>{});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(`${txt} ${url}`).then(()=>{
      count('score_shared');
      shareEl.textContent='COPIED!';
      setTimeout(()=>{shareEl.textContent='SHARE SCORE';},1400);
    }).catch(()=>{});
  }
}

// ═══════════════════════════════════════════════════════
//  L O O P
// ═══════════════════════════════════════════════════════
let prevNow=0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt=clamp(now-prevNow,0,50);prevNow=now;
  const f=dt/16.667;                      // 60fps-equivalent frames elapsed
  let ox=0,oy=0;
  if(G.shakeAmt>0.5){
    if(!CALM){ox=(Math.random()-0.5)*G.shakeAmt*2;oy=(Math.random()-0.5)*G.shakeAmt*2;}
    if(!G.paused)G.shakeAmt*=Math.pow(0.78,f);
  }
  else G.shakeAmt=0;
  ctx.fillStyle='#00000f';ctx.fillRect(0,0,W,H);   // before the shake, so edges never smear
  ctx.save();if(ox||oy)ctx.translate(ox,oy);
  drawBG(now);
  if(G.phase==='play'){
    if(!G.paused){
      if(G.countdown>0)G.countdown-=dt;
      else{G.t+=dt;update(G.t,dt,f);}
    }
    drawScene(G.t);
    if(G.phase==='play'){updateHUD();if(G.countdown>0)drawCountdown();}
  }else{
    updateFx(f);
    drawScene(now);
    if(G.phase==='start')drawStart(now);else drawOver(now);
  }
  ctx.restore();
}

function drawCountdown() {
  const n=Math.ceil(G.countdown/(RESUME_MS/3)),p=(G.countdown%(RESUME_MS/3))/(RESUME_MS/3);
  ctx.save();ctx.textAlign='center';ctx.globalAlpha=0.25+0.75*p;ctx.fillStyle='#8df';
  ctx.font=`900 ${Math.round(56+24*p)}px Orbitron,monospace`;
  ctx.fillText(n,W/2,H*0.32);ctx.restore();
}

function drawBG(now) {
  ctx.fillStyle='#fff';
  for(let i=0;i<G.stars.length;i++){
    const s=G.stars[i];
    ctx.globalAlpha=s.a*(0.6+0.4*Math.sin(now*s.spd+s.ph));
    ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,PI2);ctx.fill();
  }
  ctx.globalAlpha=1;
  ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
}

function update(now,dt,f) {
  keyboardMove();
  // frame-rate-correct exponential approach to target
  const lerp=1-Math.pow(1-LERP,f);
  G.px+=(G.tx-G.px)*lerp;G.py+=(G.ty-G.py)*lerp;
  G.px=clamp(G.px,PR,W-PR);G.py=clamp(G.py,PR,H-PR);

  G.trailAcc+=dt;
  while(G.trailAcc>=16){G.trail.unshift({x:G.px,y:G.py});G.trailAcc-=16;}
  if(G.trail.length>TRAIL)G.trail.length=TRAIL;

  if(!G.novaReady){
    G.novaCharge=Math.min(1,G.novaCharge+dt/NOVA_MS);
    if(G.novaCharge>=1){G.novaReady=true;blastEl.classList.add('ready');sndNovaPing();}
  }

  // Nova burst — expanding shell kills what it sweeps over
  if(G.burst){
    const step=NOVA_SPD*f;
    G.burst.r+=step;
    for(let i=G.enemies.length-1;i>=0;i--){
      const e=G.enemies[i];
      if(e.ignoreBurst===G.burst.id) continue;
      const d=Math.hypot(e.x-G.burst.x,e.y-G.burst.y);
      if(d>=G.burst.r-30-step&&d<=G.burst.r+10){
        spk(e.x,e.y,e.col,9,3.5);
        if(e.type===3) splitEnemy(e,G.burst.id);
        G.enemies[i]=G.enemies[G.enemies.length-1];G.enemies.pop();
      }
    }
    if(G.burst.r>G.burst.maxR)G.burst=null;
  }

  const slow=now<G.slowUntil;
  if(now-G.lastSpawn>G.spawnMs*(slow?1.4:1)){spawnEnemy();G.lastSpawn=now;}

  if(now-G.lastLevel>LVL_INT){
    G.spawnMs=Math.max(520,G.spawnMs*0.9);
    G.eSpd=Math.min(MAX_ESPD,G.eSpd*1.14);
    G.lastLevel=now;G.level++;
    spk(G.px,G.py,'rgba(140,220,255,0.6)',8,2.5);
    addText(G.px,G.py,'LEVEL '+G.level,'#8df');
    sndLevelUp();
    if(music)music.speedUp(); // BPM increases with difficulty
  }

  // Pickups
  if(now>G.nextPickup&&G.pickups.length<2){
    spawnPickup(now);
    G.nextPickup=now+16000+Math.random()*10000;
  }
  for(let i=G.pickups.length-1;i>=0;i--){
    const p=G.pickups[i];
    p.x+=p.vx*f;p.y+=p.vy*f;p.ph+=0.05*f;
    if(p.x<40)p.vx=Math.abs(p.vx);else if(p.x>W-40)p.vx=-Math.abs(p.vx);
    if(p.y<80)p.vy=Math.abs(p.vy);else if(p.y>H-80)p.vy=-Math.abs(p.vy);
    p.x=clamp(p.x,20,W-20);p.y=clamp(p.y,20,H-20);     // window shrank or phone rotated
    let dead=now-p.born>9000;
    if(!dead&&Math.hypot(p.x-G.px,p.y-G.py)<PR+15){applyPickup(p,now);dead=true;}
    if(dead){G.pickups[i]=G.pickups[G.pickups.length-1];G.pickups.pop();}
  }

  // Enemies
  let inv=now<G.invUntil;
  const spdMul=(slow?SLOW_F:1)*f;
  for(let i=G.enemies.length-1;i>=0;i--){
    const e=G.enemies[i];
    const dx=G.px-e.x,dy=G.py-e.y,d=Math.hypot(dx,dy)||1;
    const mv=Math.min(e.spd*spdMul,d);                 // never overshoot the orb on slow frames
    e.x+=(dx/d)*mv;e.y+=(dy/d)*mv;
    if(e.wAmp){            // weavers oscillate perpendicular to their heading
      e.wPh+=0.07*f;
      const s=Math.sin(e.wPh)*e.wAmp*spdMul;
      e.x+=(-dy/d)*s;e.y+=(dx/d)*s;
    }
    e.ph+=0.04*f;
    if(!inv&&d<PR+e.r-5){
      inv=true;            // a cluster arriving together costs one life, not all of them
      G.lives--;G.shakeAmt=15;G.invUntil=now+INV_MS;G.flash=0.6;
      spk(G.px,G.py,'#ff4466',22,5.5);sndHit();buzz(45);
      if(G.lives<=0){endGame();return;}
      G.enemies[i]=G.enemies[G.enemies.length-1];G.enemies.pop();
      continue;
    }
    // Graze: skimming past enemies charges the nova twice as fast
    if(!inv&&!G.novaReady&&d<PR+e.r+GRAZE){
      G.novaCharge=Math.min(1,G.novaCharge+dt/NOVA_MS);
      if(Math.random()<0.06*f)spk(G.px,G.py,'#0cf',1,1.5);
    }
  }

  updateFx(f);
}

// Cosmetic effects: keep animating on the game-over screen too
function updateFx(f) {
  // Sparks
  const fric=Math.pow(0.93,f);
  for(let i=G.sparks.length-1;i>=0;i--){
    const p=G.sparks[i];
    p.x+=p.vx*f;p.y+=p.vy*f;p.vx*=fric;p.vy*=fric;p.a-=p.decay*f;
    if(p.a<=0){G.sparks[i]=G.sparks[G.sparks.length-1];G.sparks.pop();}
  }

  // Floating texts
  for(let i=G.texts.length-1;i>=0;i--){
    const t=G.texts[i];
    t.y-=0.5*f;t.a-=0.012*f;
    if(t.a<=0){G.texts[i]=G.texts[G.texts.length-1];G.texts.pop();}
  }

  if(G.flash>0)G.flash=Math.max(0,G.flash-0.035*f);
}

function drawScene(now) {
  const invBlink=(G.phase==='play')&&(now<G.invUntil)&&(Math.floor(now/80)%2===0);

  // Pickups
  for(let i=0;i<G.pickups.length;i++){
    const p=G.pickups[i];
    const age=now-p.born;
    let a=1;
    if(age>6500)a=Math.floor(now/130)%2===0?0.25:0.9;   // expiry blink
    const pulse=1+0.1*Math.sin(p.ph*2);
    const spr=pickupSprites[p.type],sz=spr.width*pulse;
    ctx.globalAlpha=a;
    ctx.drawImage(spr,p.x-sz/2,p.y-sz/2,sz,sz);
  }
  ctx.globalAlpha=1;

  // Enemies (pre-baked glow sprites)
  for(let i=0;i<G.enemies.length;i++){
    const e=G.enemies[i];
    const pulse=1+0.13*Math.sin(e.ph);
    const scale=(e.r*pulse)/E_BASE,sz=e.spr.width*scale;
    ctx.drawImage(e.spr,e.x-sz/2,e.y-sz/2,sz,sz);
  }

  // Trail
  for(let i=G.trail.length-1;i>=0;i--){
    const t=(TRAIL-i)/TRAIL;
    ctx.globalAlpha=t*t*0.52;ctx.fillStyle=`hsl(${196+t*22},100%,${52+t*16}%)`;
    ctx.beginPath();ctx.arc(G.trail[i].x,G.trail[i].y,PR*(0.18+t*0.78),0,PI2);ctx.fill();
  }
  ctx.globalAlpha=1;

  // Player (pre-baked sprite)
  if(!invBlink&&G.phase==='play'){
    const sz=playerSprite.width*0.5;
    ctx.drawImage(playerSprite,G.px-sz/2,G.py-sz/2,sz,sz);
    drawNovaRing(now);
  }

  // Nova burst ring
  if(G.burst){
    const p=Math.min(1,G.burst.r/G.burst.maxR);
    ctx.save();
    ctx.strokeStyle='#0df';
    const ring=(r,w,a)=>{ctx.globalAlpha=(1-p)*a;ctx.lineWidth=w;ctx.beginPath();ctx.arc(G.burst.x,G.burst.y,Math.max(0,r),0,PI2);ctx.stroke();};
    ring(G.burst.r,26,0.10);ring(G.burst.r,12,0.18);       // glow, without a full-screen shadowBlur
    ring(G.burst.r-14,Math.max(0.5,10*(1-p)),0.28);
    ring(G.burst.r,Math.max(0.5,3-p*3),0.9);
    ctx.restore();
  }

  // Sparks
  for(let i=0;i<G.sparks.length;i++){
    const p=G.sparks[i];
    ctx.globalAlpha=p.a;ctx.fillStyle=p.col;
    ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,PI2);ctx.fill();
  }
  ctx.globalAlpha=1;

  // Floating texts
  if(G.texts.length){
    ctx.save();ctx.textAlign='center';ctx.font='700 11px Orbitron,monospace';
    for(let i=0;i<G.texts.length;i++){
      const t=G.texts[i];
      ctx.globalAlpha=t.a;ctx.fillStyle=t.col;
      ctx.fillText(t.txt,t.x,t.y);
    }
    ctx.restore();ctx.globalAlpha=1;
  }

  // Time-warp tint
  if(G.phase==='play'&&now<G.slowUntil){
    ctx.fillStyle='rgba(140,90,255,0.06)';ctx.fillRect(0,0,W,H);
  }
  // Hit flash
  if(G.flash>0){
    ctx.fillStyle=`rgba(255,40,70,${G.flash*0.30})`;ctx.fillRect(0,0,W,H);
  }
}

function drawNovaRing(now) {
  if(!G.novaReady&&G.novaCharge<=0.05) return;
  const a0=-Math.PI/2,a1=a0+(G.novaReady?1:G.novaCharge)*PI2;
  const a=G.novaReady?0.65+0.35*Math.sin(now*0.008):0.65;
  ctx.save();ctx.strokeStyle='#0cf';ctx.lineCap='round';
  ctx.beginPath();ctx.arc(G.px,G.py,PR+9,a0,a1);
  ctx.globalAlpha=a*0.22;ctx.lineWidth=G.novaReady?9:6;ctx.stroke();
  ctx.globalAlpha=a;ctx.lineWidth=2.2;ctx.stroke();ctx.restore();
}

let hudTime='',hudLives=-1;
function updateHUD() {              // touch the DOM only when something changed
  const t=msToTime(G.t);
  if(t!==hudTime){hudTime=t;timeEl.textContent=t;}
  if(G.lives!==hudLives){hudLives=G.lives;livesEl.textContent='● '.repeat(Math.max(0,G.lives)).trim();}
}

function msToTime(ms) {
  const s=Math.floor(ms/1000);
  return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}

// ── Start screen ──────────────────────────────────────
function drawStart(now) {
  const short=H<560,top=short?62:H*0.28,by=short?120:H*0.38;
  const tapY=Math.max(H*0.63,by+157),bestY=tapY+Math.max(22,H*0.06);
  const vg=ctx.createRadialGradient(W/2,H/2,H*0.04,W/2,H/2,H*0.65);
  vg.addColorStop(0,'transparent');vg.addColorStop(1,'rgba(0,0,14,0.78)');
  ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';

  ctx.save();ctx.font='900 58px Orbitron,monospace';
  ctx.fillStyle='#fff';ctx.shadowColor='rgba(70,190,255,0.95)';ctx.shadowBlur=55;
  ctx.fillText('VOID',W/2,top);ctx.restore();

  ctx.save();ctx.font='12px Share Tech Mono,monospace';ctx.fillStyle='rgba(100,200,255,0.65)';
  ctx.fillText('drag to survive  ·  nova to destroy',W/2,top+36);ctx.restore();

  // Instructions box
  const bx=W/2-130,bw=260,bh=127;
  ctx.save();ctx.fillStyle='rgba(0,25,55,0.45)';ctx.strokeStyle='rgba(0,180,255,0.2)';ctx.lineWidth=1;
  rrect(bx,by,bw,bh,7);ctx.fill();ctx.stroke();ctx.restore();
  [{k:'DRAG',v:'move your orb'},{k:'NOVA',v:'blast all enemies'},{k:'ORBS',v:'grab for bonuses'},{k:'● ● ●',v:'3 lives to survive'}].forEach((r,i)=>{
    const ry=by+26+i*27;
    ctx.save();ctx.textAlign='right';ctx.font='10px Orbitron,monospace';ctx.fillStyle='rgba(0,210,255,0.78)';ctx.fillText(r.k,W/2-12,ry);ctx.restore();
    ctx.save();ctx.textAlign='left';ctx.font='10px Share Tech Mono,monospace';ctx.fillStyle='rgba(255,255,255,0.52)';ctx.fillText(r.v,W/2+12,ry);ctx.restore();
  });

  const pls=0.5+0.5*Math.sin(now*0.0025);
  ctx.save();ctx.font='12px Share Tech Mono,monospace';ctx.fillStyle=`rgba(255,255,255,${0.45+0.55*pls})`;
  ctx.fillText('TAP  /  CLICK  /  ENTER  TO BEGIN',W/2,tapY);ctx.restore();

  if(G.hi>0){
    ctx.save();ctx.font='11px Share Tech Mono,monospace';ctx.fillStyle='rgba(80,170,255,0.5)';
    ctx.fillText('BEST  '+msToTime(G.hi),W/2,bestY);ctx.restore();
  }
  if(TOUCH&&!short&&!navigator.standalone){
    ctx.save();ctx.font='10px Share Tech Mono,monospace';ctx.fillStyle='rgba(255,255,255,0.35)';
    ctx.fillText('SHARE → ADD TO HOME SCREEN',W/2,H*0.91);ctx.restore();
  }
}

// ── Game Over screen ──────────────────────────────────
function drawOver(now) {
  const short=H<560,y=short?[70,130,158,196]:[H*0.36,H*0.475,H*0.545,H*0.65];
  const ready=now-G.overAt>=OVER_LOCK_MS;
  if(ready&&shareEl.tabIndex<0){shareEl.classList.add('show');shareEl.tabIndex=0;kofiEl.classList.add('over');kofiEl.classList.remove('hidden');}
  ctx.fillStyle='rgba(0,0,14,0.82)';ctx.fillRect(0,0,W,H);
  ctx.textAlign='center';
  ctx.save();ctx.font='700 35px Orbitron,monospace';
  ctx.fillStyle='#ff6070';ctx.shadowColor='rgba(255,55,80,0.8)';ctx.shadowBlur=32;
  ctx.fillText('GAME OVER',W/2,y[0]);ctx.restore();
  ctx.save();ctx.font='54px Share Tech Mono,monospace';
  ctx.fillStyle='#fff';ctx.shadowColor='rgba(80,200,255,0.7)';ctx.shadowBlur=26;
  ctx.fillText(msToTime(G.elapsedMs),W/2,y[1]);ctx.restore();
  if(G.newBest){
    const hp=0.7+0.3*Math.sin(now*0.005);
    ctx.save();ctx.font='11px Share Tech Mono,monospace';ctx.fillStyle=`rgba(255,215,80,${hp})`;
    ctx.fillText('✶  NEW BEST  ✶',W/2,y[2]);ctx.restore();
  }else{
    ctx.save();ctx.font='11px Share Tech Mono,monospace';ctx.fillStyle='rgba(80,170,255,0.5)';
    ctx.fillText('BEST  '+msToTime(G.hi),W/2,y[2]);ctx.restore();
  }
  if(!ready) return;
  const p2=0.5+0.5*Math.sin(now*0.003);
  ctx.save();ctx.font='12px Share Tech Mono,monospace';ctx.fillStyle=`rgba(255,255,255,${0.4+0.6*p2})`;
  ctx.fillText('TAP  /  CLICK  /  ENTER  TO PLAY AGAIN',W/2,y[3]);ctx.restore();
}

function rrect(x,y,w,h,r){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.arcTo(x+w,y,x+w,y+r,r);
  ctx.lineTo(x+w,y+h-r);ctx.arcTo(x+w,y+h,x+w-r,y+h,r);
  ctx.lineTo(x+r,y+h);ctx.arcTo(x,y+h,x,y+h-r,r);
  ctx.lineTo(x,y+r);ctx.arcTo(x,y,x+r,y,r);ctx.closePath();
}

// ── Boot ──────────────────────────────────────────────
adoptBest();
resize();
window.addEventListener('resize', resize);
bakePlayer();
bakePickups();
initGame();
requestAnimationFrame(loop);

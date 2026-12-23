/* sounds.js — phonemes, sound-change laws, spelling systems.
   A word is an array of segments: { p: phoneme, l: long?, s: stress 0|1|2, m: which morpheme it came from }.
   Every law takes a word and returns a new word. The m tag rides along untouched, which is how
   the map can colour each surviving letter by the people who first said it. */
(function (G) {
'use strict';

/* ---------- random ---------- */
function hash(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; }
function rng(label) {
  let a = hash(String(label));
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.pick = a => a[Math.floor(f() * a.length)];
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.chance = p => f() < p;
  f.weighted = pairs => { let t = 0; for (const [, w] of pairs) t += w; let r = f() * t; for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; } return pairs[pairs.length - 1][0]; };
  f.shuffle = arr => { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return f;
}

/* ---------- phonemes ---------- */
// vowels: height 0-3, backness 0-1, rounding
const VOW = { i:[3,0,0], y:[3,0,1], u:[3,1,1], e:[2.2,0,0], 'ø':[2.2,0,1], o:[2.2,1,1], 'ə':[1.7,.5,0], 'ɛ':[1.4,0,0], 'ɔ':[1.2,1,1], 'æ':[.6,.2,0], a:[0,.5,0] };
// consonants: place 0 lips … 7 throat; manner; voiced
const CON = {
  p:[0,'stop',0], b:[0,'stop',1], t:[3,'stop',0], d:[3,'stop',1], k:[6,'stop',0], g:[6,'stop',1], 'kʷ':[6,'stop',0], 'gʷ':[6,'stop',1],
  ts:[3,'aff',0], 'tʃ':[4,'aff',0], 'dʒ':[4,'aff',1],
  f:[1,'fric',0], v:[1,'fric',1], 'θ':[2,'fric',0], 'ð':[2,'fric',1], s:[3,'fric',0], z:[3,'fric',1], 'ʃ':[4,'fric',0], 'ʒ':[4,'fric',1], x:[6,'fric',0], 'ɣ':[6,'fric',1], h:[7,'fric',0], 'ɬ':[3,'fric',0],
  m:[0,'nas',1], n:[3,'nas',1], 'ɲ':[5,'nas',1], 'ŋ':[6,'nas',1],
  l:[3,'lat',1], r:[3,'rho',1], j:[5,'gli',1], w:[0,'gli',1] };
const SON = { stop:0, aff:0.2, fric:1, nas:2, lat:3, rho:3.4, gli:4 };
const VOICE = { p:'b', t:'d', k:'g', f:'v', 'θ':'ð', s:'z', 'ʃ':'ʒ', x:'ɣ', 'tʃ':'dʒ', 'kʷ':'gʷ' };
const UNVOICE = Object.fromEntries(Object.entries(VOICE).map(([a, b]) => [b, a]));
const FRONT = new Set(['i', 'e', 'ɛ', 'y', 'ø', 'æ', 'j']);
const ROUND = new Set(['u', 'o', 'ɔ', 'w']);
const V = s => !!s && s.p in VOW;
const C = s => !!s && s.p in CON;
const son = s => !s ? -1 : V(s) ? 5 : SON[CON[s.p][1]];
const man = s => C(s) ? CON[s.p][1] : '';
const isStop = s => man(s) === 'stop';
const liquid = s => !!s && (s.p === 'l' || s.p === 'r');
const nasal = s => man(s) === 'nas';
const obst = s => C(s) && SON[CON[s.p][1]] <= 1;
const voiced = s => V(s) || CON[s.p][2] === 1;

const TOK = Object.keys(VOW).concat(Object.keys(CON)).sort((a, b) => b.length - a.length);
function parse(str, m = 0) {
  const out = []; let i = 0;
  while (i < str.length) {
    if (str[i] === 'ː') { out[out.length - 1].l = 1; i++; continue; }
    const t = TOK.find(t => str.startsWith(t, i)); if (!t) { i++; continue; }
    out.push({ p: t, l: 0, s: 0, m }); i += t.length;
  }
  return out;
}
const clone = w => w.map(s => ({ ...s }));
const same = (a, b) => a.length === b.length && a.every((s, i) => s.p === b[i].p && !!s.l === !!b[i].l);
const vowels = w => w.map((s, i) => V(s) ? i : -1).filter(i => i >= 0);
const syl = w => vowels(w).length;

function stress(w, mode) {
  const v = vowels(w); if (!v.length) return w;
  let k = 0;
  if (mode === 'pen') k = Math.max(0, v.length - 2);
  if (mode === 'fin') k = v.length - 1;
  w.forEach(s => s.s = 0); w[v[k]].s = 1; return w;
}
function ipa(w, marks = true) {
  const v = vowels(w); let out = '';
  // put the stress mark at the start of the stressed syllable
  let at = -1; const si = w.findIndex(s => s.s === 1);
  if (marks && si >= 0 && v.length > 1) { at = si; if (at > 0 && C(w[at - 1])) at--; while (at > 0 && C(w[at - 1]) && C(w[at]) && son(w[at - 1]) < son(w[at]) && at - 1 >= 0 && (at - 1 === 0 || C(w[at - 2]) || son(w[at - 1]) < 2)) { at--; } }
  w.forEach((s, i) => { if (i === at) out += 'ˈ'; out += s.p + (s.l ? 'ː' : ''); });
  return out;
}

/* ---------- keep words sayable ---------- */
const badOnset = new Set(['tl', 'dl', 'θl', 'ðl', 'nr', 'mr', 'ml', 'nl', 'sr', 'sθ', 'pw', 'bw', 'fw', 'mw', 'lj', 'rj', 'lw', 'rw', 'vw', 'zr', 'ðr', 'vn', 'zn', 'zm', 'hl', 'hr', 'hn', 'fn', 'fm', 'pm', 'tm', 'tn', 'dn', 'dm', 'bn', 'pn', 'xn', 'xm', 'xr', 'xl', 'ʃʃ', 'ts r', 'tsl', 'ŋl', 'ŋr', 'nj', 'vz', 'θn', 'θm', 'ðn', 'ðm', 'zl', 'ɣl', 'ɣr', 'ɣn', 'ʒl', 'ʒr', 'ʒn', 'tʃl', 'tʃr', 'dʒl', 'dʒr', 'tʃn', 'dʒn', 'ɬr', 'ɬn', 'gʷl', 'gʷr', 'kʷl', 'kʷr']);
function onsetOK(cs) {
  if (cs.length <= 1) return true;
  const k = cs.map(s => s.p).join('');
  if (badOnset.has(k)) return false;
  if (cs[0].p === 's' && ['p', 't', 'k', 'l', 'n', 'm', 'w'].includes(cs[1].p)) return cs.length === 2 || (cs.length === 3 && isStop(cs[1]) && son(cs[2]) >= 3 && !badOnset.has(cs[1].p + cs[2].p));
  if (cs.length === 2) return son(cs[1]) - son(cs[0]) >= 1.6 && !(son(cs[1]) === 2 && !(cs[0].p === 'k' || cs[0].p === 'g'));
  return false;
}
function codaOK(cs) {
  if (cs.length <= 1) return true;
  if (cs.length > 2) return false;
  const [a, b] = cs;
  if (b.p === 'j' || b.p === 'w' || b.p === 'h') return false;
  if (b.p === 's' && a.p !== 's' && a.p !== 'z' && a.p !== 'ʃ' && man(a) !== 'aff') return true;
  if (isStop(a) && isStop(b)) return b.p === 't' && !voiced(a) && a.p !== 't';
  if (man(a) === 'fric' && man(b) === 'fric') return false;
  return son(a) > son(b) + .1;
}
function fix(w0, mode) {
  let w = clone(w0);
  for (let pass = 0; pass < 6; pass++) {
    const before = w.map(s => s.p + s.l).join('.');
    // vowels meeting vowels
    for (let i = 0; i < w.length - 1; i++) {
      const a = w[i], b = w[i + 1];
      if (V(a) && V(b)) {
        const st = Math.max(a.s === 1 ? 3 : a.s, b.s === 1 ? 3 : b.s), S = st === 3 ? 1 : st;
        if (a.p === b.p) { w.splice(i, 2, { ...a, l: 1, s: S }); i--; }
        else if (a.p === 'ə') { b.s = S; w.splice(i, 1); i--; }
        else if (b.p === 'ə') { a.s = S; w.splice(i + 1, 1); i--; }
        else if ((b.p === 'i' || b.p === 'u' || b.p === 'y') && !(a.p === 'i' || a.p === 'u')) { a.s = S; a.l = 0; w[i + 1] = { p: b.p === 'u' ? 'w' : 'j', l: 0, s: 0, m: b.m }; }
        else if ((a.p === 'i' || a.p === 'u') ) { b.s = S; w[i] = { p: a.p === 'u' ? 'w' : 'j', l: 0, s: 0, m: a.m }; }
        else { const keep = a.s >= b.s ? a : b; w.splice(i, 2, { ...keep, l: 1, s: S }); i--; }
      }
    }
    for (let i = 0; i < w.length; i++) {
      const s = w[i], p = w[i - 1], n = w[i + 1];
      // glides next to their own vowel
      if (s.p === 'j' && p && p.p === 'i' && !V(n)) { p.l = 1; w.splice(i, 1); i--; continue; }
      if (s.p === 'w' && p && p.p === 'u' && !V(n)) { p.l = 1; w.splice(i, 1); i--; continue; }
      if (s.p === 'j' && n && n.p === 'i' ) { w.splice(i, 1); i--; continue; }
      if (s.p === 'w' && n && n.p === 'u') { w.splice(i, 1); i--; continue; }
      if (s.p === 'ə' && s.l) s.l = 0;
      if (V(s) && s.l && n && (n.p === 'j' || n.p === 'w') && !V(w[i + 2])) s.l = 0;
      // glide stranded between consonants becomes a vowel
      if ((s.p === 'j' || s.p === 'w') && !V(n) && !V(p)) { w[i] = { ...s, p: s.p === 'j' ? 'i' : 'u' }; continue; }
      if ((s.p === 'j' && p && p.p === 'w') || (s.p === 'w' && p && p.p === 'j')) { w.splice(i, 1); i--; continue; }
      if (C(s) && n && s.p === n.p) { w.splice(i, 1); i--; continue; }
      if ((s.p === 'kʷ' || s.p === 'gʷ') && n && (n.p === 'u' || C(n))) { s.p = s.p === 'kʷ' ? 'k' : 'g'; }
      if (s.p === 'h' && !V(n)) { w.splice(i, 1); i--; continue; }
      if (s.p === 'ŋ' && !p) { s.p = 'n'; }
      if (s.p === 'ŋ' && V(n)) { w.splice(i + 1, 0, { ...s, p: 'g' }); continue; }
      if (nasal(s) && n && C(n) && (isStop(n) || man(n) === 'aff')) { const pl = CON[n.p][0]; s.p = pl === 0 ? 'm' : pl === 6 ? 'ŋ' : 'n'; }
      if (nasal(s) && nasal(n)) { w.splice(i, 1); i--; continue; }
      if (obst(s) && n && obst(n) && s.p !== 'h' && n.p !== 'h') {
        if (voiced(n) && VOICE[s.p]) s.p = VOICE[s.p]; else if (!voiced(n) && UNVOICE[s.p]) s.p = UNVOICE[s.p];
        if (isStop(s) && isStop(n) && CON[s.p][0] === CON[n.p][0]) { w.splice(i, 1); i--; continue; }
        if (man(s) === 'fric' && man(n) === 'fric') { w.splice(s.p === 's' ? i + 1 : i, 1); i--; continue; }
        if (man(n) === 'aff' && obst(s)) { w.splice(i, 1); i--; continue; }
      }
    }
    // consonant runs
    const v = vowels(w);
    if (v.length) {
      let head = w.slice(0, v[0]);
      if (!onsetOK(head)) { w.splice(head.length > 2 ? 1 : (son(head[0]) <= son(head[1]) && obst(head[0]) && son(head[1]) < 4 ? 1 : 0), 1); continue; }
      const last = v[v.length - 1]; let tail = w.slice(last + 1);
      const glide = tail[0] && (tail[0].p === 'j' || tail[0].p === 'w'); if (glide) tail = tail.slice(1);
      if (!codaOK(tail)) {
        if (tail.length > 2) w.splice(w.length - 2, 1);
        else if (son(tail[1]) >= 2 && son(tail[1]) < 4) w.splice(w.length - 1, 0, { p: 'ə', l: 0, s: 0, m: tail[1].m });
        else w.splice(w.length - 1, 1);
        continue;
      }
      for (let k = 0; k < v.length - 1; k++) {
        let a = v[k] + 1, b = v[k + 1]; if (w[a] && (w[a].p === 'j' || w[a].p === 'w') && b - a > 1) a++;
        const run = w.slice(a, b);
        if (run.length >= 3) {
          // three in a row is only comfortable as n/l/r/s + a clean pair (as in "hundred"); otherwise the middle one gives way
          const easy = run.length === 3 && (son(run[0]) >= 2 || run[0].p === 's') && onsetOK(run.slice(1)) && (son(run[2]) >= 3) && obst(run[1]);
          if (!easy) { const kh = run.findIndex(q => q.p === 'x' || q.p === 'ɣ' || q.p === 'h'); w.splice(kh >= 0 ? a + kh : a + 1, 1); break; }
        }
      }
    }
    if (w.map(s => s.p + s.l).join('.') === before) break;
  }
  if (!w.some(s => s.s === 1)) { const v = vowels(w); if (v.length) { const two = w.findIndex(s => s.s === 2); if (two >= 0) w[two].s = 1; else w[v[mode === 'fin' ? v.length - 1 : 0]].s = 1; } }
  return w;
}

/* ---------- the laws ---------- */
function sub(w, f) {
  const out = [];
  w.forEach((s, i) => {
    const r = f(s, i, w[i - 1], w[i + 1], w);
    if (r === undefined) out.push({ ...s });
    else if (r === null) return;
    else if (typeof r === 'string') out.push({ ...s, p: r });
    else if (Array.isArray(r)) r.forEach(x => out.push(typeof x === 'string' ? { ...s, p: x, l: 0, s: x in VOW ? s.s : 0 } : { ...s, ...x }));
    else out.push({ ...s, ...r });
  });
  return out;
}
const between = (p, n, w, i) => V(p) && (V(n) || (liquid(n) && V(w[i + 2])));
const lastV = (w, i) => !w.slice(i + 1).some(V);
const firstV = (w, i) => !w.slice(0, i).some(V);
const nextV = (w, i) => { for (let k = i + 1; k < w.length; k++) if (V(w[k])) return k; return -1; };

const LAWS = {
  softening: { t: 'Softening', law: 'p, t, k between vowels became b, d, g', f: w => sub(w, (s, i, p, n) => 'ptk'.includes(s.p) && between(p, n, w, i) ? VOICE[s.p] : undefined) },
  loosening: { t: 'Loosening', law: 'b, d, g between vowels stopped closing fully: v, th, gh', f: w => sub(w, (s, i, p, n) => between(p, n, w, i) ? { b: 'v', d: 'ð', g: 'ɣ' }[s.p] : undefined) },
  ghloss: { t: 'Gh lost', law: 'the throaty gh dissolved into its neighbours', f: w => sub(w, (s, i, p, n) => s.p !== 'ɣ' ? undefined : (n && FRONT.has(n.p)) || (p && FRONT.has(p.p)) ? 'j' : (p && ROUND.has(p.p)) || (n && ROUND.has(n.p)) ? 'w' : null) },
  dhloss: { t: 'Soft th lost', law: 'soft th between vowels vanished', f: w => sub(w, (s, i, p, n) => s.p === 'ð' && V(p) && (V(n) || !n) ? null : undefined) },
  vloss: { t: 'V melted', law: 'v between vowels melted to w', f: w => sub(w, (s, i, p, n) => s.p === 'v' && V(p) && (V(n) || !n) ? 'w' : undefined) },
  shift1: { t: 'The great shift', law: 'p, t, k turned breathy: f, th, kh', f: w => sub(w, (s, i, p) => p && obst(p) ? undefined : s.p === 'kʷ' ? ['x', 'w'] : { p: 'f', t: 'θ', k: 'x' }[s.p]) },
  shift2: { t: 'The shift follows on', law: 'b, d, g hardened to p, t, k', f: w => sub(w, (s, i, p) => nasal(p) ? undefined : s.p === 'gʷ' ? ['k', 'w'] : { b: 'p', d: 't', g: 'k' }[s.p]) },
  hshift: { t: 'Second shift', law: 'after vowels p, t, k hissed out as f, s, kh; t- at the start became ts', f: w => sub(w, (s, i, p, n) => V(p) && !(n && obst(n)) ? { p: 'f', t: 's', k: 'x' }[s.p] : (!p && s.p === 't' && !(n && n.p === 'r')) ? 'ts' : undefined) },
  khh: { t: 'Kh to h', law: 'kh at the start of a word, or between vowels, faded to h', f: w => sub(w, (s, i, p, n) => s.p === 'x' && V(n) && (!p || V(p)) ? 'h' : undefined) },
  hdrop: { t: 'H dropped', law: 'nobody bothered with h any more', f: w => sub(w, s => s.p === 'h' ? null : undefined) },
  khloss: { t: 'Kh silenced', law: 'kh after a vowel went quiet and the vowel stretched to cover it', f: w => { const o = []; w.forEach((s, i) => { if (s.p === 'x' && o.length && V(o[o.length - 1]) && !V(w[i + 1])) { o[o.length - 1].l = 1; } else o.push({ ...s }); }); return o; } },
  endloss: { t: 'Endings fell off', law: 'short vowels at the end of a word were swallowed', min: 2, f: w => syl(w) < 2 ? w : sub(w, (s, i, p, n) => V(s) && !n && s.s !== 1 && !s.l ? null : undefined) },
  endshort: { t: 'Endings shortened', law: 'long vowels at the end of a word went short', f: w => sub(w, (s, i, p, n) => V(s) && !n && s.s !== 1 && s.l ? { l: 0 } : undefined) },
  squeeze: { t: 'The squeeze', law: 'weak vowels in the middle of a word were skipped', f: w => { if (syl(w) < 3) return w; let done = false; return sub(w, (s, i, p, n) => { if (done || !V(s) || s.s || s.l || firstV(w, i) || lastV(w, i) || !C(p) || !C(n) || !V(w[i + 2]) || !V(w[i - 2])) return; done = true; return null; }); } },
  mumble: { t: 'The mumble', law: 'short vowels without stress blurred to uh', f: w => sub(w, s => V(s) && !s.s && !s.l && s.p !== 'ə' ? 'ə' : undefined) },
  uhloss: { t: 'Uh dropped', law: 'a final uh was no longer worth saying', f: w => syl(w) < 2 ? w : sub(w, (s, i, p, n) => s.p === 'ə' && !n && !s.s ? null : undefined) },
  enloss: { t: 'Final n lost', law: 'n after a weak final vowel dropped away', f: w => syl(w) < 2 ? w : sub(w, (s, i, p, n) => s.p === 'n' && !n && V(p) && !p.s ? null : undefined) },
  umlaut: { t: 'Vowels leaned forward', law: 'a, o, u moved toward an i in the next syllable: e, ö, ü', f: w => sub(w, (s, i) => { if (!V(s)) return; const k = nextV(w, i), j = w.slice(i + 1).findIndex(x => x.p === 'j'); const trig = (k > 0 && (w[k].p === 'i' )) || (j >= 0 && (k < 0 || i + 1 + j < k) && j > 0); return trig ? { a: 'e', o: 'ø', u: 'y', 'ɔ': 'ø' }[s.p] : undefined; }) },
  unround: { t: 'Lips relaxed', law: 'ü and ö lost their rounding: i, e', f: w => sub(w, s => ({ y: 'i', 'ø': 'e' })[s.p]) },
  kchurch: { t: 'K to ch', law: 'k before e or i slid forward to ch, and g to y or j', f: w => sub(w, (s, i, p, n) => n && FRONT.has(n.p) && !(p && p.p === 's') ? { k: 'tʃ', g: V(p) ? 'j' : 'dʒ' }[s.p] : undefined) },
  kts: { t: 'K to ts', law: 'k before e or i slid forward to ts, and g to z', f: w => sub(w, (s, i, p, n) => n && FRONT.has(n.p) && !(p && p.p === 's') ? { k: 'ts', g: 'z', x: 's' }[s.p] : undefined) },
  kzh: { t: 'K to ch, g to zh', law: 'before e or i, k became ch, g became zh, kh became sh', f: w => sub(w, (s, i, p, n) => n && FRONT.has(n.p) ? { k: 'tʃ', g: 'ʒ', x: 'ʃ' }[s.p] : undefined) },
  tss: { t: 'Ts to s', law: 'ts wore down to plain s', f: w => sub(w, s => s.p === 'ts' ? 's' : undefined) },
  chsh: { t: 'Ch to sh', law: 'ch wore down to sh, and j to zh', f: w => sub(w, s => ({ 'tʃ': 'ʃ', 'dʒ': 'ʒ' })[s.p]) },
  kash: { t: 'Ka to sha', law: 'k before a slid all the way to sh', f: w => sub(w, (s, i, p, n) => s.p === 'k' && n && (n.p === 'a' || n.p === 'æ') && !(p && p.p === 's') ? 'ʃ' : undefined) },
  sksh: { t: 'Sk to sh', law: 'sk merged into sh', f: w => sub(w, (s, i, p, n) => s.p === 's' && n && n.p === 'k' ? 'ʃ' : s.p === 'k' && p && p.p === 's' ? null : undefined) },
  yfuse: { t: 'Y fused', law: 'ty, dy, sy fused into ch, j, sh', f: w => sub(w, (s, i, p, n) => n && n.p === 'j' ? { t: 'tʃ', d: 'dʒ', s: 'ʃ', z: 'ʒ' }[s.p] : s.p === 'j' && p && 'tdsz'.includes(p.p) ? null : undefined) },
  zr: { t: 'S to r', law: 's between vowels buzzed to z, then rolled into r', f: w => sub(w, (s, i, p, n) => (s.p === 's' || s.p === 'z') && V(p) && V(n) ? 'r' : undefined) },
  sbuzz: { t: 'S buzzed', law: 's between vowels became z', f: w => sub(w, (s, i, p, n) => s.p === 's' && V(p) && V(n) ? 'z' : undefined) },
  mbm: { t: 'Ends trimmed', law: 'final mb, nd, ng lost their last sound', f: w => sub(w, (s, i, p, n) => !n && 'bdg'.includes(s.p) && nasal(p) ? null : undefined) },
  nstretch: { t: 'N swallowed', law: 'n before s, f, th disappeared and the vowel stretched', f: w => { const o = []; w.forEach((s, i) => { const n = w[i + 1]; if (nasal(s) && n && man(n) === 'fric' && o.length && V(o[o.length - 1])) o[o.length - 1].l = 1; else o.push({ ...s }); }); return o; } },
  ldark: { t: 'L to w', law: 'l before a consonant thickened into w', f: w => sub(w, (s, i, p, n) => s.p === 'l' && V(p) && C(n) && n.p !== 'j' && n.p !== 'l' ? 'w' : undefined) },
  vshift: { t: 'The vowels rotated', law: 'long vowels climbed: ah to eh, eh to ee, ee to eye; oh to oo, oo to ow', f: w => sub(w, s => { if (!V(s) || !s.l) return; const m = { i: ['a', 'j'], u: ['a', 'w'], e: { p: 'i' }, 'ø': { p: 'i' }, o: { p: 'u' }, a: { p: 'e' }, 'æ': { p: 'e' }, 'ɛ': { p: 'e' }, 'ɔ': { p: 'o' }, y: ['a', 'j'] }[s.p]; return m; }) },
  openlong: { t: 'Open vowels stretched', law: 'a stressed vowel before a single consonant and vowel went long', f: w => sub(w, (s, i, p, n) => V(s) && s.s === 1 && !s.l && s.p !== 'ə' && C(n) && V(w[i + 2]) ? { l: 1 } : undefined) },
  shortcl: { t: 'Clipped', law: 'long vowels before two consonants went short', f: w => sub(w, (s, i, p, n) => V(s) && s.l && C(n) && C(w[i + 2]) ? { l: 0 } : undefined) },
  hardend: { t: 'Hard endings', law: 'b, d, g, v, z at the end of a word hardened to p, t, k, f, s', f: w => sub(w, (s, i, p, n) => !n && UNVOICE[s.p] ? UNVOICE[s.p] : undefined) },
  knight: { t: 'First sounds lost', law: 'kn-, gn-, wr- lost their first sound', f: w => sub(w, (s, i, p, n) => !p && n && (((s.p === 'k' || s.p === 'g') && n.p === 'n') || (s.p === 'w' && n.p === 'r')) ? null : undefined) },
  swapr: { t: 'R jumped', law: 'r and its vowel traded places (as bird was once brid)', f: w => { const o = clone(w); for (let i = 1; i < o.length - 2; i++) if (o[i].p === 'r' && C(o[i - 1]) && V(o[i + 1]) && !o[i + 1].l && C(o[i + 2]) && o[i + 2].p !== 'r' && !'jw'.includes(o[i + 2].p)) { [o[i], o[i + 1]] = [o[i + 1], o[i]]; break; } return o; } },
  swapl: { t: 'R and l jumped', law: 'ar and al before a consonant flipped to ra and la', f: w => { const o = clone(w); for (let i = 0; i < o.length - 2; i++) if (V(o[i]) && liquid(o[i + 1]) && C(o[i + 2]) && !'jw'.includes(o[i + 2].p) && (i === 0 || (C(o[i - 1]) && !liquid(o[i - 1]) && (i < 2 || V(o[i - 2])) && !nasal(o[i - 1]) && !'jw'.includes(o[i - 1].p)))) { [o[i], o[i + 1]] = [o[i + 1], o[i]]; break; } return o; } },
  kwp: { t: 'Kw to p', law: 'kw closed at the lips and became p', f: w => sub(w, s => ({ 'kʷ': 'p', 'gʷ': 'b' })[s.p]) },
  kwk: { t: 'Kw to k', law: 'kw lost its rounding and became k', f: w => sub(w, s => ({ 'kʷ': 'k', 'gʷ': 'g' })[s.p]) },
  wgw: { t: 'W to gw', law: 'w at the start of a word picked up a g', f: w => sub(w, (s, i, p, n) => s.p === 'w' && !p && V(n) ? [{ p: 'g' }, { p: 'w' }] : undefined) },
  sh: { t: 'S to h', law: 's at the start of a word breathed out into h', f: w => sub(w, (s, i, p, n) => s.p === 's' && !p && V(n) ? 'h' : undefined) },
  thf: { t: 'Th to f', law: 'th became f, and soft th became v', f: w => sub(w, s => ({ 'θ': 'f', 'ð': 'v' })[s.p]) },
  tht: { t: 'Th to t', law: 'th hardened to t, and soft th to d', f: w => sub(w, s => ({ 'θ': 't', 'ð': 'd' })[s.p]) },
  ths: { t: 'Th to s', law: 'th became s, and soft th became z', f: w => sub(w, s => ({ 'θ': 's', 'ð': 'z' })[s.p]) },
  eprop: { t: 'A propping e', law: 'words starting s+consonant grew an e in front', f: w => w[0].p === 's' && C(w[1]) ? [{ p: 'e', l: 0, s: 0, m: w[0].m }, ...clone(w)] : clone(w) },
  sdrop: { t: 'S before a consonant lost', law: 's before a consonant fell silent and the vowel stretched', f: w => { const o = []; w.forEach((s, i) => { const n = w[i + 1]; if (s.p === 's' && n && C(n) && o.length && V(o[o.length - 1])) o[o.length - 1].l = 1; else o.push({ ...s }); }); return o; } },
  smooth: { t: 'Glides smoothed', law: 'ay became a long e, and aw a long o', f: w => { const o = []; w.forEach((s, i) => { const q = o[o.length - 1], n = w[i + 1]; if (q && V(q) && !V(n) && (s.p === 'j' || s.p === 'w') && ['a', 'æ', 'ə', 'ɔ', 'ɛ'].includes(q.p)) { q.p = s.p === 'j' ? 'e' : 'o'; q.l = 1; } else o.push({ ...s }); }); return o; } },
  crack: { t: 'Vowels cracked', law: 'stressed e and o split in two: ye, wo', f: w => sub(w, (s, i, p) => s.s === 1 && !(p && (p.p === 'j' || p.p === 'w' || (C(p) && w[i - 2] && C(w[i - 2])) || p.p === 'r')) ? { e: [{ p: 'j', s: 0, l: 0 }, { p: 'ɛ', l: 0 }], 'ɛ': [{ p: 'j', s: 0, l: 0 }, { p: 'ɛ', l: 0 }], o: [{ p: 'w', s: 0, l: 0 }, { p: 'ɔ', l: 0 }], 'ɔ': [{ p: 'w', s: 0, l: 0 }, { p: 'ɔ', l: 0 }] }[s.p] : undefined) },
  rloss: { t: 'R went quiet', law: 'r after a vowel went silent and the vowel stretched', f: w => { const o = []; w.forEach((s, i) => { const n = w[i + 1], q = o[o.length - 1]; if (s.p === 'r' && !V(n) && q && V(q)) { if (q.s) q.l = 1; else q.p = 'ə'; } else if (s.p === 'r' && !V(n) && q && (q.p === 'j' || q.p === 'w')) o.push({ ...s, p: 'ə' }); else o.push({ ...s }); }); return o; } },
  helper: { t: 'A helper sound grew', law: 'm-l, m-r, n-r grew a b or d to get across (as thunder did)', f: w => sub(w, (s, i, p, n) => V(p) && s.p === 'm' && liquid(n) ? [{ p: 'm' }, { p: 'b' }] : V(p) && s.p === 'n' && n && n.p === 'r' ? [{ p: 'n' }, { p: 'd' }] : undefined) },
  yj: { t: 'Y to j', law: 'y at the start of a word hardened to j', f: w => sub(w, (s, i, p, n) => s.p === 'j' && !p && V(n) ? 'dʒ' : undefined) },
  wv: { t: 'W to v', law: 'w before a vowel tightened to v', f: w => sub(w, (s, i, p, n) => s.p === 'w' && V(n) && !(p && obst(p)) ? 'v' : undefined) },
  wdrop: { t: 'W and y dropped', law: 'w before a round vowel, and y at the start, were lost', f: w => sub(w, (s, i, p, n) => (s.p === 'w' && n && ['u', 'o', 'ɔ', 'y', 'ø'].includes(n.p)) || (s.p === 'j' && !p && V(n)) ? null : undefined) },
  raise: { t: 'Vowels rose before n', law: 'e and o before n or m plus a consonant rose to i and u', f: w => sub(w, (s, i, p, n) => nasal(n) && C(w[i + 2]) ? { e: 'i', 'ɛ': 'i', o: 'u', 'ɔ': 'u' }[s.p] : undefined) },
  afront: { t: 'A moved forward', law: 'plain a moved forward to the a of cat', f: w => sub(w, s => s.p === 'a' && !s.l ? 'æ' : undefined) },
  around: { t: 'Long a rounded', law: 'long ah rounded to long aw', f: w => sub(w, s => s.p === 'a' && s.l ? 'ɔ' : undefined) },
  ufront: { t: 'U moved forward', law: 'u moved forward to ü', f: w => sub(w, s => s.p === 'u' && s.s ? 'y' : undefined) },
  finalraise: { t: 'Final vowels rose', law: 'weak final e and o rose to i and u', f: w => sub(w, (s, i, p, n) => V(s) && !n && !s.s ? { e: 'i', o: 'u' }[s.p] : undefined) },
  buzzstart: { t: 'Starts buzzed', law: 'f and s at the start of a word became v and z', f: w => sub(w, (s, i, p, n) => !p && V(n) ? { f: 'v', s: 'z' }[s.p] : undefined) },
  dissim: { t: 'Twins avoided', law: 'two r’s or two l’s in one word was one too many, so one changed', f: w => { const o = clone(w); for (const [x, y] of [['r', 'l'], ['l', 'r'], ['n', 'l']]) { const k = o.map((s, i) => s.p === x ? i : -1).filter(i => i >= 0); if (k.length >= 2 && !C(o[k[0] + 1])) { o[k[0]].p = y; break; } } return o; } },
  tgone: { t: 'Final stops lost', law: 'p, t, k at the end of a word fell silent', f: w => w.length < 4 ? w : sub(w, (s, i, p, n) => !n && 'ptk'.includes(s.p) && V(p) ? null : undefined) },
  sgone: { t: 'Final s lost', law: 's at the end of a word fell silent', f: w => w.length < 4 ? w : sub(w, (s, i, p, n) => !n && s.p === 's' ? null : undefined) },
  lsoft: { t: 'Hissing l', law: 'l at the start of a word turned into a hiss', f: w => sub(w, (s, i, p, n) => s.p === 'l' && !p && V(n) ? 'ɬ' : undefined) },
  ellsoft: { t: 'Hissing l relaxed', law: 'the hissed l relaxed back to a plain one', f: w => sub(w, s => s.p === 'ɬ' ? 'l' : undefined) },
  stopgrade: { t: 'Stops graded', law: 'p, t, k opening a closed syllable weakened to v, d, nothing', f: w => sub(w, (s, i, p, n) => 'ptk'.includes(s.p) && V(p) && V(n) && C(w[i + 2]) && !V(w[i + 3]) ? { p: 'v', t: 'd', k: 'ɣ' }[s.p] : undefined) },
};
for (const k in LAWS) LAWS[k].id = k;

function applyLaw(id, w, mode) {
  const r = LAWS[id].f(w);
  if (!r || same(r, w)) return w;
  const x = fix(r, mode);
  if (!vowels(x).length || x.length < 2) return w;
  return same(x, w) ? w : x;
}

/* ---------- distance, borrowing ---------- */
function dist(a, b) {
  const A = a.p, B = b.p; if (A === B) return (!!a.l !== !!b.l) ? .12 : 0;
  if (A in VOW && B in VOW) { const x = VOW[A], y = VOW[B]; return Math.min(.8, Math.abs(x[0] - y[0]) * .16 + Math.abs(x[1] - y[1]) * .28 + Math.abs(x[2] - y[2]) * .14 + .06); }
  if (A in CON && B in CON) {
    const x = CON[A], y = CON[B]; let d = Math.min(3, Math.abs(x[0] - y[0])) * .13 + (x[2] !== y[2] ? .16 : 0);
    if (x[1] !== y[1]) { const k = x[1] + y[1]; d += /stopaff|affstop|afffric|fricaff/.test(k) ? .16 : /latrho|rholat/.test(k) ? .22 : /stopfric|fricstop/.test(k) ? .26 : .5; }
    return Math.min(1, d + .05);
  }
  return 1.1;
}
function wordDist(a, b) {
  if (Math.abs(a.length - b.length) >= 3) return 1.65;
  const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, (_, i) => i * .55);
  for (let j = 1; j <= m; j++) { let prev = D[0]; D[0] = j * .55; for (let i = 1; i <= n; i++) { const t = D[i]; D[i] = Math.min(D[i] + .55, D[i - 1] + .55, prev + dist(a[i - 1], b[j - 1])); prev = t; } }
  return D[n];
}
function adapt(w, inv, mode) {
  const swaps = new Map();
  const out = [];
  w.forEach(s => {
    if (inv.has(s.p)) { out.push({ ...s, l: V(s) && s.l && !inv.long ? 0 : s.l }); return; }
    let best = null, bd = 9; for (const q of inv) { const d = dist({ p: s.p }, { p: q }); if (d < bd) { bd = d; best = q; } }
    if (bd > .62 || (s.p === 'h')) { swaps.set(s.p, ''); return; }
    if (s.p === 'kʷ' && inv.has('k')) { out.push({ ...s, p: 'k' }); if (inv.has('w')) out.push({ ...s, p: 'w' }); return; }
    swaps.set(s.p, best); out.push({ ...s, p: best, l: V(s) && s.l && !inv.long ? 0 : s.l });
  });
  const st = stress(out, mode);
  return { w: fix(st, mode), swaps };
}

/* ---------- spelling ---------- */
// each returns a string for segment i in word w
const isFront = s => !!s && ['i', 'e', 'ɛ', 'y', 'ø', 'æ'].includes(s.p);
const ORTH = {
  // scholar's transcription: used for peoples who never wrote, always starred
  scholar(s, i, w) { const m = { 'ə': 'e', 'ɛ': 'e', 'ɔ': 'o', 'æ': 'a', y: 'ü', 'ø': 'ö', 'kʷ': 'kw', 'gʷ': 'gw', 'tʃ': 'č', 'dʒ': 'ǧ', 'θ': 'th', 'ð': 'dh', 'ʃ': 'š', 'ʒ': 'ž', x: 'kh', 'ɣ': 'gh', 'ɬ': 'lh', 'ɲ': 'ny', 'ŋ': w[i + 1] && 'kg'.includes(w[i + 1].p) ? 'n' : 'ng', j: 'y' }; const c = m[s.p] || s.p; return s.l ? { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū', 'ü': 'ǖ', 'ö': 'ȫ' }[c] || c : c; },
  west(s, i, w) {
    const n = w[i + 1], p = w[i - 1];
    const m = { k: 'c', 'kʷ': 'cw', 'gʷ': 'gw', x: 'ch', v: 'f', f: 'ff', 'ð': 'dd', 'θ': 'th', 'ɬ': 'll', 'ʃ': 'si', 'tʃ': 'ts', 'dʒ': 'j', 'ɣ': 'gh', ts: 'ts', z: 's', 'ʒ': 'si', 'ɲ': 'ni', 'ŋ': n && 'kg'.includes(n.p) ? 'n' : 'ng', 'ɛ': 'e', 'ɔ': 'o', 'æ': 'a', 'ə': !n ? 'a' : 'y', u: 'w', y: 'u', 'ø': 'eu', j: V(p) && !V(n) ? 'i' : 'i', w: 'w' };
    if (s.p === 'u' && ((!s.s && n && p) || (n && n.p === 'w') || (p && p.p === 'w'))) return 'u';
    if (s.p === 'y') return 'u';
    let c = m[s.p] || s.p;
    if (s.l && syl(w) === 1) c = { a: 'â', e: 'ê', i: 'î', o: 'ô', w: 'ŵ', u: 'û' }[c] || c;
    return c;
  },
  east(s, i, w) {
    const n = w[i + 1], p = w[i - 1], nn = w[i + 2], end = !n;
    const magic = V(s) && s.l && C(n) && !nn && !'jw'.includes(n.p) && man(n) !== 'aff' && !['ʃ', 'θ', 'x', 'ð', 'ŋ'].includes(n.p); // vowel + single final consonant → silent e
    if (V(s) && s.l) {
      if (magic && s.s === 1) return { a: 'a', e: 'ea', i: 'ee', o: 'o', u: 'oo', 'ɛ': 'ea', 'ɔ': 'oa', 'æ': 'a', y: 'u', 'ø': 'eu' }[s.p];
      return { a: 'a', e: end ? 'ay' : 'ai', i: end ? 'ey' : 'ee', o: end ? 'ow' : 'o', u: 'oo', 'ɛ': 'ea', 'ɔ': end ? 'aw' : 'au', 'æ': 'a', y: 'ew', 'ø': 'eu' }[s.p];
    }
    // the vowel of "night": igh at the end or before t, i with a silent e (wine), otherwise y (Rydal)
    const eye = v => !V(v) || v.l || !'aæ'.includes(v.p) ? '' : !nx(v, 2) || nx(v, 2).p === 't' ? 'igh' : !nx(v, 3) && 'bdfgklmnprsvz'.includes(nx(v, 2).p) ? 'i-e' : 'y', nx = (v, k) => w[w.indexOf(v) + k];
    if (V(s)) {
      if (n && n.p === 'j' && !V(nn)) return { a: eye(s) === 'y' && p ? 'y' : 'i', 'æ': eye(s) === 'y' && p ? 'y' : 'i', e: 'e', 'ɛ': 'e', o: 'o', 'ɔ': 'o', u: 'u', 'ə': 'e' }[s.p] || s.p;
      if (s.p === 'ə') return end ? 'er' : (n && n.p === 'l' && !nn) ? (p && !'mnvwr'.includes(p.p) ? 'L' : 'e') : (n && n.p === 'n' && !nn) ? 'o' : 'e';
      return { a: 'a', e: 'e', 'ɛ': 'e', i: end ? 'y' : 'i', o: 'o', 'ɔ': 'o', u: 'u', 'æ': 'a', y: 'u', 'ø': 'e' }[s.p];
    }
    if (s.p === 'j') return V(p) && !V(n) ? (p.p === 'a' || p.p === 'æ' ? (eye(p) === 'igh' ? 'gh' : '') : 'y') : 'y';
    if (s.p === 'k') { if (n && n.p === 'w') return 'q'; if (V(p) && !p.l && (!n)) return 'ck'; if (V(p) && !p.l && V(n)) return 'ck'; return n && (V(n) ? !isFront(n) && n.p !== 'ə' : n.p === 'r' || n.p === 'l') ? 'c' : 'k'; }
    if (s.p === 'w' && p && p.p === 'k') return 'u';
    if (s.p === 'x') return V(p) ? 'gh' : 'ch';
    if (s.p === 'ŋ') return n && 'kg'.includes(n.p) ? 'n' : 'ng';
    const dbl = V(p) && !p.l && p.s && V(n);
    const m = { f: end && V(p) && !p.l ? 'ff' : dbl ? 'ff' : 'f', v: end ? 've' : 'v', 'θ': 'th', 'ð': end ? 'the' : 'th', 'ʃ': 'sh', 'ʒ': 'sh', 'tʃ': V(p) && !p.l ? 'tch' : 'ch', 'dʒ': V(p) && !p.l ? (end ? 'dge' : 'dg') : (end ? 'ge' : n && isFront(n) ? 'g' : 'j'), ts: 'ts', 'ɣ': 'gh', 'kʷ': 'qu', 'gʷ': 'gu', 'ɬ': 'l', 'ɲ': 'n', s: end && V(p) && !p.l ? 'ss' : (end && V(p) ? 'se' : dbl ? 'ss' : 's'), z: end ? 'se' : dbl ? 'zz' : 'z', l: end && V(p) && !p.l && p.p !== 'ə' ? 'll' : dbl ? 'll' : 'l' };
    let c = m[s.p] || (dbl && 'ptbdgmnr'.includes(s.p) ? s.p + s.p : s.p);
    if (end && p && V(p) && p.l && p.s === 1 && !/e$/.test(c) && ['a', 'o', 'æ', 'y'].includes(p.p)) c += 'e';
    if (end && p && p.p === 'j' && w[i - 2] && eye(w[i - 2]) === 'i-e' && !/e$/.test(c)) c += 'e';
    return c;
  },
  south(s, i, w) {
    const n = w[i + 1], p = w[i - 1], end = !n, hard = n && isFront(n);
    if (V(s)) {
      if (n && n.p === 'j' && !V(w[i + 2])) return { a: 'a', 'æ': 'a', e: 'e', 'ɛ': 'e', o: 'o', 'ɔ': 'o', u: 'ou', 'ə': 'e' }[s.p] || s.p;
      if (s.p === 'u') return 'ou'; if (s.p === 'y') return s.l ? 'û' : 'u';
      if (s.p === 'ø') return 'eu'; if (s.p === 'ə') return 'e';
      if (s.p === 'e') return end ? (s.l ? 'ée' : 'é') : s.l ? 'é' : (C(n) && V(w[i + 2])) ? 'é' : 'e';
      if (s.p === 'ɛ') return s.l ? 'ê' : (C(n) && V(w[i + 2])) ? 'è' : 'e';
      if (s.p === 'ɔ') return s.l ? 'au' : 'o'; if (s.p === 'æ') return 'a';
      if (s.l) return { a: 'â', i: end ? 'ie' : 'î', o: end ? 'eau' : 'ô' }[s.p];
      return s.p;
    }
    const m = { k: hard || (n && n.p === 'ə') ? 'qu' : (end ? 'c' : 'c'), 'kʷ': 'qu', 'gʷ': 'gu', g: hard || (n && n.p === 'ə') ? 'gu' : 'g', x: 'kh', h: 'h', 'ʃ': 'ch', 'tʃ': 'tch', 'dʒ': hard ? 'g' : 'j', 'ʒ': hard || end ? 'g' : 'j', ts: hard ? 'c' : 'ç', 'ɲ': end ? 'gne' : 'gn', 'θ': 'th', 'ð': 'd', 'ɣ': 'gh', 'ɬ': 'l', z: V(p) && V(n) ? 's' : 'z', s: V(p) && V(n) ? 'ss' : 's', j: V(p) && !V(n) ? 'i' : V(p) ? 'y' : (p ? 'i' : 'y'), w: V(p) && !V(n) ? 'u' : 'ou', 'ŋ': n && 'kg'.includes(n.p) ? 'n' : 'ng', v: 'v' };
    let c = m[s.p] || s.p; if (end && ['ʃ', 'ʒ', 'tʃ', 'dʒ', 'z', 'v'].includes(s.p)) c += 'e';
    return c;
  },
  caron(s, i, w) {
    const n = w[i + 1];
    if (V(s)) { const c = { 'ə': 'e', 'ɛ': 'e', 'ɔ': 'o', 'æ': 'a', y: 'y', 'ø': 'e' }[s.p] || s.p; return s.l ? { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý' }[c] || c : c; }
    return { 'tʃ': 'č', 'dʒ': 'dž', 'ʃ': 'š', 'ʒ': 'ž', ts: 'c', x: 'h', 'ɣ': 'h', w: V(w[i - 1]) && !V(n) ? 'u' : 'v', j: 'j', 'θ': 't', 'ð': 'd', 'ɲ': 'ň', 'ŋ': 'n', 'ɬ': 'l', 'kʷ': 'kv', 'gʷ': 'gv' }[s.p] || s.p;
  },
  twin(s, i, w) {
    const n = w[i + 1], p = w[i - 1];
    const c = { 'ə': 'e', 'ɛ': 'e', 'ɔ': 'o', 'æ': 'ä', 'ø': 'ö', 'tʃ': 'ts', 'dʒ': 'ds', 'ʃ': 'š', 'ʒ': 'ž', x: 'h', 'ɣ': 'g', w: V(p) && !V(n) ? 'u' : 'v', 'θ': 'th', 'ð': 'd', 'ɲ': 'nj', 'ŋ': n && 'kg'.includes(n.p) ? 'n' : 'ng', 'ɬ': 'hl', 'kʷ': 'kv', 'gʷ': 'gv', j: V(p) && !V(n) ? 'i' : 'j' }[s.p] || s.p;
    if (V(s) && s.l) return c + c;
    if (C(s) && V(p) && p.s === 1 && !p.l && V(n) && 'ptklsmnr'.includes(s.p)) return c + c;
    return c;
  },
  north(s, i, w) {
    const n = w[i + 1], p = w[i - 1];
    if (V(s)) { const c = { 'ə': 'e', 'ɛ': 'e', 'ɔ': 'å', 'æ': 'æ', 'ø': 'ø' }[s.p] || s.p; return s.l ? { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', y: 'ý' }[c] || c : c; }
    const c = { 'θ': 'þ', 'ð': 'ð', x: 'gh', 'ɣ': 'g', 'ʃ': 'skj', 'ʒ': 'sj', 'tʃ': 'kj', 'dʒ': 'gj', ts: 'ts', w: 'v', 'ɲ': 'nj', 'ŋ': n && 'kg'.includes(n.p) ? 'n' : 'ng', 'ɬ': 'hl', 'kʷ': 'kv', 'gʷ': 'gv', z: 's' }[s.p] || s.p;
    if (!n && V(p) && !p.l && p.s === 1 && 'lknst'.includes(s.p)) return c + c;
    return c;
  },
};
function spell(words, style) {
  return words.map(w => {
    let toks = w.map((s, i) => ({ t: ORTH[style](s, i, w), m: s.m }));
    // the east style writes final syllabic l as -le
    for (let i = 0; i < toks.length - 1; i++) if (toks[i].t === 'L') { toks[i].t = ''; toks[i + 1].t = 'le'; }
    toks = toks.filter(t => t.t);
    const k = toks.findIndex(t => t.t); if (k >= 0) toks[k].t = toks[k].t[0].toUpperCase() + toks[k].t.slice(1);
    // no letter three times running; no doubled letter beside a consonant twin
    for (let i = 1; i < toks.length; i++) { const a = toks[i - 1], b = toks[i]; const la = a.t.slice(-1).toLowerCase(), lb = b.t[0]; if (la === lb && ((a.t.length > 1 && a.t.slice(-2, -1).toLowerCase() === la) || (b.t.length > 1 && b.t[1] === lb))) b.t = b.t.slice(1); }
    return toks.filter(t => t.t);
  });
}
const plain = sp => sp.map(w => w.map(t => t.t).join('')).join(' ');

/* friendly respelling for people who don't read phonetic script */
function say(w) {
  const m = { a: 'ah', e: 'eh', 'ɛ': 'eh', i: 'i', o: 'o', 'ɔ': 'o', u: 'oo', y: 'ü', 'ø': 'ö', 'æ': 'a', 'ə': 'uh', 'kʷ': 'kw', 'gʷ': 'gw', 'tʃ': 'ch', 'dʒ': 'j', 'θ': 'th', 'ð': 'dh', 'ʃ': 'sh', 'ʒ': 'zh', x: 'kh', 'ɣ': 'gh', 'ɬ': 'hl', 'ɲ': 'ny', 'ŋ': 'ng', j: 'y' };
  const L = { a: 'ah', e: 'ay', 'ɛ': 'air', i: 'ee', o: 'oh', 'ɔ': 'aw', u: 'oo', y: 'üü', 'ø': 'ur', 'æ': 'aa' };
  const v = vowels(w); if (!v.length) return '';
  const cuts = [0];
  for (let k = 0; k < v.length - 1; k++) { let a = v[k] + 1; const b = v[k + 1]; if ('jw'.includes(w[a].p) && b - a > 1) a++; const run = w.slice(a, b); let c = 0; while (c < run.length - 1 && !onsetOK(run.slice(c))) c++; if (run.length === 1) c = 0; cuts.push(a + c); }
  cuts.push(w.length);
  const out = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    let t = '', st = 0;
    for (let i = cuts[k]; i < cuts[k + 1]; i++) {
      const s = w[i], n = w[i + 1];
      if (s.s === 1) st = 1;
      if (V(s) && n && i + 1 < cuts[k + 1] && n.p === 'j') { t += { a: 'igh', 'æ': 'igh', o: 'oy', 'ɔ': 'oy', u: 'ooy' }[s.p] || 'ay'; i++; continue; }
      if (V(s) && n && i + 1 < cuts[k + 1] && n.p === 'w') { t += { a: 'ow', 'æ': 'ow', i: 'yoo', y: 'yoo' }[s.p] || 'oh'; i++; continue; }
      t += s.l ? L[s.p] || m[s.p] || s.p : (s.p === 'ŋ' && n && 'kg'.includes(n.p) ? 'n' : m[s.p] || s.p);
    }
    out.push(st && cuts.length > 2 ? t.toUpperCase() : t);
  }
  return out.join('-');
}

/* ---------- a stranger's word, roughly heard ---------- */
function hear(text) {
  let t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '');
  const R = [['tion', 'ʃən'], ['ough', 'oː'], ['augh', 'ɔː'], ['eigh', 'eː'], ['igh', 'aj'], ['tch', 'tʃ'], ['sch', 'sk'], ['wh', 'w'], ['kn', 'n'], ['wr', 'r'], ['gn', 'n'], ['ph', 'f'], ['sh', 'ʃ'], ['ch', 'tʃ'], ['th', 'θ'], ['ck', 'k'], ['ng', 'ŋg'], ['nk', 'ŋk'], ['qu', 'kw'], ['ee', 'iː'], ['ea', 'iː'], ['oo', 'uː'], ['ou', 'aw'], ['ow', 'aw'], ['oa', 'oː'], ['ai', 'eː'], ['ay', 'eː'], ['ey', 'eː'], ['oi', 'oj'], ['oy', 'oj'], ['au', 'ɔː'], ['aw', 'ɔː'], ['ie', 'iː'], ['ue', 'uː'], ['ce', 'se'], ['ci', 'si'], ['cy', 'si'], ['ge', 'dʒe'], ['gi', 'dʒi'], ['x', 'ks'], ['c', 'k'], ['q', 'k'], ['j', 'dʒ'], ['y', 'Y']];
  return t.split(/ +/).filter(Boolean).slice(0, 3).map(word => {
    let magic = /[aeiou][bcdfgklmnprstvz]e$/.test(word) && word.length > 3; let core = magic ? word.slice(0, -1) : /[^aeiou]e$/.test(word) && word.length > 4 ? word.slice(0, -1) : word;
    let out = '', i = 0;
    while (i < core.length) {
      const r = R.find(([k]) => core.startsWith(k, i));
      if (r) {
        if (r[1] === 'Y') out += i === 0 || /[aeiou]/.test(core[i + 1] || '') ? 'j' : 'i';
        else if (['ce', 'ci', 'ge', 'gi', 'cy'].includes(r[0])) { out += r[0][0] === 'c' ? 's' : 'dʒ'; i += 1; continue; }
        else out += r[1];
        i += r[0].length; continue;
      }
      if (magic && i === core.length - 2) out += { a: 'eː', e: 'iː', i: 'aj', o: 'oː', u: 'uː' }[core[i]] || core[i]; else out += core[i];
      i++;
    }
    const w = parse(out).filter((s, i, a) => !(i && a[i - 1].p === s.p && C(s)));
    if (!w.some(V)) w.splice(1, 0, { p: 'ə', l: 0, s: 0, m: 0 });
    return w;
  });
}

G.Sounds = { hash, rng, VOW, CON, V, C, son, man, syl, vowels, parse, clone, same, stress, ipa, fix, LAWS, applyLaw, dist, wordDist, adapt, spell, plain, say, hear, liquid, FRONT };
})(typeof window !== 'undefined' ? window : globalThis);

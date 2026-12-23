/* tongues.js — borrows the voices already on the visitor's device.
   They can only read real languages, so each name is respelled the way a Czech, a Greek or a Dutch
   reader would write those sounds down, then handed to that country's voice. */
(function (G) {
'use strict';
const { V } = G.Sounds;
const VO = 'i y u e ø o ə ɛ ɔ æ a'.split(' '), CO = 'p b t d k g f v θ ð s z ʃ ʒ x ɣ h ɬ m n ɲ ŋ l r j w tʃ dʒ ts kʷ gʷ'.split(' ');
const row = (keys, line) => { const a = line.split(' '); if (a.length !== keys.length) throw Error('bad row: ' + line); return Object.fromEntries(keys.map((k, i) => [k, a[i]])); };
// short vowels / long vowels / consonants, in the order above; then the habits of that spelling
const T = {
  cs: { v: 'i i u e e o e e o e a', l: 'í í ú é é ó é é ó é á', c: 'p b t d k g f v t d s z š ž ch h h chl m n ň n l r j v č dž c kv gv', w: 'u', end: [[/([tdn])i/g, '$1y'], [/([tdn])í/g, '$1ý']] },
  hr: { v: 'i i u e e o e e o e a', c: 'p b t d k g f v t d s z š ž h h h l m n nj n l r j v č dž c kv gv', w: 'u' },
  pl: { v: 'i i u e e o y e o a a', c: 'p b t d k g f w t d s z sz ż ch h h chl m n ń n l r j ł cz dż c kł gł', end: [[/([tdnszcrż])i/g, '$1y'], [/ń(?=[aeouy])/g, 'ni']] },
  hu: { v: 'i ü u é ö o ö e a á á', l: 'í ű ú é ő ó ő e a á á', c: 'p b t d k g f v t d sz z s zs h g h hl m n ny n l r j v cs dzs c kv gv', w: 'u' },
  fi: { v: 'i y u e ö o ö e o ä a', l: 'ii yy uu ee öö oo öö ee oo ää aa', c: 'p b t d k g f v t d s s š š h g h hl m n nj n l r j v tš tš ts kv gv', w: 'u' },
  tr: { v: 'i ü u e ö o ı e o e a', c: 'p b t d k g f v t d s z ş j h g h hl m n ny n l r y v ç c ts kv gv', w: 'v' },
  id: { v: 'i i u é é o e é o é a', c: 'p b t d k g f v t d s z sy j kh g h hl m n ny ng l r y w c j ts kw gw' },
  ro: { v: 'i i u e e o ă e o a a', c: 'p b t d k g f v t d s z ș j h g h l m n ni n l r i u c g ț cu gu', soft: { c: 'ci', g: 'gi' }, hard: { g: 'gh' }, end: [[/i$/, 'ii']] },
  el: { v: 'ι ι ου ε ε ο ε ε ο α α', a: 'ί ί ού έ έ ό έ έ ό ά ά', c: 'π μπ τ ντ κ γκ φ β θ δ σ ζ σ ζ χ γ χ χλ μ ν νι ν λ ρ γι ου τσ τζ τσ κου γκου', off: { j: 'ι' }, end: [[/([αεο])ι/g, '$1ϊ'], [/σ$/, 'ς']] },
  es: { v: 'i i u e e o e e o a a', a: 'í í ú é é ó é é ó á á', c: 'p b t d k g f b z d s s sh y j g j jl m n ñ n l r y hu ch y ts ku gu', off: { j: 'i', w: 'u' }, hard: { g: 'gu', gʷ: 'gü' }, end: [[/^zr/, 'tr']] },
  it: { v: 'i i u e e o e e o a a', a: 'ì ì ù é é ó è è ò à à', c: 'p b t d k g f v t d s s sc g k g k l m n gn n l r i u c g z qu gu', soft: { c: 'ci', g: 'gi', sc: 'sci' }, hard: { g: 'gh' } },
  nl: { v: 'i u oe e u o e e o e a', l: 'ie uu oe ee eu oo e ee oo ee aa', c: 'p b t d k g f v t d s z sj zj ch g h chl m n nj ng l r j w tsj dzj ts kw gw', dbl: 1, last: 'ie uu oe ee eu oo e ee oo ee aa' },
  de: { v: 'i ü u e ö o e ä o ä a', l: 'ie üh uh eh öh oh e äh oh äh ah', c: 'p b t d k g f w s s ß s sch sch ch g h chl m n nj ng l r j w tsch dsch z kw gw', dbl: 1, last: 'ie ü u eh ö o e ä o ä a' },
  en: { v: 'i i oo e ur o a e o a a', l: 'ee ee oo ay ur oh a ay aw ah ah', c: 'p b t d k g f v th th s z sh zh k g h l m n ny ng l r y w ch j ts kw gw', dbl: 1, last: 'ee ee oo ay ur oh a ay aw a ah', end: [[/ah?y(?![aeiou])/g, 'ay'], [/ay(?=[bdfgklmnprstvz])/g, 'ai']], pair: { aj: 'y', æj: 'y', aw: 'ow', æw: 'ow', oj: 'oy', ɔj: 'oy', ow: 'oh', ɔw: 'oh', ej: 'ay', ɛj: 'ay', iw: 'ew', uw: 'oo' } },
};
for (const k in T) { const t = T[k]; t.v = row(VO, t.v); t.l = t.l ? row(VO, t.l) : t.v; if (t.a) t.a = row(VO, t.a); if (t.last) t.last = row(VO, t.last); t.c = row(CO, t.c); }
T.sk = T.cs;

function spell(w, code) { // one word, as segments, into that language's letters
  const t = T[code], front = s => V(s) && /^[eéèií]/.test(t.v[s.p]); let out = '';
  for (let i = 0; i < w.length; i++) {
    const s = w[i], n = w[i + 1], b = w[i - 1];
    if (t.pair && V(s) && n && !V(w[i + 2]) && t.pair[s.p + n.p]) { out += t.pair[s.p + n.p]; i++; continue; }
    if (V(s)) { out += t.a && s.s === 1 ? t.a[s.p] : !n && t.last ? t.last[s.p] : (s.l ? t.l : t.v)[s.p]; continue; }
    let c = t.c[s.p];
    if (s.p === 'ŋ') c = n && (n.p === 'k' || n.p === 'g' || n.p === 'kʷ') ? (code === 'el' ? 'γ' : 'n') : c === 'n' ? 'ng' : c === 'ν' ? 'νγκ' : c;
    if ((s.p === 'j' || s.p === 'w') && V(b) && !V(n)) c = t.off && t.off[s.p] || s.p === 'w' && t.w || c;
    if (t.hard && front(n) && t.hard[s.p]) c = t.hard[s.p];
    if (t.soft && ['tʃ', 'dʒ', 'ʃ', 'ʒ'].includes(s.p) && !front(n) && t.soft[c]) c = t.soft[c];
    if (t.dbl && c.length === 1 && V(b) && !b.l && b.p !== 'ə' && b.p !== 'u' && (!n && code === 'de' || V(n)) && !'jywhvzß'.includes(c)) c = c === 'k' && code === 'de' ? 'ck' : c + c;
    if (code === 'de' && s.p === 's' && !(V(b) && b.l && V(n))) c = V(b) && (V(n) || !n) ? 'ss' : 's';
    out += c;
  }
  (t.end || []).forEach(([a, b]) => { out = out.replace(a, b); });
  return out;
}
// how well each country's voice suits each kind of language: % of sounds right, less a little for stress
// in the wrong place. Measured with: node hill/test/tongues.js --table
const FIT = {
  lake: { cs: 96, hr: 92, pl: 80, hu: 98, fi: 99, tr: 84, id: 83, ro: 82, el: 91, es: 91, it: 92, nl: 89, de: 90, en: 83 },
  birch: { cs: 99, hr: 97, pl: 88, hu: 99, fi: 99, tr: 86, id: 90, ro: 88, el: 95, es: 95, it: 98, nl: 89, de: 92, en: 87 },
  highland: { cs: 96, hr: 94, pl: 88, hu: 94, fi: 94, tr: 83, id: 89, ro: 87, el: 92, es: 95, it: 93, nl: 89, de: 90, en: 84 },
  east: { cs: 95, hr: 94, pl: 90, hu: 96, fi: 96, tr: 83, id: 92, ro: 86, el: 93, es: 95, it: 94, nl: 89, de: 89, en: 81 },
  shell: { cs: 93, hr: 89, pl: 86, hu: 92, fi: 93, tr: 85, id: 87, ro: 91, el: 94, es: 97, it: 96, nl: 84, de: 85, en: 80 },
  west: { cs: 90, hr: 88, pl: 90, hu: 89, fi: 89, tr: 85, id: 93, ro: 90, el: 90, es: 93, it: 94, nl: 85, de: 83, en: 81 },
  south: { cs: 89, hr: 89, pl: 92, hu: 88, fi: 88, tr: 86, id: 91, ro: 90, el: 91, es: 92, it: 95, nl: 85, de: 88, en: 78 },
  north: { cs: 97, hr: 96, pl: 91, hu: 95, fi: 96, tr: 84, id: 91, ro: 87, el: 92, es: 95, it: 97, nl: 90, de: 91, en: 86 },
};
const LAND = { cs: 'Czech', sk: 'Slovak', hr: 'Croatian', pl: 'Polish', hu: 'Hungarian', fi: 'Finnish', tr: 'Turkish', id: 'Indonesian', ro: 'Romanian', el: 'Greek', es: 'Spanish', it: 'Italian', nl: 'Dutch', de: 'German', en: 'English' };
// voices that are robots themselves, or jokes
const DUD = /eloquence|espeak|^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Fred|Good News|Hysterical|Jester|Junior|Kathy|Organ|Pipe Organ|Princess|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
const rank = v => { const t = v.voiceURI + ' ' + v.name; return (/premium/i.test(t) ? 3 : /enhanced|siri|natural/i.test(t) ? 2 : /super-compact/i.test(t) ? 0 : 1) + (/en.GB/.test(v.lang) ? .5 : 0); };

function local(voices) { // the usable voices, by language, best first
  const by = {}; voices.forEach(v => { if (v.localService !== true || DUD.test(v.name) || DUD.test(v.voiceURI) || /eloquence/i.test(v.voiceURI)) return; const c = v.lang.slice(0, 2).toLowerCase(); if (T[c]) (by[c] = by[c] || []).push(v); });
  for (const c in by) by[c].sort((a, b) => rank(b) - rank(a)); return by;
}
function cast(voices, types) { // one voice for each people: the best set of four, all different if it can be
  const by = local(voices);
  if (by.cs) delete by.sk; // too alike to tell apart
  const codes = Object.keys(by); if (!codes.length) return null;
  const fit = (t, c) => FIT[t][c === 'sk' ? 'cs' : c]; let best = -1e9, pick = null;
  const go = (k, got, sum) => { if (k === types.length) { if (sum > best) { best = sum; pick = got; } return; } for (const c of codes) go(k + 1, [...got, c], sum + fit(types[k], c) - got.filter(x => x === c).length * 9); }; go(0, [], 0);
  const used = {}; return pick.map(c => { const n = used[c] = (used[c] || 0) + 1; return { code: c, land: LAND[c], voice: by[c][(n - 1) % by[c].length], pitch: [1, .85, 1.12, .75][n - 1] }; });
}
function guest(voices, r) { // a real name from real.js: read by the first of its languages this device has
  const by = local(voices), c = r.codes.find(c => by[c]); return c ? { voice: by[c][0], pitch: 1, text: r.text && c === r.codes[0] ? r.text : r.words.map(w => spell(w, c)).join(' ') } : null;
}
G.Tongues = { T, spell, cast, guest, CODES: Object.keys(T) };
})(typeof window !== 'undefined' ? window : globalThis);

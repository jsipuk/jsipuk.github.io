/* history.js — four peoples, four languages, 2,400 years. Every name on the map is the output of this file. */
(function (G) {
'use strict';
const S = G.Sounds, Land = G.Land;
const { rng, V, C, parse, clone, stress, fix, applyLaw, syl, vowels } = S;
const TODAY = 2400;

/* ---------- seven kinds of language; each island draws four ---------- */
const c = (s) => s.split(' ');
const TYPES = {
  shell: { cons: c('p t k k m n l r s h b d g w t n l'), init: c('p t k m n l r s h b g'), vow: c('a a a i u e o'), shapes: [['CV.CV', 6], ['V.CV', 3], ['CV.CV.CV', 2], ['CVn.CV', 2], ['V.CVn.CV', 1]], codas: c('n r s l'), headFirst: false, stress: 'pen', style: 'scholar', writes: false, link: '', suffix: ['an', 'ic'],
    laws: [['softening', .5], ['endshort', .3], ['hdrop', .5], ['openlong', .5], ['helper', .3], ['endloss', .6], ['sbuzz', .4], ['loosening', .6], ['dissim', .5], ['ghloss', .7], ['smooth', .5], ['squeeze', .5], ['vloss', .5], ['mbm', .4]] },
  lake: { cons: c('p t k l m n r s h v j k t s l'), init: c('p t k l m n r s h v j'), vow: c('a a e i o u y æ ø'), shapes: [['CV.CV', 6], ['CVC.CV', 4], ['CV.CV', 2], ['CVV.CV', 1]], codas: c('n r l s h k'), headFirst: false, stress: 'init', style: 'twin', writes: true, link: 'n', suffix: ['ic', 'ian'],
    laws: [['stopgrade', .8], ['endshort', .3], ['nstretch', .4], ['khh', .6], ['ghloss', .8], ['finalraise', .4], ['endloss', .55], ['hdrop', .35], ['smooth', .4], ['uhloss', .5], ['crack', .4], ['raise', .4], ['wv', .4], ['mbm', .5], ['unround', .35]] },
  west: { cons: c('p t k b d g kʷ m n l r s w d g r l n'), init: c('t k b d g kʷ m n l r s w br kr tr gl kl dr'), vow: c('a a e i o u u'), shapes: [['CVC', 5], ['CVC.CV', 3], ['CVC.CVC', 2], ['CV.CVC', 3]], codas: c('n r s l d g nt rn x'), headFirst: true, stress: 'pen', style: 'west', writes: true, link: '', suffix: ['ic', 'an'],
    laws: [['kwp', .8], ['sh', .6], ['softening', .9], ['umlaut', .5], ['endloss', .8], ['loosening', .85], ['wgw', .6], ['lsoft', .55], ['nstretch', .4], ['ghloss', .7], ['unround', .5], ['mbm', .6], ['squeeze', .6], ['raise', .4], ['vloss', .3], ['ellsoft', .25], ['smooth', .4]] },
  east: { cons: c('p t k b d g m n l r s w x f θ h d r l n'), init: c('b d g p t k f θ h m n l r s w br gr st sk sp sn hl kn dr fr sw kr'), vow: c('a a e i o u u aː oː iː uː'), shapes: [['CVC', 8], ['CVC.V', 3], ['CVC.VC', 1]], codas: c('n r l m d g k t s θ nd rd ld lt st rn lm ng x'), headFirst: false, stress: 'init', style: 'east', writes: true, link: '', gen: 's', suffix: ['ish', 'ish'],
    laws: [['umlaut', .7], ['kchurch', .7], ['sksh', .7], ['mumble', .85], ['openlong', .6], ['enloss', .4], ['uhloss', .85], ['shortcl', .6], ['unround', .8], ['khloss', .6], ['squeeze', .85], ['ldark', .4], ['swapr', .45], ['vshift', .75], ['knight', .6], ['mbm', .4], ['afront', .4], ['hdrop', .3], ['tht', .15], ['rloss', .6], ['yfuse', .3]] },
  highland: { cons: c('p t k b d g m n l r s x f h t k r l'), init: c('p t k b d g m n l r s h f kn tr br pf'.replace(' pf', '')), vow: c('a a e i o u iː uː eː oː'), shapes: [['CVC', 7], ['CVC.V', 4], ['CVC.VC', 1]], codas: c('n r l m d g k t s p nd rg ld lt rt ln ng'), headFirst: false, stress: 'init', style: 'east', writes: true, link: '', gen: 's', suffix: ['ish', 'ic'],
    laws: [['shift1', .6], ['shift2', .5], ['hshift', .7], ['umlaut', .6], ['khh', .5], ['mumble', .85], ['hardend', .7], ['uhloss', .6], ['openlong', .5], ['tht', .6], ['vshift', .6], ['sksh', .6], ['squeeze', .8], ['smooth', .3], ['unround', .5], ['mbm', .5], ['buzzstart', .3]] },
  south: { cons: c('p t k b d g m n l r s f v k t r l n'), init: c('p t k b d g m n l r s f v pr tr kr pl kl br gr fl st sp'), vow: c('a a e i o u ɛ ɔ'), shapes: [['CV.CV', 6], ['CVC.CV', 5], ['CV.CV.CV', 1]], codas: c('n r l s m t'), headFirst: true, stress: 'pen', style: 'south', writes: true, link: '', suffix: ['ine', 'an'],
    laws: [['kts', .7], ['eprop', .8], ['softening', .85], ['crack', .5], ['loosening', .8], ['dhloss', .7], ['ghloss', .8], ['squeeze', .7], ['mumble', .8], ['kash', .5], ['tss', .8], ['sdrop', .7], ['ldark', .7], ['ufront', .6], ['tgone', .7], ['uhloss', .75], ['smooth', .7], ['chsh', .5], ['nstretch', .3], ['sgone', .5], ['hdrop', .4]] },
  birch: { cons: c('p t k b d g m n l r s z x v j k v r'), init: c('p t k b d g m n l r s z v gr kr br pl sl st tr sm x'), vow: c('a a e i o u ə'), shapes: [['CV.CV', 5], ['CVC.CV', 3], ['CVC', 3], ['CV.CVC', 2]], codas: c('n r l s k v'), headFirst: false, stress: 'init', style: 'caron', writes: true, link: '', gen: 'ov', suffix: ['ian', 'ish'],
    laws: [['kzh', .8], ['yfuse', .6], ['swapl', .75], ['endloss', .6], ['squeeze', .75], ['hardend', .7], ['kts', .4], ['raise', .3], ['crack', .3], ['around', .3], ['mbm', .3], ['chsh', .2], ['finalraise', .3], ['wv', .5], ['vloss', .25]] },
  north: { cons: c('p t k b d g m n l r s f v h θ j k r l'), init: c('b d g p t k f h m n l r s v θ j st sk br gr hr hl kn sv skr'), vow: c('a a e i o u aː uː iː ɔ'), shapes: [['CVC', 8], ['CVC.V', 2], ['CVC.VC', 1]], codas: c('n r l m d g k t s nd rð lk rn ng ld lt v'), headFirst: false, stress: 'init', style: 'north', writes: true, link: '', gen: 's', suffix: ['ish', 'ic'],
    laws: [['wdrop', .7], ['umlaut', .7], ['nstretch', .7], ['loosening', .6], ['mumble', .6], ['endloss', .4], ['tht', .6], ['kchurch', .4], ['sksh', .35], ['ghloss', .6], ['hardend', .25], ['mbm', .4], ['around', .5], ['squeeze', .7], ['smooth', .5], ['uhloss', .5], ['shortcl', .5], ['dhloss', .5]] },
};
const CAST = [
  ['shell', 'west', 'east', 'north'], ['shell', 'west', 'east', 'south'], ['lake', 'west', 'highland', 'south'], ['shell', 'birch', 'highland', 'south'],
  ['lake', 'birch', 'east', 'north'], ['shell', 'lake', 'north', 'south'], ['west', 'south', 'east', 'birch'], ['shell', 'west', 'highland', 'north'],
  ['lake', 'west', 'east', 'north'], ['shell', 'south', 'east', 'west'], ['shell', 'highland', 'west', 'south'], ['lake', 'birch', 'highland', 'east'],
];

/* ---------- the things people need words for ---------- */
const TOPO = c('hill mountain river stream water lake wood marsh valley ford mouth bay head island field shore spring farm village fort market bridge harbour church');
const ADJ = c('big little old new black white red green long high cold holy round broken crooked salt stony');
const LIFE = c('oak birch alder ash wolf eagle deer boar otter crow seal horse sheep heron hare owl bear salmon goose gorse');
const FOLK = c('king widow smith stranger grave thief boundary battle iron fire moon wind ghost mother miller priest');
const SAMEISH = { hill: 'hill', mountain: 'hill', high: 0, river: 'water', stream: 'water', water: 'water', spring: 'water', lake: 'lake', marsh: 'marsh', farm: 'farm', village: 'farm', fort: 'fort', head: 'head', bay: 'bay', island: 'island', wood: 'wood', shore: 'shore' };
const CLASS = { river: 'river', stream: 'stream', hill: 'hill', mountain: 'mountain', island: 'island', mainland: 'island', head: 'head', bay: 'bay', lake: 'lake', wood: 'wood', marsh: 'marsh', town: 'fort', village: 'village', farm: 'farm' };
const THING = { river: 'river', stream: 'stream', hill: 'hill', mountain: 'mountain', island: 'island', mainland: 'whole island', head: 'headland', bay: 'bay', lake: 'lake', wood: 'wood', marsh: 'marsh', town: 'town', village: 'village', farm: 'farm' };
// chance an incoming people keeps the name they find
const KEEP = { river: .93, stream: .62, mountain: .8, hill: .62, island: .85, mainland: .97, head: .5, bay: .5, lake: .72, wood: .42, marsh: .4, town: .82, village: .55, farm: .38 };
// chance they then stick their own word for the thing on the end
const TAG = { river: .42, stream: .4, mountain: .55, hill: .62, island: .6, mainland: .3, head: .5, bay: .5, lake: .55, wood: .5, marsh: .5, town: .32, village: .3, farm: .25 };
const FUSE = { river: .3, stream: .35, mountain: .55, hill: .6, island: .8, mainland: .9, head: .55, bay: .4, lake: .45, wood: .6, marsh: .6, town: .97, village: .97, farm: .97 };

function makeRoot(T, R, nTarget) {
  for (let t = 0; t < 40; t++) {
    const shape = R.weighted(T.shapes); if (nTarget && shape.split('.').length !== nTarget && t < 25) continue;
    let out = ''; const sy = shape.split('.');
    sy.forEach((q, k) => { let str = ''; for (let i = 0; i < q.length; i++) { const ch = q[i]; if (ch === 'V') str += (q[i - 1] === 'V') ? R.pick(['i', 'u']) : R.pick(T.vow); else if (ch === 'n') str += 'n'; else if (i === 0) str += k === 0 ? R.pick(T.init) : R.pick(T.cons); else str += R.pick(T.codas); } out += str; });
    const raw = parse(out); if (!raw.length) continue; const w = fix(stress(raw, T.stress), T.stress);
    if (w.length >= 2 && vowels(w).length) return stress(w, T.stress);
  }
}

// words nobody wants on a family map (rot13 so this file stays clean)
const NOPE = 'shpx phag gjng avtt snt fuvg cvff qvpx pbpx encr anmv chffl fyhg juber gheq pbba xvxr fcvp puvax jbt cnxv ergneq phz nahf navy grg fcrez obare obbo gvg wvmm jnax cravf intva qvyqb ohgg srpny srprf xxx uvgyre rfg'.split(' ').filter(x => !['rfg', 'navy', 'grg'].includes(x)).map(s => s.replace(/[a-z]/g, ch => String.fromCharCode((ch.charCodeAt(0) - 84) % 26 + 97)));
const rude = str => { const t = str.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''); return NOPE.some(x => t.includes(x)); };

function makeLanguage(seed, k, type, arrive) {
  const T = TYPES[type], R = rng(`${seed}:lang${k}:${type}`);
  const L = { k, type, T, arrive, headFirst: T.headFirst, mode: T.stress, style: T.style, writes: T.writes, lex: {}, cache: {} };
  const used = []; const fresh = (n, minD) => { let w; for (let i = 0; i < 60; i++) { w = makeRoot(T, R, n); const lim = minD - i * .012; if (w && !rude(S.plain(S.spell([w], T.style))) && used.every(u => S.wordDist(u, w) > lim)) break; } used.push(w); return w; };
  const short = new Set(c('hill river water ford farm bay head wood island fort mouth big old new'));
  for (const w of [...TOPO, ...ADJ, ...LIFE, ...FOLK, 'people']) L.lex[w] = fresh(short.has(w) ? (T.shapes.some(([s]) => !s.includes('.')) ? 1 : 2) : 0, 1.05);
  L.persons = Array.from({ length: 16 }, () => fresh(2, .9));
  // schedule the sound laws across the rest of time
  const picks = T.laws.filter(([, p]) => R.chance(p)).map(([id]) => id);
  const span = TODAY - arrive - 40, n = picks.length; L.laws = [];
  picks.forEach((id, i) => { const y = Math.round(arrive + 70 + span * ((i + R.range(.1, .8)) / n)); L.laws.push({ year: Math.min(TODAY - 25, y), id }); });
  L.laws.sort((a, b) => a.year - b.year);
  for (let i = 1; i < L.laws.length; i++) if (L.laws[i].year <= L.laws[i - 1].year) L.laws[i].year = L.laws[i - 1].year + 6;
  L.at = y => { let i = 0; while (i < L.laws.length && L.laws[i].year <= y) i++; return i; };
  L.evolve = (w, from, to) => { for (let i = from; i < to; i++) w = applyLaw(L.laws[i].id, w, L.mode); return w; };
  L.word = (concept, year) => { const st = L.at(year), key = concept + '|' + st; if (!L.cache[key]) { const root = concept[0] === '@' ? L.persons[+concept.slice(1)] : L.lex[concept]; L.cache[key] = L.evolve(root, 0, st); } return clone(L.cache[key]); };
  L.inventory = year => { const st = L.at(year), key = 'inv|' + st; if (!L.cache[key]) { const inv = new Set(); inv.long = false; for (const w in L.lex) L.word(w, year).forEach(s => { inv.add(s.p); if (s.l) inv.long = true; }); if (inv.has('j') === false && inv.has('i')) inv.add('i'); L.cache[key] = inv; } return L.cache[key]; };
  // what scholars call them
  const auto = S.plain(S.spell([L.word('people', arrive)], T.style)); let stem = auto.replace(/[aeiouywéáóíúäöøåāēīōūŵâêîôûèð]+$/i, ''); if (stem.length < 3) stem = auto.replace(/.$/, '') + 'r'; if (/^[^aeiouyäöåøæ]+$/i.test(stem)) stem = auto;
  if (/^(moor|dog|pig|jew|finn|dan|pol|turk|swe?d|swad|span|brit|scot|ir|kurd|arab|pers|goth|celt|kelt|nor|slav|rom|gael|pict|angl|sax|dut|germ|russ|ital|gree?k|lat|cop|hun|mong|tat|thai|lao|mal|jav|tam|hind|zul|maor|sam|basq|cat|pap|fool|rub|dung|wel[cs]h?|corn|flem|fris|serb|cro|czech|chin|jap|kor|ind|jud|mus|bud|christ|nav|apach|az|may|inc)$/i.test(stem)) stem += R.pick(['al', 'or', 'en', 'ar']);
  stem = stem.replace(/[aeiouywéáóíúäöøåāēīōū]+$/i, '') || stem; if (stem.length < 3) stem += 'er'; L.people = stem + R.pick(T.suffix); L.home = auto;
  return L;
}

/* ---------- building a name ---------- */
let RNG; // per-feature stream, set by simulate()
const part = (L, concept, year, extra) => ({ lang: L.k, concept, year, ...extra });
function compose(L, year, bits, headConcept, opts = {}) {
  // bits: modifiers — each {concept} or {name: state of another feature}
  const parts = [], mods = [];
  bits.forEach(b => {
    if (b.nested) { // borrow the current shape of another place's name, morpheme tags and all
      const map = new Map(); b.nested.parts.forEach((p, i) => { map.set(i, parts.length); parts.push({ ...p, via: b.via }); });
      const segs = b.nested.words.flatMap(w => clone(w)).map(s => ({ ...s, m: map.get(s.m), s: s.s ? 1 : 0 })); let seen = false; segs.forEach(s => { if (s.s === 1) { if (seen) s.s = 0; seen = true; } }); mods.push(segs);
    } else {
      const m = parts.length; parts.push(part(L, b.concept, year)); const segs = L.word(b.concept, year).map(s => ({ ...s, m }));
      if (b.concept[0] === '@' && L.T.gen && headConcept) parse(L.T.gen).forEach(s => segs.push({ ...s, m, s: 0 }));
      else if (L.T.link && headConcept && !ADJ.includes(b.concept)) parse(L.T.link).forEach(s => segs.push({ ...s, m, s: 0 }));
      mods.push(segs);
    }
  });
  let head = null; if (headConcept) { const m = parts.length; parts.push(part(L, headConcept, year)); head = L.word(headConcept, year).map(s => ({ ...s, m })); }
  let words;
  if (!head) words = [fix(mods.length > 1 ? mods.flat() : mods[0], L.mode)];
  else if (L.headFirst) words = [head, ...mods.map(m => fix(m, L.mode))];
  else { head.forEach(s => { if (s.s === 1) s.s = 2; }); const mod = mods.flat(); words = [fix([...mod, ...head], L.mode)]; }
  return { words, parts };
}

function coin(world, f, L, year) {
  const R = RNG, cls = CLASS[f.type], settle = f.near;
  const known = id => { const g = id != null && world.feats[id]; return g && g.live && g.live.words && g.live.words.flat().length <= 7 && g.live.words.length === 1 ? g : null; };
  const nest = g => ({ nested: g.live, via: g.id });
  if (settle) {
    const riv = known(f.near.riv), hill = known(f.near.hill), bay = known(f.near.bay); const base = f.type === 'town' ? R.pick(['fort', 'market', 'fort', 'church', 'harbour']) : f.type === 'village' ? R.pick(['village', 'farm', 'church', 'market', 'field']) : R.pick(['farm', 'farm', 'field', 'valley', 'spring', 'farm']);
    const genr = f.near.coast && R.chance(.35) ? R.pick(['harbour', 'shore', 'bay']) : base;
    const opts = [];
    if (riv) { opts.push([[[nest(riv)], f.near.atMouth ? 'mouth' : R.pick(['ford', 'bridge', 'ford', 'fort'])], f.type === 'town' ? 5 : 3]); if (R.chance(.4)) opts.push([[[{ concept: R.pick(LIFE) }], 'ford'], 1.6]); }
    if (hill) opts.push([[[nest(hill)], R.pick(['farm', 'village', 'valley'])], .9]);
    if (f.near.coast && bay) opts.push([[[nest(bay)], 'harbour'], .6]);
    opts.push([[[{ concept: '@' + R.int(0, 15) }], genr], 2.4]);
    opts.push([[[{ concept: R.pick(f.tags) }], genr], 1.6]);
    opts.push([[[{ concept: R.pick(LIFE) }], R.pick(['wood', 'valley', 'field', 'spring', 'hill'])], 1.6]);
    opts.push([[[{ concept: R.pick(FOLK) }], genr], 1.1]);
    if (f.near.wood) opts.push([[[{ concept: R.pick(LIFE.slice(0, 4)) }], 'wood'], 1.4]);
    if (f.near.marsh) opts.push([[[{ concept: 'marsh' }], genr], 1.2]);
    opts.push([[[{ concept: R.pick(LIFE) }], null], L.headFirst ? 1.8 : .7]); opts.push([[[{ concept: '@' + R.int(0, 15) }], null], L.headFirst ? 1.4 : .3]); if (riv && f.type !== 'farm') opts.push([[[nest(riv)], null], .5]);
    const [bits, head] = R.weighted(opts); return compose(L, year, bits, head);
  }
  if (f.type === 'river' || f.type === 'stream') return R.weighted([[() => compose(L, year, [{ concept: R.pick(['water', 'river']) }], null), L.k === 0 ? 2.2 : 1], [() => compose(L, year, [{ concept: R.pick(f.tags) }], null), 1.2], [() => compose(L, year, [{ concept: R.pick(f.tags) }], R.pick(['water', cls])), 1.6], [() => compose(L, year, [{ concept: R.pick(['otter', 'salmon', 'heron', 'alder', 'goose', 'iron']) }], R.pick(['water', cls])), 1.2]])();
  if (f.type === 'hill' || f.type === 'mountain') return R.weighted([[() => compose(L, year, [{ concept: cls }], null), L.k === 0 ? 1.8 : .8], [() => compose(L, year, [{ concept: R.pick(f.tags) }], cls), 2], [() => compose(L, year, [{ concept: R.pick(LIFE) }], cls), 1.3], [() => compose(L, year, [{ concept: R.pick(FOLK) }], cls), 1]])();
  if (f.type === 'mainland') return R.weighted([[() => compose(L, year, [{ concept: 'island' }], null), 1], [() => compose(L, year, [{ concept: R.pick(f.tags) }], 'island'), 2]])();
  if (f.type === 'bay' || f.type === 'head') {
    // often named after the nearest settlement already standing
    let g = null, gd = 24; world.feats.forEach(o => { if (o.near && o.live && o.live.words.flat().length <= 6 && o.live.words.length === 1) { const d = Land.d2(o.at, f.at); if (d < gd) { gd = d; g = o; } } });
    if (g && R.chance(.35)) return compose(L, year, [nest(g)], cls);
  }
  return R.weighted([[() => compose(L, year, [{ concept: R.pick(f.tags) }], cls), 2], [() => compose(L, year, [{ concept: R.pick(LIFE) }], cls), 1.5], [() => compose(L, year, [{ concept: R.pick(FOLK) }], cls), 1], [() => compose(L, year, [{ concept: cls }], null), .4]])();
}

const segCount = words => words.reduce((a, w) => a + w.length, 0);
const wordsSame = (a, b) => a.length === b.length && a.every((w, i) => S.same(w, b[i]));

/* ---------- one name, one lifetime ---------- */
function newLife(L, year, made, kind) { return { lang: L.k, born: year, words: made.words, parts: made.parts, spelled: null, sNote: null, kind, stages: [], coined: year }; }
function show(world, st, L) { // how the name would be written at this moment
  return st.spelled ? st.spelled : S.spell(st.words, L.style);
}
function log(world, st, L, year, kind, info = {}) {
  st.stages.push({ year, kind, lang: L.k, words: st.words.map(clone), sp: show(world, st, L), star: !st.spelled && !L.writes, frozen: !!st.spelled, parts: st.parts.slice(), ...info });
}

function takeOver(world, f, st, from, to, year) {
  const R = RNG, inv = to.inventory(year), before = st.words.map(clone); const swaps = new Map();
  let words = st.words.map(w => { const r = S.adapt(clone(w), inv, to.mode); r.swaps.forEach((v, k) => swaps.set(k, v)); return r.w; }).filter(w => w.length);
  if (words.length > 1) { const j = fix(words.flatMap((w, i) => w.map(s => ({ ...s, s: s.s === 1 && i ? 2 : s.s }))), to.mode); words = [j]; }
  st.words = words; st.lang = to.k; st.spelled = null;
  // names that arrive very long get cut to size
  while (syl(st.words[0]) > 3 || st.words[0].length > 9) { const cut = trim(st.words[0], to.mode); if (S.same(cut, st.words[0])) break; st.words[0] = cut; }
  log(world, st, to, year, 'borrow', { from: from.k, swaps: [...swaps], same: wordsSame(before, st.words) });
  // did they hear a word of their own in it?
  st.hearAt = R.chance(f.near ? .62 : .5) ? year + R.int(12, 70) : 0;
}

function mishear(world, f, st, L, year) {
  const w = st.words[0]; if (w.length < 4) return; let best = null;
  const list = [...ADJ, ...LIFE, ...FOLK, ...TOPO];
  const true_ = new Set(st.parts.map(p => p.concept)); // hearing what it really means isn't a mistake
  for (const concept of list) {
    if (true_.has(concept) || (SAMEISH[concept] && st.parts.some(p => SAMEISH[p.concept] === SAMEISH[concept]))) continue;
    const q = L.word(concept, year); if (q.length < 3 || q.length > 6) continue;
    for (const [side, len] of [['front', q.length], ['back', q.length], ['front', q.length + 1], ['back', q.length + 1], ['front', q.length - 1], ['back', q.length - 1]]) {
      if (len < 3 || len > w.length) continue; const a = side === 'front' ? w.slice(0, len) : w.slice(-len); const d = S.wordDist(a, q) / Math.max(len, q.length);
      if (d < .235 && (!best || d < best.d - .01)) best = { d, concept, q, side, len, a };
    }
  }
  if (!best || best.d < .015) return;
  // remap morpheme tags from the sounds being replaced
  const tag = i => best.a[Math.min(best.a.length - 1, Math.round(i * (best.a.length - 1) / Math.max(1, best.q.length - 1)))].m;
  const neu = best.q.map((s, i) => ({ ...s, m: tag(i), s: best.side === 'front' ? s.s : 0 }));
  let joined = best.side === 'front' ? [...neu, ...w.slice(best.len).map(s => ({ ...s, s: 0 }))] : [...w.slice(0, w.length - best.len), ...neu];
  joined = fix(joined, L.mode); if (S.same(joined, w)) return;
  st.words[0] = joined; st.heard = best.concept;
  log(world, st, L, year, 'mishear', { concept: best.concept, was: best.a, now: best.q });
}

function trim(w, mode) { // lose one weak middle syllable
  const v = vowels(w); if (v.length < 3) return w; let pick = -1;
  for (let k = v.length - 2; k >= 1; k--) if (!w[v[k]].s) { pick = v[k]; break; } if (pick < 0) for (let k = v.length - 1; k >= 1; k--) if (w[v[k]].s !== 1) { pick = v[k]; break; }
  if (pick < 0) return w; const o = clone(w); const next = o[pick + 1]; const two = next && C(next) && V(o[pick + 2]);
  o.splice(pick, two && o.length > 6 ? 2 : 1); const r = fix(o, mode); return r.length >= 3 ? r : w;
}

function addTag(world, f, st, L, year) {
  const concept = f.type === 'town' || f.type === 'village' || f.type === 'farm' ? RNG.pick(f.type === 'town' ? ['fort', 'fort', 'church'] : ['farm', 'village', 'field']) : CLASS[f.type];
  const m = st.parts.length; st.parts = st.parts.concat(part(L, concept, year)); const w = L.word(concept, year).map(s => ({ ...s, m }));
  st.words = L.headFirst ? [w, ...st.words] : [...st.words, w];
  if (st.spelled) { const t = S.spell([w], L.style); st.spelled = L.headFirst ? [...t, ...st.spelled] : [...st.spelled, ...t]; }
  const twin = SAMEISH[concept]; const dup = twin && st.parts.slice(0, -1).filter(p => SAMEISH[p.concept] === twin && !p.via);
  log(world, st, L, year, 'tag', { concept, dup: dup && dup.length ? dup.length + 1 : 0 });
}

function stillClear(world, st, L, year) { // would a speaker still recognise every piece?
  return st.parts.every((p, m) => { if (p.lang !== L.k || p.yours) return false; const mine = st.words.flat().filter(s => s.m === m); return S.wordDist(mine, L.word(p.concept, year)) < .7; });
}

function live(world, f, startState, startYear, until = TODAY) {
  // advance a feature's name year by year, following whoever lives there
  RNG = rng(`${world.seed}:f${f.id}:${f.salt || ''}`); const R = RNG;
  let st = startState; const old = [];
  const owners = world.owners(f.at); let L = null; let fuseAt = 1e9, wearAt = 1e9, tagAt = 1e9;
  const plan = y => { fuseAt = st.words.length > 1 && R.chance(FUSE[f.type]) ? y + R.int(110, 380) : 1e9; wearAt = y + R.int(140, 520); };
  const begin = y => { if (st) return; const made = coin(world, f, L, y); st = newLife(L, y, made); log(world, st, L, y, 'coin'); plan(y); tagAt = 1e9; };
  let since = 0;
  const step = y => {
    const nowK = world.ownerAt(owners, y); if (nowK < 0) return;
    if (!L || nowK !== L.k) {
      const prev = L; L = world.langs[nowK]; since = y;
      if (st && prev) {
        const clear = stillClear(world, st, prev, y) && !st.yours; let keep = KEEP[f.type]; if (L.k === 3) keep = Math.pow(keep, .4); if (st.yours) keep = .995;
        const r = R();
        if (clear && !f.near && f.type !== 'mainland' && r < .1 && st.parts.every(p => p.lang === prev.k && !p.via)) { // understood and translated
          const cs = st.parts.map(p => p.concept).filter(x => x[0] !== '@'); if (cs.length === st.parts.length) { const headC = cs.length > 1 ? (prev.headFirst ? cs[0] : cs[cs.length - 1]) : null; const mods = cs.filter((x, i) => !(headC && i === (prev.headFirst ? 0 : cs.length - 1))); old.push(st); const sp = S.plain(show(world, st, prev)); st.died = y; st = newLife(L, y, compose(L, y, mods.map(q => ({ concept: q })), headC)); log(world, st, L, y, 'translate', { from: prev.k, was: sp }); plan(y); tagAt = 1e9; return; } }
        if (R() < keep) { takeOver(world, f, st, prev, L, y); wearAt = y + R.int(60, 300); fuseAt = 1e9; tagAt = R.chance((st.yours ? .35 : TAG[f.type]) * (segCount(st.words) > 7 ? .25 : 1) * (L.k === 3 ? .8 : 1)) ? y + R.int(20, 160) : 1e9; }
        else { const sp = S.plain(show(world, st, prev)); st.died = y; old.push(st); st = null; begin(y + 0); st.stages[0].kind = 'rename'; st.stages[0].was = sp; st.stages[0].from = prev.k; }
      } else if (st) { /* planted by hand */ }
    }
    if (!st) { if (y >= (f.founded || 0)) begin(y); return; }
    // regular sound laws, for everybody at once
    for (const lw of L.laws) if (lw.year === y && y > st.born) {
      const next = st.words.map(w => applyLaw(lw.id, w, L.mode));
      if (!wordsSame(next, st.words)) { st.words = next; log(world, st, L, y, 'law', { law: lw.id }); }
    }
    if (y === st.hearAt) mishear(world, f, st, L, y);
    if (y === fuseAt && st.words.length > 1) {
      // the generic word melts into the name
      const main = L.headFirst ? st.words.length - 1 : 0; const j = st.words.flatMap((w, i) => { let q = w.map(s => ({ ...s, s: s.s === 1 ? (i === main ? 1 : 0) : 0, l: i === main ? s.l : 0 })); if (i !== main && syl(q) > 1 && V(q[q.length - 1]) && i < main) q = q.slice(0, -1); return q; });
      st.words = [fix(j, L.mode)];
      log(world, st, L, y, 'fuse'); wearAt = y + R.int(50, 180);
      if (['hill', 'mountain', 'island', 'wood'].includes(f.type) && R.chance(.55)) tagAt = y + R.int(260, 620);
    }
    if (y === wearAt) {
      const k = st.words.reduce((b, w, i, a) => syl(w) > syl(a[b]) ? i : b, 0), w = st.words[k]; let nx = w;
      const demote = w.some(s => s.s === 2); if (demote) nx = fix(clone(w).map(s => ({ ...s, s: s.s === 2 ? 0 : s.s, l: s.s === 2 ? 0 : s.l })), L.mode);
      if (syl(nx) >= 4 || nx.length > 9 || (syl(nx) === 3 && R.chance(f.rank === 1 ? .85 : .6))) nx = trim(nx, L.mode);
      if (!S.same(nx, w)) { st.words = st.words.map((q, i) => i === k ? nx : q); log(world, st, L, y, 'wear'); }
      else if (demote) st.words = st.words.map((q, i) => i === k ? nx : q);
      wearAt = y + (syl(st.words[0]) > 3 || segCount(st.words) > 9 ? R.int(50, 150) : R.int(200, 600));
    }
    if (y === tagAt && st.words.length < 2) {
      const topic = SAMEISH[CLASS[f.type]]; const lastP = st.parts[st.parts.length - 1]; const own = st.parts.some(p => p.lang === L.k && SAMEISH[p.concept] === topic) && stillClear(world, st, L, y);
      const gen = L.word(CLASS[f.type], y), body = st.words[0], echo = [body.slice(0, gen.length), body.slice(-gen.length)].some(q => S.wordDist(q, gen) < .3 * gen.length);
      if (!own && !echo && st.parts.length < 5 && segCount(st.words) <= 8 && !(f.near && st.parts.length > 3)) { addTag(world, f, st, L, y); fuseAt = R.chance(FUSE[f.type]) ? y + R.int(110, 380) : 1e9; }
    }
    if (y === world.surveyed && L.writes && !st.spelled) { st.spelled = S.spell(st.words, L.style); log(world, st, L, y, 'survey'); }
  };
  if (st) { L = world.langs[world.ownerAt(owners, startYear)]; since = startYear; plan(startYear); }
  // land may lie empty until the first people reach it
  return { step, get st() { return st; }, old, get L() { return L; } };
}

/* ---------- the whole island ---------- */
function* building(seed, land) { // yields a year now and then
  const R = rng(seed + ':world'); land = land || Land.survey(Land.grow(seed));
  const cast = R.pick(CAST), arrive = [0, R.int(430, 640), R.int(1060, 1290), R.int(1500, 1760)];
  const langs = cast.map((t, k) => makeLanguage(seed, k, t, arrive[k]));
  // landing beaches: four different sides
  const coast = []; for (let i = 0; i < Land.N; i++) if (land.mainSet[i] && land.cd[i] === 0) coast.push(i);
  const cx = Land.W / 2, cy = Land.H / 2, a0 = R.range(0, 6.283); const order = R.shuffle([0, 1.7, 3.2, 4.7]);
  const beach = k => { const a = a0 + order[k] + R.range(-.3, .3); let b = coast[0], bd = -1e9; for (const i of coast) { const [x, y] = Land.xy(i); const d = (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a) - Math.abs(-(x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)) * .8; if (d > bd) { bd = d; b = i; } } return b; };
  const beaches = [0, 1, 2, 3].map(beach);
  const budgets = [1, R.range(.88, .96), R.range(.58, .74), R.range(.2, .32)], pace = [210, 260, 230, 150];
  const when = beaches.map((b, k) => { const w = Land.spread(land, k === 3 ? [b, coast[(coast.indexOf(b) + 40) % coast.length]] : [b], budgets[k], pace[k], R); for (let i = 0; i < w.length; i++) if (w[i] < 1e8) w[i] = Math.round(w[i] + arrive[k] + 4); return w; });
  const world = {
    seed, land, langs, beaches, when, feats: land.feats, surveyed: R.int(1960, 2120), arrive, today: TODAY,
    owners: i => [0, 1, 2, 3].map(k => when[k][i]), ownerAt: (o, y) => { let k = -1; for (let j = 0; j < 4; j++) if (o[j] <= y) k = j; return k; }, holder: (i, y) => { let k = -1; for (let j = 0; j < 4; j++) if (when[j][i] <= y) k = j; return k; },
  };
  land.feats.forEach(f => { f.salt = ''; f.live = null; if (f.near) f.founded = f.type === 'town' ? R.int(60, 900) : f.type === 'village' ? R.int(150, 1550) : R.int(300, 1950); else f.founded = f.rank < 3 ? 0 : R.int(0, 1300); });
  // everyone lives through the same years together, so a town can borrow its river's name as it stood that day
  const runs = land.feats.map(f => { const r = live(world, f, null, 0); return [f, r, RNG]; });
  yield 0;
  for (let y = 0; y <= TODAY; y++) { for (const [f, r, rr] of runs) { RNG = rr; r.step(y); f.live = r.st; } if (y % 120 === 0) yield y; }
  for (const [f, r] of runs) { f.live = r.st; f.old = r.old; f.lang = r.L; }
  finish(world); return world;
}
function build(seed, land) { const g = building(seed, land); let r; do r = g.next(); while (!r.done); return r.value; }

function measure(world, f) {
  const st = f.live; if (!st) return; const first = st.stages[0], last = st.stages[st.stages.length - 1];
  const peak = Math.max(...st.stages.map(s => segCount(s.words))); f.now = last; f.name = S.plain(last.sp); f.sounds = segCount(last.words); f.peak = peak; f.age = TODAY - st.born;
  // how many times it says what it is
  const topic = SAMEISH[CLASS[f.type]]; const seen = new Set(last.sp.flat().map(t => t.m)); // only count a piece if some of its letters survive
  const says = st.parts.filter((p, m) => topic && SAMEISH[p.concept] === topic && p.via == null && seen.has(m)); f.says = says.length; f.saysLangs = new Set(says.map(p => p.lang)).size;
  f.langsIn = [...new Set(st.parts.map(p => p.lang))]; f.letters = f.name.replace(/[^\p{L}]/gu, '').length; f.gap = f.letters - f.sounds;
  f.gloss = st.parts.map(p => gloss(p));
}
const gloss = p => p.yours ? 'your word' : p.concept[0] === '@' ? 'a person' : p.concept;
function finish(world) {
  world.feats.forEach(f => measure(world, f));
  const F = world.feats.filter(f => f.live && !rude(f.name) && f.name.length > 1); world.F = F;
  // remember which places carry another place's name inside them
  F.forEach(f => { f.kin = [...new Set(f.live.parts.filter(p => p.via != null).map(p => p.via))]; f.kin.forEach(id => { const g = world.feats[id]; (g.kids = g.kids || []).push(f.id); }); });
  const top = (arr, fn, n = 4) => arr.map(f => [f, fn(f)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
  world.best = {
    tauto: top(F, f => f.says >= 2 ? f.says * 10 + f.saysLangs * 6 + (f.type === 'hill' || f.type === 'mountain' ? 2 : 0) + (f.live.stages[0].words.length ? 0 : 0) + f.age / 2400 : 0, 6),
    worn: top(F, f => f.peak >= 7 ? (f.peak - f.sounds) + (f.sounds <= 4 ? 2 : 0) + f.age / 5000 : 0, 5),
    heard: top(F, f => f.live.stages.some(s => s.kind === 'mishear') ? 1 + f.age / 2400 + (f.live.heard && !TOPO.includes(f.live.heard) ? 1 : 0) : 0, 5),
    ghosts: top(F, f => { let s = 0; f.kin.forEach(id => { const g = world.feats[id]; if (g.old && g.old.some(o => o.born <= f.live.born && o.died > f.live.born)) s = 2 + f.age / 2400; }); return s; }, 4),
    silent: top(F, f => f.now.frozen && f.gap >= 3 ? f.gap + f.letters / 20 : 0, 4),
    old: top(F, f => f.live.stages[0].lang === 0 ? f.age + (f.rank === 1 ? 60 : 0) : 0, 4),
  };
}

/* a visitor drops a word on the map and history happens to it */
function plant(world, text, cell, year, type) {
  const f = { id: 9000 + Math.floor(cell), type: type || 'village', at: cell, rank: 1, tags: ['old'], near: { }, salt: 'yours:' + text + year, planted: true, text }; const ws = S.hear(text); if (!ws.length) return null;
  const owners = world.owners(cell); let y0 = Math.max(year, owners[0]); const L = world.langs[world.ownerAt(owners, y0)]; const inv = L.inventory(y0); RNG = rng(f.salt);
  const words = ws.map(w => { const r = S.adapt(stress(w, L.mode === 'fin' ? 'fin' : 'init'), inv, 'init'); return r.w; }).filter(w => w.length); if (!words.length) return null;
  const st = { lang: L.k, born: y0, coined: y0, words: [fix(words.flatMap((w, i) => w.map(s => ({ ...s, m: 0, s: i && s.s === 1 ? 2 : s.s }))), 'init')], parts: [{ lang: -1, concept: 'yours', year: y0, yours: true }], spelled: null, yours: true, stages: [] };
  log(world, st, L, y0, 'plant', { text }); const run = live(world, f, st, y0); const rr = RNG; for (let y = y0 + 1; y <= TODAY; y++) { RNG = rr; run.step(y); }
  f.live = run.st; f.old = run.old; f.lang = run.L; measure(world, f); f.kin = []; return f;
}

G.Annals = { build, building, plant, TYPES, CAST, THING, CLASS, SAMEISH, TODAY, gloss, segCount, rude };
})(typeof window !== 'undefined' ? window : globalThis);

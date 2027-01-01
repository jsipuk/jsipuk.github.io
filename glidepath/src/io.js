/* io.js: everything that comes in or goes out. Typed lines, notes, spreadsheets, calendars, backups, and a brief for Claude.
   Reading returns plain items and changes nothing. add() is the only thing that writes to the state. No screen code. */
(GP => {
  const C = GP.core, M = GP.model, { DAY, pad, iso, isoTime, isDay, diff, dow } = C, plus = C.add;
  const lc = s => String(s ?? '').toLowerCase(), words = s => lc(s).match(/[\p{L}\p{N}]+/gu) || [], bag = s => new Set(s.split(' ')), squash = s => String(s ?? '').replace(/\s+/g, ' ').trim(), oops = s => { throw new Error(s); };
  const item = o => ({ type: 'action', title: '', workstream: null, due: null, time: null, mins: null, kind: 'do', who: null, what: null, ptype: null, customer: null, energy: null, ...o });
  const cap = s => s && s.replace(/^\p{Ll}(?=[\p{Ll}'’-]*(?![\p{L}\p{N}]))/u, c => c.toUpperCase());     // leaves iPhone alone

  /* ---------- which project is this about? ---------- */
  const GENERIC = bag('a an and at by for from in into of on or the to with us uk pov poc rfp rfi itt bid tender trial pilot account customer client project bank homes home water rail health care group ltd limited plc inc corp company council trust services solutions systems university college school hospital nhs city county national royal british united general first next new one point review renewal network security data ai safe use loose tasks task');
  const live = S => S ? M.live(S).filter(w => w.type !== 'task').sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : 1) : [], names = (S, w) => words(`${M.customer(S, w)} ${w.short}`);
  const telling = (S, w) => names(S, w).find(x => x.length > 2 && !GENERIC.has(x) && !/^\d+$/.test(x));       // the word that could only mean them
  function match(S, text) {
    const toks = words(text), flat = ` ${toks.join(' ')} `; let best = null, top = 0;
    for (const w of live(S)) {
      const nm = words(w.name); while (nm.length > 2 && GENERIC.has(nm.at(-1))) nm.pop(); let n = 0; const hit = (p, v) => { const i = p ? flat.indexOf(` ${p} `) : -1; if (i >= 0) n = Math.max(n, v - i / 1e4); };
      hit(telling(S, w), 5); if (nm.length > 1) hit(nm.join(' '), 4); for (const p of [M.customer(S, w), w.short].map(words)) if (p.length > 1 || !GENERIC.has(p[0])) hit(p.join(' '), 6); if (n && toks.includes(w.type)) n++; if (n && words(w.name).every(x => toks.includes(x))) n++; if (n > top) { top = n; best = w.id; }
    }
    return best;
  }
  const found = (S, text) => { const id = match(S, text); return id && M.byId(S, id); };
  /* #tidewell, #tide, #tidewell-pov and #POV-TIDEWELL-01 all work. Two projects for one customer: the sooner one wins. */
  function byTag(S, tag) {
    const toks = words(tag), flat = toks.join(''), hits = live(S).filter(w => { const all = [...names(S, w), w.type, ...words(w.id)]; return toks.every(x => all.includes(x)) || flat.length > 2 && all.join('').startsWith(flat); });
    return /^(?:tasks?|loose|admin)$/.test(flat) && S ? 'TASKS' : !/\p{L}/u.test(flat) || hits.length > 1 && toks.every(x => GENERIC.has(x)) ? null : hits[0]?.id || null;
  }
  const tag = (S, w) => { const k = telling(S, w); return k && byTag(S, k) === w.id ? k : lc(w.id); };
  /* Someone who belongs to exactly one live project tells you which project it is. */
  const byPerson = (S, who) => { const f = words(who)[0], hit = live(S).filter(w => [...w.people.map(p => p.name), ...w.waiting_on.map(q => q.who)].some(n => words(n)[0] === f)); return f && hit.length === 1 ? hit[0].id : null; };

  /* ---------- days, as people write them ---------- */
  const L = 'a-z0-9\u00C0-\u024F', MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', WD = 'mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?';
  const EOD = 'eod|cob|end of (?:the )?day|close of play', TH = '(?:st|nd|rd|th)', DAYS = `(?:(${WD}),?\\s+(?:the\\s+)?)?`, NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], num = s => +s || Math.max(1, NUM.indexOf(lc(s)));
  const mon = s => 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(lc(s).slice(0, 3)) / 3 + 1, wd = s => 'sunmontuewedthufrisat'.indexOf(lc(s).slice(0, 3)) / 3, monday = t => plus(t, -((dow(t) + 6) % 7)), eom = (y, m) => iso(new Date(y, m, 0));
  /* No year given: the next time that day comes round, unless it was only just here (typing 3 Jan on the 4th means yesterday). */
  const dm = (d, m, y, t) => { for (let k = 0; k < 5; k++) { const s = `${y ? (y.length === 2 ? '20' + y : y) : +t.slice(0, 4) + k}-${pad(+m)}-${pad(+d)}`; if (isDay(s) && (y || s >= plus(t, -14))) return s; } };
  const DATES = [
    [`today|tonight|this (?:morning|afternoon|evening)|${EOD}`, (g, t) => t], ['tomorrow|tmrw|tmr', (g, t) => plus(t, 1)], ['next week', (g, t) => plus(monday(t), 7)],
    [`a\\s+week\\s+(?:on|from|this)\\s+(${WD})|(${WD})\\s+week(?!\\s*\\d)`, ([a, b], t) => plus(t, (wd(a || b) - dow(t) + 7) % 7 + 7)],
    [`(next\\s+)?(${WD})(\\s+next week)?`, ([nx, w, nw], t) => nx || nw ? plus(monday(t), 7 + (wd(w) + 6) % 7) : plus(t, (wd(w) - dow(t) + 7) % 7)],
    ['(\\d{4})-(\\d{1,2})-(\\d{1,2})', ([y, m, d], t) => dm(d, m, y, t)],
    ['(\\d{1,2})([/.-])(\\d{1,2})(?:[/.-](\\d{4}|\\d{2}))?', ([d, sep, m, y], t) => (y || sep === '/') && d + m !== '247' ? dm(d, m, y, t) : null],
    [`${DAYS}(\\d{1,2})${TH}?(?:\\s*[-–]\\s*\\d{1,2}${TH}?)?\\s*(?:of\\s+)?(${MON})\\.?(?:,?\\s+(\\d{4})|\\s+['’]?(\\d{2})(?=\\s*(?:$|[,;)#]|at\\b|by\\b)))?`, ([w, d, m, y, yy], t) => dm(d, mon(m), y || yy, t)],
    [`${DAYS}(${MON})\\.?\\s+(\\d{1,2})${TH}?(?:\\s*[-–]\\s*\\d{1,2})?(?:,?\\s+(\\d{4}))?(?!\\s*(?:[ap]m|[:.]\\d))`, ([w, m, d, y], t) => dm(d, mon(m), y, t)],
    [`${DAYS}(\\d{1,2})${TH}(?!\\s+(?:party|line|draft|floor|stage|round|time|half|quarter|version|attempt|place)\\b)`, ([w, d], t, set, join, after) => { if (w || join || /^\s*(?:$|[,.;:)#@\d–-]|at\b|with\b)/i.test(after)) for (let k = 0; k < 3; k++) { const s = iso(new Date(t.slice(0, 4), t.slice(5, 7) - 1 + k, 1)).slice(0, 8) + pad(+d); if (isDay(s) && s >= t) return s; } }],
    [`(?:in|within)\\s+(\\d{1,3}|an?|${NUM.slice(1).join('|')})\\s+(working day|day|week|fortnight|month)s?`, ([n, u], t, set) => { u = lc(u); const d = C.parse(t); return u[1] === 'o' && u[0] === 'w' ? C.nextWork(t, set, num(n)) : u === 'month' ? (d.setMonth(d.getMonth() + num(n)), iso(d)) : plus(t, num(n) * { day: 1, week: 7, fortnight: 14 }[u]); }],
    [`end of (next|this|the)?\\s*week|eow|this week`, ([nx], t) => lc(nx) === 'next' ? plus(monday(t), 11) : plus(t, (5 - dow(t) + 7) % 7)],
    [`end of (?:(next|this|the)?\\s*month|(${MON}))|eom`, ([nx, m], t) => { const y = +t.slice(0, 4), s = eom(y, m ? mon(m) : +t.slice(5, 7) + (lc(nx) === 'next')); return s >= t ? s : eom(y + 1, mon(m)); }]
  ].map(([p, f]) => [new RegExp(`(?<![${L}./-])(?<!\\b(?:last|every|each|since|from|after|to)\\s)((?:(?:due|by|before|until|till|ends|on|for|this|deadline|w\\/c|${EOD})\\b:?\\s+)*)(?:the\\s+)?(?:${p})(?:\\s+(?:by\\s+)?(?:morning|afternoon|evening|night|lunchtime|am|pm|${EOD})\\b)?(?![${L}]|['’]s\\b|[-/][${L}])`, 'gi'), f]);
  /* The date to keep is the one with "by" or "due" in front of it, or failing that the first. */
  function findDay(s, t, set) {
    let best = null; for (const [re, fn] of DATES) for (const m of s.matchAll(re)) {
      const d = fn(m.slice(2), t, set, m[1], s.slice(m.index + m[0].length)), c = { d, i: m.index, n: m[0].length, hard: +/due|by|before|till?\b|ends|deadline/i.test(m[1]) };
      if (d && (!best || c.hard > best.hard || c.hard === best.hard && (c.i < best.i || c.i === best.i && c.n > best.n))) best = c;
    }
    return best;
  }

  /* "15-19 Feb", "24 Dec to 2 Jan", "1, 2 and 5 March": every day off in a list, and whatever couldn't be read. */
  function daysOff(text, t = C.today()) {
    const days = new Set(), lost = [], M1 = new RegExp(`\\b(?:${MON})\\b`, 'i'), get = (p, mon) => { const q = M1.test(p) || !/^\D*\d{1,2}(?:st|nd|rd|th)?\s*$/i.test(p) || !mon ? p : `${p} ${mon}`; return findDay(q, t, C.SETTINGS)?.d; };
    for (const line of String(text || '').split(/\n|;/)) { const parts = line.split(/,|\band\b|&/i).map(squash).filter(Boolean); parts.forEach((p, i) => {
      const mon = parts.slice(i).map(x => x.match(M1)?.[0]).find(Boolean), iso2 = /\d{4}-\d/.test(p), [a, b] = iso2 ? p.split(/\s+(?:to|until|till|[-–—])\s+/i) : p.split(/\s*(?:[-–—]|\bto\b|\buntil\b|\btill\b)\s*/i), x = get(a, (b && b.match(M1)?.[0]) || mon); let y = b && get(b, mon || a.match(M1)?.[0]); if (!x || b && !y) { lost.push(p); return; }
      if (y && y < x) y = `${+y.slice(0, 4) + 1}${y.slice(4)}`; for (let d = x, g = 0; d <= (y || x) && g < 60; d = plus(d, 1), g++) days.add(d); }); }
    return { days: [...days].sort(), lost };
  }
  /* ...and back again, with runs of days folded up. */
  const daysText = list => { const out = []; for (const d of list) { const r = out.at(-1); if (r && plus(r[1], 1) === d) r[1] = d; else out.push([d, d]); } return out.map(([a, b]) => a === b ? C.day(a) : `${C.day(a)} to ${C.day(b)}`).join('\n'); };

  /* ---------- times and durations ---------- */
  const NOT = `(?<![${L}.,:/£$€+-])`, BY = '(?:(by|before|until|till|at|from|@|for|around|about)\\s*)?', HM = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*([ap]m)', RANGE = new RegExp(`${NOT}(?:(from|between|at|@)\\s*)?${HM}?\\s*(-|–|to|and|until|till)\\s*${HM}?(?![${L}%]|[-/.:,]\\d)`, 'gi');
  const COUNTED = /\b(?:question|section|page|slide|row|item|lot|week|day|part|step|phase|version|chapter|table|annex|requirement|number|no|q|score|tier|level|line)s?\.?\s*$/i, UNITS = /^\s*(?:m|mins?|minutes?|h|hrs?|hours?|days?|weeks?|months?|people|users|staff|k|x|questions|slides|pages|sites|items|sections|lines)\b/i;
  const TIMES = [`${BY}${HM}(?![${L}])`, `${BY}(\\d{1,2}):(\\d{2})(?![\\d:])`, `(at|@)\\s*(\\d{1,2})[.:]?(\\d{2})?(?:\\s*o['’]?clock)?(?![${L}%]|[:.]\\S)`, `${BY}(?:12\\s+)?(?:noon|midday)\\b`].map(p => new RegExp(NOT + p, 'i'));
  const clock = (h, m, ap) => { const n = +h, i = +(m || 0); return i > 59 || n > 23 || ap && (n > 12 || !n) ? null : (ap ? n % 12 + (/p/i.test(ap) ? 12 : 0) : n > 0 && n < 8 && String(h)[0] !== '0' ? n + 12 : n) * 60 + i; };     // "at 3" means the afternoon
  function findTime(s) {
    for (const m of s.matchAll(RANGE)) {
      const [all, from, h1, m1, a1, sep, h2, m2, a2] = m; if (!(from || m1 || m2 || a1 || a2) && (sep.length > 1 || COUNTED.test(s.slice(0, m.index))) || !a2 && UNITS.test(s.slice(m.index + all.length))) continue;      // "questions 10-11" isn't a time
      let a = clock(h1, m1, a1 || a2), b = clock(h2, m2, a2); if (a == null || b == null) continue; if (a >= b && !a1 && a2 && a >= 720) a -= 720; if (b <= a && !a2) b += 720; if (b > a && b - a <= 600 && b <= 1440) return { i: m.index, n: all.length, at: a, mins: b - a };
    }
    for (const [k, re] of TIMES.entries()) {
      const m = s.match(re), a = m && (k === 3 ? 720 : clock(m[2], m[3], k ? '' : m[4])); if (a == null || k === 2 && m.index && !/^\s*(?:$|[,.;)#]|(?:with|on|for|to|in|re|about|and|then)\b)/i.test(s.slice(m.index + m[0].length))) continue;
      return { i: m.index, n: m[0].length, at: a, hard: /^(?:by|before|unt|till)/i.test(m[1] || '') };
    }
  }
  const LASTS = [['(\\d{1,2}(?:\\.\\d+)?)[\\s-]?(?:h|hrs?|hours?)(?:(\\d{2})|\\s?(?:and\\s)?(\\d{1,2})\\s?(?:m|mins?|minutes?))?', m => m[1] * 60 + +(m[2] || m[3] || 0)], ['(\\d{1,3})[\\s-]?(?:m|mins?|minutes?)', m => +m[1]], ['(?:an?\\s)?hour and a half', () => 90], ['half[\\s-](?:an?\\s)?hour', () => 30], ['(?:an|one)\\shour', () => 60], ['quick(?![\\s-]?(?:start|wins?|reference|guide|add)\\b)', () => 5]]
    .map(([p, f]) => [new RegExp(`${NOT}(?:(?:for|takes?|about|around|~)\\s*)*(?:${p})(?![${L}]|['’]s)`, 'i'), f]);
  const findLength = s => { for (const [re, fn] of LASTS) { const m = s.match(re), n = m && Math.round(fn(m)); if (n > 0 && n <= 600) return { i: m.index, n: m[0].length, mins: n }; } };

  /* ---------- who owes what ---------- */
  const VERBS = bag('add agree answer approve arrange ask book bring build buy call chase check choose circulate clean close collect come complete confirm configure connect create decide deliver deploy do document download draft draw drop email enable escalate explain export fill find finish fix follow forward get give help install introduce investigate invite join look mail make map message move nudge open order organise own pay pick ping plan post prep prepare present print produce provide publish pull push put quote raise read remind reply respond return review rewrite ring run schedule send set share sign sketch sort speak start submit supply talk tell test text tidy track tune update upload validate work write');
  const NOBODY = bag('i we us you it need needs remember want wants try trying have has had got going ready time how where what when why able happy back forgot next today tomorrow listen decision decisions note notes risk risks issue issues question questions updates subject re fyi summary background status topic owner deadline important urgent idea reminder blocker blockers goal link url phone tel address budget scope outcome meeting action actions everyone all todo warning nb pricing');
  const PERSON = "^@?(\\p{Lu}[\\p{L}'’-]*(?:\\s\\p{Lu}[\\p{L}'’-]*)?(?:\\s\\([^)]{1,40}\\))?)", TO_DO = new RegExp(`${PERSON}\\s+(to)\\s+(\\p{L}+)\\b(.*)$`, 'u'), COLON = new RegExp(`${PERSON}\\s*(:|\\s[-–])\\s+(\\p{L}+)?(.*)$`, 'u');
  const OWN = /^(?:(?:i['’]?ll(?! be\b)|i will|i need to|i have to|i must|need to|remember to|don['’]?t forget to|please|me to)\s+|(?:me|to-?\s?do|task)\s*[:–-]\s*)(?=\S)/i;
  const mine = (S, who) => !!S && [S.meta.owner, M.settings(S).signoff, 'me'].some(n => words(n)[0] === words(who)[0]), person = n => { const [f] = words(n); return f && !NOBODY.has(f) && !VERBS.has(f); };
  /* "send the diagram" is owed as "the diagram"; "confirm the date" as "confirming the date", so a chase reads like English. */
  function noun(s) {
    const t = s.replace(/^(?:send|share|provide|give|get(?! back)|deliver|supply|return|forward|upload|submit|bring|circulate)\s+(?:(?:me|us|over|across)\s+)*(?=\S)/i, ''); if (t !== s) return t.replace(/\s+(?:over|across)$/i, '');
    return s.replace(/^\p{L}+/u, v => !VERBS.has(lc(v)) ? v : (/[^e]e$/.test(v) ? lc(v).slice(0, -1) : lc(v) + (/^(?:set|get|run|put|plan|drop)$/i.test(v) ? v.at(-1) : '')) + 'ing');
  }
  function owed(r) {
    const thing = /^(?:the|an?|our|my|their|his|her|that|this|final|updated|latest|signed|approval|feedback|sign-?off|confirmation|access|contract|pricing|budget|quote|po)\b/i.test(r), from = r.match(/^(.+?)\s+(?:from|with)\s+(.+)$/i), who = s => cap(s.replace(/\s+(?:at|from)\s.+$/i, ''));
    if (from && (thing || !/\s(?:for|to|about|re|on)\s/i.test(r))) return [who(from[2].split(/\s+(?:for|to|by|about|re|on|before)\s/i)[0]), from[1]]; if (thing) return [null, r];
    const m = r.match(/^(.+?)\s+(for|to|about|re|on)\s+(.+)$/i) || r.match(/^(.+?)(\s*[:,])\s+(.+)$/); return m ? [who(m[1]), lc(m[2]) === 'to' ? noun(m[3]) : m[3]] : [who(r), null];
  }
  const CHASE = /^(?:chase(?: up)?|nudge|prod|ping|follow[\s-]?up (?:with|on))\s+(.+)$/i, KINDS = [[/^(?:chase|nudge|prod|ping|follow[\s-]?up)\b/i, 'chase'], [/^(?:reply|respond|(?:e-?mail|message|write|get|call|ring)\b.{0,40}\bback\b(?![\s-]?(?:up|log|end|office)))/i, 'reply'], [/^(?:approve|sign[\s-]?off|review and (?:approve|sign))\b/i, 'approve'], [/^(?:decide|choose)\b/i, 'decide']];
  const kindOf = s => (KINDS.find(k => k[0].test(s)) || [0, 'do'])[1];

  /* ---------- new projects ---------- */
  const PTYPE = { rfp: 'rfp', rfi: 'rfp', itt: 'rfp', tender: 'rfp', bid: 'rfp', pov: 'pov', poc: 'pov', trial: 'pov', customer: 'account', account: 'account', client: 'account', project: null }, LABEL = { rfp: 'RFP', pov: 'POV', account: 'Account' };
  const NEW = /^new (rfp|rfi|itt|tender|bid|pov|poc|trial|customer|account|client|project)\b(?!\s+(?:plan|form|deck|onboarding|template|request|manager|team|slides|process|meeting|call)\b)[\s:,–-]*(.*)$/i, FOR = /^(rfp|rfi|itt|tender|pov|poc|trial)\s+((?:for|with|from|at)\s+.+)$/i;
  function project(S, word, rest) {
    const ptype = PTYPE[lc(word)], lead = /^(?:with|for|from|at|called)\s+/i, led = lead.test(rest), label = LABEL[ptype] || ''; let name = rest.replace(lead, ''), about = '', m;
    if ((m = name.match(/^(.+?)(?:\s*[:,]|\s[-–—])\s+(.+)$/))) [, name, about] = m;
    else if ((m = name.match(/^(.+?)\s+(?:for|with|from|about|on)\s+(.+)$/i))) [name, about] = led || /^\p{Lu}/u.test(m[1]) && /^\p{Ll}/u.test(m[2]) ? [m[1], m[2]] : [m[2], m[1]];
    else if (ptype === null && !led) [name, about] = ['', name];
    else if ((m = name.match(/^(\p{Lu}\S*(?:\s(?:(?:of|and|&|the)\s)?[\p{Lu}\d]\S*)*)\s(\p{Ll}.*)$/u))) [, name, about] = m;
    const old = found(S, name), known = old && words(name).every(x => names(S, old).includes(x)) && M.customer(S, old); if (name === lc(name)) name = name.replace(/(?<![\p{L}'’])\p{L}/gu, c => c.toUpperCase());
    return [{ type: 'project', ptype, customer: known || name || null, title: about ? cap(about) + (/RFP|POV/.test(label) && !words(about).includes(ptype) ? ' ' + label : '') : label || 'Project' }, old && old.type === ptype];
  }

  /* ---------- one line, typed in a hurry ---------- */
  const MEET = /\b(?:call|meeting|meet|mtg|sync|review|demo|workshop|catch[\s-]?up|1:1|121|one[\s-]to[\s-]one|stand[\s-]?up|kick[\s-]?off|interview|webinar|briefing|session|training|lunch|coffee|dentist|doctor|appointment|presentation|playback|walkthrough|check-in|chat|talk|speak|present|qbr)\b|\bwith\s+\S/i, BOOK = /^(?:book|schedule|arrange|set up|organise)\s+(?:(?:an?|the)\s+)?/i;
  const REPEAT = new RegExp(`(?<![${L}])(?:on\\s+)?(?:(?:every|each|weekly on)\\s+(?:(${WD})s?|(?:week|working )?day)|daily)(?![${L}-])`, 'i');
  const ends = s => s.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+([,;:!?]|\.(?=\s|$))/g, '$1').replace(/\s+/g, ' ').replace(/^(?:[\s,;:–—-]|\.\s)+|[\s,;:.!?–—-]+$/g, '');
  const loose = /(?:\s|^)(?:by|due|before|until|at|from|for|to|and|the|an?|of|&)$|^(?:on|to|and)\s/i;                 // joining words left behind when a date comes out
  const nextOn = M.nextOn, quick = (text, S, at = new Date()) => one(text, S, at);
  function one(text, S, at, notes) {
    const full = squash(text), t = iso(at), it = item(); let s = full.slice(0, 1000).replace(OWN, ''), cutAny = false, m;
    const cut = (i, n, put = ' ') => { s = squash(s.slice(0, i) + put + s.slice(i + n)).replace(OWN, ''); cutAny = true; }, tidy = x => { let y = ends(x), z; while (cutAny && (z = ends(y.replace(loose, ''))) !== y) y = z; return y; };
    for (m of s.matchAll(/(?<!\S)[#@]([\p{L}\p{N}][\p{L}\p{N}_-]*)/gu)) { const id = byTag(S, m[1]); if (id) { it.workstream = id; cut(m.index, m[0].length); break; } }
    if ((m = s.match(/(?<!\S)(?:#(low|easy)|(low)[ -]energy|#(?:high|deep)|high[ -]energy|deep work)(?!\S)/i))) { it.energy = m[1] || m[2] ? 'low' : 'high'; cut(m.index, m[0].length); }
    if (!it.workstream && (m = s.match(/^([^:]{2,40}?)(?::|\s[-–])\s+(\S.*)$/u))) { const w = found(S, m[1]); if (w && words(m[1]).every(x => GENERIC.has(x) || [...names(S, w), ...words(w.name)].includes(x))) { it.workstream = w.id; s = m[2].replace(OWN, ''); } }      // "Marlowe: send the deck"
    if ((m = s.match(REPEAT))) { it.every = m[1] ? wd(m[1]) : 'd'; cut(m.index, m[0].length); }
    if (NEW.test(s) || FOR.test(s)) { const b = s.match(/\b(?:start(?:s|ing)?|kick(?:s|ing)?[\s-]?off|begin(?:s|ning)?)\s+(?:on\s+|from\s+)?(?=\S)/i), from = b && b.index + b[0].length, d = b && findDay(s.slice(from).split(/[,;]|\b(?:ends?|ending|due|by|until|till|to|and)\b/i)[0], t, C.SETTINGS); if (d && d.i < 2) { it.begin = d.d; cut(b.index, b[0].length + d.i + d.n); } }
    const day = it.every == null && findDay(s, t, S ? M.settings(S) : C.SETTINGS); if (day) cut(day.i, day.n, day.hard && /^\s+(?:\d{1,2}(?:[:.]\d{2}|\s*[ap]m\b)|noon|midday)/i.test(s.slice(day.i + day.n)) ? ' by ' : ' ');
    let tm; if ((m = s.match(/\bin (\d{1,3}|half an|an?) ?(?:m|mins?|minutes?|(h|hrs?|hours?))\b/i))) { const d = new Date(at.getTime() + (/^h/i.test(m[1]) ? .5 : num(m[1])) * (m[2] ? 36e5 : 6e4)); cut(m.index, m[0].length); s += ` at ${isoTime(d).slice(11)}`; }      // "call Jo in 20 mins"
    const len = findLength(s); if (len) { cut(len.i, len.n); it.mins = len.mins; } tm = findTime(s); const bare = tidy(tm ? s.slice(0, tm.i) + ' ' + s.slice(tm.i + tm.n) : s); it.due = day ? day.d : tm ? t : null; if (tm) it.time = C.clockOf(tm.at);
    if (it.every != null) it.due = nextOn(it.every, tm && tm.at > C.minsOf(at) || !tm ? t : plus(t, 1), S ? M.settings(S) : C.SETTINGS);
    const done = o => {
      Object.assign(it, o); it.title = cap(it.title) || cap(ends(full)) || full || 'Untitled'; if (it.type !== 'project') it.workstream = it.workstream || match(S, s) || byPerson(S, it.who);
      if (it.title.length > 120) { const x = it.title.slice(0, 117), k = x.lastIndexOf(' '); it.title = (k > 60 ? x.slice(0, k) : x).replace(/[\uD800-\uDBFF]$/, '') + '…'; it.detail = full; } return it;      // nothing typed is ever lost
    };
    const owe = (who, what) => done({ type: 'followup', title: bare, who: who && who.slice(0, 80), what: what && ends(what).slice(0, 200) || null }), job = x => { const title = cap(tidy(x)), c = title.match(CHASE), [who, what] = c ? owed(c[1]) : [null, null]; return done({ title, kind: kindOf(title), who, what }); };
    /* A project that has just turned up. */
    if ((m = bare.match(NEW))) return done({ ...project(S, m[1], m[2])[0], workstream: null }); if (!tm && (m = bare.match(FOR))) { const [p, old] = project(S, m[1], m[2]); if (!old) return done({ ...p, workstream: null }); }
    /* Something somebody else owes you. */
    if ((m = bare.match(/^(?:i['’]?m |i am |still )*(?:wait(?:ing)? (?:on|for)|awaiting|chasing)\s+(.+)$/i))) return owe(...owed(m[1]));
    if ((m = bare.match(/^([\p{L}'’.-]+(?: [\p{L}'’.-]+){0,2}?) (?:still )?(?:owes|promised|is (?:sending|getting|giving)|will send)\s+(?:(?:me|us)\s+)?(.+)$/iu)) && person(m[1]) && !mine(S, m[1])) return owe(cap(m[1]), m[2]);
    for (const re of notes ? [TO_DO, COLON] : [TO_DO]) if ((m = bare.match(re)) && (m[2] === ':' || VERBS.has(lc(m[3]))) && (mine(S, m[1]) || person(m[1]))) return mine(S, m[1]) ? job(s.slice(s.indexOf(m[2].trim(), m[1].length) + m[2].trim().length)) : owe(m[1], noun(((m[3] || '') + m[4]).replace(/^to\s+/i, '')));
    /* A meeting, or a job with a time on it. "Book a call with Jo Tue 2pm" has already said when the call is. */
    const verb = lc(bare.match(/^\p{L}+/u)?.[0]), booked = BOOK.test(bare) && MEET.test(bare), doing = VERBS.has(verb) && !booked && !/^(?:call|talk|speak|join|present)$/.test(verb) && !/^review(?:$|\s+(?:call|meeting|session)\b|.*\bwith\s)/i.test(bare);
    if (tm && (tm.mins || !tm.hard && !day?.hard && !doing && MEET.test(bare))) { it.mins = tm.mins || it.mins || 30; if (!day && it.every == null && tm.at + it.mins <= C.minsOf(at)) it.due = plus(t, 1); return done({ type: 'meeting', title: booked ? bare.replace(BOOK, '') : bare }); }      // "call at 9" typed at ten means tomorrow
    return job(s);
  }

  /* ---------- a brain dump or meeting notes, one thing a line ---------- */
  function lines(text, S, at = new Date()) {
    const out = []; let ws = null, depth = 9;
    for (const raw of String(text ?? '').slice(0, 2e5).split(/\r\n?|\n/).slice(0, 2000)) {
      let s = raw.replace(/\*\*|__|`/g, '').trim(), p; if (!/[\p{L}\p{N}\p{S}]/u.test(s) || /^(?:[-*•+]\s*)?\[x\]/i.test(s)) continue; const h = s.match(/^(#{1,6})\s+(.+)$/);
      do { p = s; s = s.replace(/^(?:[-*•·‣◦▪●○>+–—]\s+|[•●▪]|\(?\d{1,3}[.)]\s+|[a-z]\)\s+|\[ ?\]\s*|(?:to-?\s?do|action(?: item| point)?|ap|task)\s*\d{0,2}\s*[:–-]\s+)/i, ''); } while (s !== p);
      if (h || /:$/.test(s)) { const d = h ? h[1].length : 7, id = match(S, h ? h[2] : s); if (id) { ws = id; depth = d; } else if (d <= depth && !/\b(?:actions?|next steps?|notes?|to ?dos?|follow[\s-]?ups?|tasks?|decisions?|discussion|summary)\b/i.test(s)) ws = null; continue; }
      if (!s || /^(?:attendees|present|apologies|location|date|time|agenda|when|where)\s*:/i.test(s)) continue; const it = one(s, S, at, true); if (it.type !== 'project') it.workstream = it.workstream || ws; out.push(it);
    }
    return out;
  }

  /* ---------- spreadsheets ---------- */
  function table(text) {
    const s = String(text ?? '').replace(/^\uFEFF/, ''), head = s.slice(0, 5000).replace(/"[^"]*"/g, '').split(/[\r\n]+/).find(l => l.trim()) || '', sep = ['\t', ';', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0], rows = []; let row = [], cell = '', quoted = false;
    const end = () => { row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; };
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; i++; } else quoted = false; } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; end(); } else cell += c; }
    end(); return rows;
  }
  /* Header names, most telling first. */
  const HEAD = Object.entries({ title: 'task,task name,task title,title,subject,action,actions,action item,summary,activity,to do,todo,item,deliverable,what,name', deal: 'opportunity name,opportunity,deal name,deal', customer: 'customer,customer name,account,account name,client,client name,company,company name', project: 'project,project name,workstream,bucket name', due: 'due,due date,deadline,close date,target date,due by,submission date,finish', completed: 'completed date,date completed,completed,resolved', status: 'status,state,stage,progress,done,complete,% complete', effort: 'effort,estimate,mins,minutes,duration,hours,hrs', owner: 'owner,assignee,assigned to,who,responsible,opportunity owner', start: 'start date,start', startTime: 'start time', end: 'end date,end', endTime: 'end time', allDay: 'all day event', type: 'type,opportunity type,kind', notes: 'notes,description,comments,comment,details,next step' }).map(([k, v]) => [k, v.split(',')]);
  const plain = h => lc(h).replace(/[^a-z0-9%]+/g, ' ').trim(), cell = v => typeof v === 'number' ? v : String(v ?? '').trim().replace(/^'(?=[=+\-@])/, '');
  function heads(row) { const hs = row.map(plain), col = {}; for (const [k, list] of HEAD) for (const a of list) { const i = hs.findIndex((h, j) => (h === a || k === 'effort' && h.startsWith(a + ' ')) && !Object.values(col).includes(j)); if (i >= 0) { col[k] = i; break; } } return col; }
  const cellTime = v => { if (typeof v === 'number') return C.clockOf(Math.round(v % 1 * 1440) % 1440); const m = String(v ?? '').match(/(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap]m)?/i), n = m && clock(m[3] ? m[1] : pad(m[1]), m[2], m[3]); return n == null ? null : C.clockOf(n); };
  function cellDay(v, t, us) {
    if (/^\d{5}(?:\.\d+)?$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30 + Math.floor(v))); return { d: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, t: v % 1 ? cellTime(+v) : null }; }        // Excel counts days from 1900
    let s = String(v ?? '').slice(0, 60).replace(/^(\d{4}-\d\d-\d\d)T/, '$1 ').replace(/(\d)-(\p{L}{3,9})-(\d)/u, '$1 $2 $3'); if (us) s = s.replace(/^(\d+)\/(\d+)(?=\/)/, '$2/$1'); const f = findDay(s, t, C.SETTINGS); if (!f) return null;
    if (diff(t, f.d) > 300 && /^\D*\d+\D*$/.test(s)) f.d = dm(f.d.slice(8), f.d.slice(5, 7), `${f.d.slice(0, 4) - 1}`, t) || f.d; return { d: f.d, t: cellTime(s.slice(f.i + f.n)) };       // "3 Jan" in a sheet is late, not a year off
  }
  function fromRows(rows, S, at = new Date()) {
    const t = iso(at), full = r => r.filter(v => cell(v) !== ''), items = [], columns = {}; rows = rows.filter(r => full(r).length); let h = -1, col = {};
    for (const [i, r] of rows.slice(0, 8).entries()) { const c = heads(r), n = Object.keys(c).length; if (n > Object.keys(col).length && (n > 1 || full(r).length === 1)) { col = c; h = i; } } for (const k in col) columns[k] = squash(rows[h][col[k]]);
    const body = rows.slice(h + 1, h + 2001), has = k => k in col; let skipped = Math.max(0, rows.length - h - 2001);
    if (h < 0) { const i = Math.max(0, (rows[0] || []).findIndex((v, k) => body.some(r => /\p{L}{2}/u.test(r[k]) && !cellDay(cell(r[k]), t)))); for (const r of body) { if (cell(r[i]) === '') { skipped++; continue; } const it = one(r[i], S, at); it.due = it.due || r.filter((x, k) => k !== i).map(x => cellDay(cell(x), t)).find(Boolean)?.d || null; items.push({ ...it, status: 'open' }); } return { kind: 'tasks', items, columns, skipped }; }
    if (!has('title') && !has('deal') && !has('customer') && has('notes')) { col.title = col.notes; columns.title = columns.notes; delete col.notes; delete columns.notes; }
    const kind = has('start') && !has('due') && !has('status') && (has('startTime') || has('end')) ? 'meetings' : (has('customer') || has('deal')) && has('due') && !has('title') ? 'projects' : 'tasks', slash = (r, i) => r.some(v => +(String(v).match(/^(\d{1,2})\/(\d{1,2})\/\d/) || [])[i] > 12), us = body.some(r => slash(r, 2)) && !body.some(r => slash(r, 1));       // one 1/25/2027 and it's an American sheet
    for (const r of body) {
      const g = k => has(k) ? cell(r[col[k]]) : '', str = k => squash(g(k)), day = k => cellDay(g(k), t, us), detail = String(g('notes')).replace(/\r\n?/g, '\n').slice(0, 2000), who = str('customer'), state = lc(str('status')), title = (str('title') || str('deal')).slice(0, 300), skip = () => { skipped++; };
      if (kind === 'meetings') {
        const a = day('start'), b = day('end') || a, t1 = a && (has('startTime') ? cellTime(g('startTime')) : a.t), t2 = b && (has('endTime') ? cellTime(g('endTime')) : b.t); if (!t1 || !title || /^(?:true|yes)$/i.test(str('allDay')) || /^cancell?ed\b/i.test(title)) { skip(); continue; }
        const m = t2 ? diff(a.d, b.d) * 1440 + C.hm(t2) - C.hm(t1) : 30; items.push(item({ type: 'meeting', title, workstream: match(S, title), due: a.d, time: t1, start: `${a.d}T${t1}`, mins: m > 0 ? m : 30, detail })); continue;
      }
      if (kind === 'projects') {
        if (!(has('customer') ? who : title) || /^(?:grand )?total/i.test(who) || /^(?:closed|won|lost)|(?:won|lost)$/.test(state)) { skip(); continue; } const hint = words(`${str('type')} ${title}`).map(x => PTYPE[x]).find(x => x && x !== 'account'), ptype = hint || 'account', nm = who && lc(title).startsWith(lc(who)) ? ends(title.slice(who.length)) : title;
        items.push(item({ type: 'project', ptype, customer: who || null, title: cap(nm) || LABEL[ptype], due: day('due')?.d || null, detail, status: 'open' })); continue;
      }
      if (!title || /^(?:cancel|drop|defer|won.?t|abandon)/.test(state)) { skip(); continue; }
      const e = g('effort'), head = plain(columns.effort), mins = +e > 0 ? Math.round(e * (/hour|hrs/.test(head) ? 60 : /day/.test(head) ? 450 : 1)) : /^\d{1,2}:\d\d/.test(e) ? C.hm(e) : findLength(String(e))?.mins ?? null, ended = day('completed')?.d || null, done = !!ended || /^(?:done|complete|closed|resolved|finished|yes|true|x|✓|100%?|1$)/.test(state) || /^(?:yes|true|x|✓)$/i.test(str('completed'));
      const ws = match(S, `${who} ${str('project')} ${str('deal')}`) || match(S, title), from = !ws && [who, str('project')].filter(x => x && x !== 'Loose tasks').join(', '), sort = lc(str('type')), c = title.match(CHASE), [w, what] = c ? owed(c[1]) : [str('owner') || null, null], theirs = !c && !done && w && S && M.settings(S).signoff && !mine(S, w);      // only if we know your name
      items.push(item({ type: theirs ? 'followup' : 'action', title: cap(title), workstream: ws, due: day('due')?.d || null, mins, effort_mins: mins, kind: KINDS.some(k => k[1] === sort) ? sort : kindOf(title), who: w, what: theirs ? noun(title) : what, customer: who || null, detail: [detail, from && `From: ${from}`].filter(Boolean).join('\n'), status: done ? 'done' : 'open', completed: ended }));
    }
    return { kind, items, columns, skipped };
  }
  /* An .xlsx is a zip of XML. Read the index at the end, unpack what's needed, and pick the cells out. */
  async function xlsx(buf, word) {
    const u = new Uint8Array(buf), v = new DataView(u.buffer, u.byteOffset, u.byteLength), bad = 'That file is damaged, so save it again as .xlsx or .csv and try once more.', files = new Map(), dec = new TextDecoder(); if (u[0] === 0xD0 && u[1] === 0xCF) oops('That’s an older or password-protected Excel file, so save it as a normal .xlsx or .csv and try again.');
    if (u.length < 22 || u[0] !== 0x50 || u[1] !== 0x4B) oops('That isn’t a spreadsheet I can read, so save it as .xlsx or .csv and try again.'); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) oops(bad);
    const get = async name => {
      const p = files.get(name); if (p == null) return ''; if (v.getUint32(p + 24, true) > 8e7) oops('That spreadsheet is too big for me, so copy the part you need into a new one.'); const f = v.getUint32(p + 42, true), o = f + 30 + v.getUint16(f + 26, true) + v.getUint16(f + 28, true), raw = u.subarray(o, o + v.getUint32(p + 20, true));
      return v.getUint16(p + 10, true) ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : dec.decode(raw);
    };
    const attr = (s, k) => (s.match(new RegExp(`(?:^|[\\s:])${k}="([^"]*)"`)) || [])[1] || '', un = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h || d ? String.fromCodePoint(Math.min(0x10FFFF, parseInt(h || d, h ? 16 : 10))) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[n] ?? m).replace(/_x000D_/g, '');
    const all = (s, t) => [...s.matchAll(new RegExp(`<(?:\\w+:)?${t}(?=[\\s/>])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${t}>)`, 'g'))].map(m => [m[1], m[2] || '']), text = s => un(all(s, 't').map(x => x[1]).join(''));
    try {
      for (let p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); n-- > 0 && v.getUint32(p, true) === 0x02014b50;) { const nl = v.getUint16(p + 28, true); files.set(dec.decode(u.subarray(p + 46, p + 46 + nl)), p); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
      if (word) return all((await get('word/document.xml')).replace(/<w:(?:br|cr)(?:\s[^>]*)?\/>/g, '<w:t>\n</w:t>').replace(/<w:tab\/>/g, '<w:t>   </w:t>'), 'p').map(x => text(x[1])).join('\n');      // a Word file: just its words, a line for each paragraph
      const rels = new Map(all(await get('xl/_rels/workbook.xml.rels'), 'Relationship').map(([a]) => [attr(a, 'Id'), attr(a, 'Target')])), shared = all((await get('xl/sharedStrings.xml')).replace(/<rPh\b[\s\S]*?<\/rPh>/g, ''), 'si').map(x => text(x[1]));
      for (const [a] of all(await get('xl/workbook.xml'), 'sheet')) {
        const to = rels.get(attr(a, 'id')) || '', rows = all(await get(to[0] === '/' ? to.slice(1) : 'xl/' + to), 'row').map(([, r]) => {
          const out = []; for (const [ca, c] of all(r, 'c')) { const ref = attr(ca, 'r').match(/^[A-Z]+/), i = ref ? [...ref[0]].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1 : out.length, type = attr(ca, 't'), val = all(c, 'v')[0]?.[1] ?? ''; if (i > 500) continue; while (out.length < i) out.push(''); out[i] = type === 's' ? shared[+val] ?? '' : type === 'inlineStr' ? text(c) : type === 'b' ? (val === '1' ? 'TRUE' : 'FALSE') : type === 'e' || val === '' ? '' : type && type !== 'n' ? un(val) : +val; } return out;
        }).filter(r => r.some(x => x !== '')); if (rows.length) return rows;
      }
    } catch (x) { oops(/too big/.test(x.message) ? x.message : bad); }
    return oops('I can’t find any rows in that spreadsheet, so paste the cells in instead.');
  }

  /* ---------- calendars ---------- */
  const WIN = new Map('GMT=Europe/London,Greenwich=Atlantic/Reykjavik,W. Europe=Europe/Berlin,Romance=Europe/Paris,Central Europe=Europe/Budapest,Central European=Europe/Warsaw,FLE=Europe/Kiev,GTB=Europe/Bucharest,Turkey=Europe/Istanbul,Israel=Asia/Jerusalem,Arabian=Asia/Dubai,India=Asia/Kolkata,Singapore=Asia/Singapore,China=Asia/Shanghai,Tokyo=Asia/Tokyo,AUS Eastern=Australia/Sydney,South Africa=Africa/Johannesburg,Eastern=America/New_York,Central=America/Chicago,Mountain=America/Denver,Pacific=America/Los_Angeles'.split(',').map(x => x.split('='))), clocks = new Map();
  /* A zone's name becomes a clock that reads it, or null, which means "this computer's time". */
  function zone(id) {
    if (!id) return null; if (clocks.size > 500) clocks.clear(); if (!clocks.has(id)) { let z = null; for (const tz of [WIN.get(id.replace(' Standard Time', '')), /London/.test(id) && 'Europe/London', id, id.split('/').slice(-2).join('/')]) if (tz && !z) try { z = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); } catch {} clocks.set(id, z); } return clocks.get(id);
  }
  const reads = (z, t) => { const p = {}; for (const x of z.formatToParts(t)) p[x.type] = +x.value; return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  /* Wall-clock times are held as if they were UTC; this finds the true moment. */
  const moment = ({ w, tz, z }) => { if (z) return w; const c = zone(tz), d = new Date(w); if (!c) return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()).getTime(); const u = 2 * w - reads(c, w); return w + u - reads(c, u); };
  function stamp(v, params = '') { const m = String(v).trim().match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(?:\d\d)?(Z)?)?$/); return m && isDay(`${m[1]}-${m[2]}-${m[3]}`) && !(m[4] > 23 || m[5] > 59) ? { w: Date.UTC(m[1], m[2] - 1, m[3], m[4] || 0, m[5] || 0), day: !m[4], z: !!m[6], tz: (params.match(/;TZID="?([^";:]*)/i) || [])[1] } : null; }
  const wk = d => ((d + 4) % 7 + 7) % 7, CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], up = (a, b) => a - b;
  /* Every wall-clock start a rule gives between two moments, working in whole days. It jumps near the window when it can, and always gives up in the end. */
  function repeats(w0, rule, lo, hi) {
    const r = Object.fromEntries(rule.toUpperCase().split(';').map(x => x.split('='))), list = k => (r[k] || '').split(',').filter(Boolean), F = r.FREQ === 'YEARLY' ? 'MONTHLY' : r.FREQ, size = { DAILY: 1, WEEKLY: 7, MONTHLY: 31 }[F], every = Math.min(999, Math.max(1, parseInt(r.INTERVAL) || 1)) * (r.FREQ === 'YEARLY' ? 12 : 1), count = +r.COUNT || 0, out = []; if (!size) return [w0];
    const d0 = Math.floor(w0 / DAY), tod = w0 - d0 * DAY, base = new Date(w0), by = list('BYDAY').map(x => x.match(/^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/)).filter(Boolean).map(m => ({ n: +m[1] || 0, d: CODES.indexOf(m[2]) })), dates = list('BYMONTHDAY').map(Number), pos = list('BYSETPOS').map(Number), ok = d => !by.length || by.some(b => b.d === wk(d)), first = Math.max(0, CODES.indexOf(r.WKST || 'MO')), nth = (a, n) => a.at(n > 0 ? n - 1 : n);
    const period = k => {
      if (F === 'DAILY') return [d0 + k * every, [d0 + k * every].filter(ok)]; if (F === 'WEEKLY') { const s = d0 - (wk(d0) - first + 7) % 7 + k * 7 * every; return [s, (by.length ? by.map(b => b.d) : [wk(d0)]).map(x => s + (x - first + 7) % 7)]; }
      const at = i => Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + k * every + i, 1) / DAY, s = at(0), month = Array.from({ length: at(1) - s || 0 }, (x, i) => s + i); if (dates.length) return [s, dates.map(x => nth(month, x)).filter(d => d && ok(d))];
      const days = by.length ? by.flatMap(b => { const m = month.filter(d => wk(d) === b.d); return b.n ? [nth(m, b.n)] : m; }).filter(Boolean).sort(up) : month.slice(base.getUTCDate() - 1, base.getUTCDate()); return [s, pos.length ? pos.map(p => nth(days, p)).filter(Boolean) : days];
    };
    for (let g = 0, seen = 0, k = count ? 0 : Math.max(0, Math.floor((lo / DAY - d0) / size / every) - 2); g < 5000; g++, k++) { const [s, days] = period(k); if (!(s * DAY <= hi)) break; for (const d of [...new Set(days)].sort(up)) { if (d < d0) continue; if (count && ++seen > count) return out; const w = d * DAY + tod; if (w >= lo && w <= hi) out.push(w); } }
    return out;
  }
  function ics(text, { from = C.today(), to = plus(from, 90) } = {}) {
    const evs = [], stack = [], un = s => s.replace(/\\([\\;,nN])/g, (m, c) => /n/i.test(c) ? '\n' : c), out = new Map(), lo = DAY * (diff('1970-01-01', from) - 2), hi = DAY * (diff('1970-01-01', to) + 2); let ev = null;
    for (const line of String(text ?? '').replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').split(/\r\n?|\n/)) {
      const m = line.match(/^([A-Za-z0-9-]+)((?:;[^=;:]+=(?:"[^"]*"|[^";:])*)*):(.*)$/); if (!m) continue; const k = m[1].toUpperCase(), p = m[2], v = m[3];
      if (k === 'BEGIN') { stack.push(lc(v).trim()); if (stack.at(-1) === 'vevent') ev = { ex: [] }; } else if (k === 'END') { if (stack.pop() === 'vevent' && ev?.s) evs.push(ev); } else if (!ev || stack.at(-1) !== 'vevent') continue;
      else if (k === 'DTSTART') ev.s = stamp(v, p); else if (k === 'DTEND') ev.e = stamp(v, p); else if (k === 'RECURRENCE-ID') ev.was = stamp(v, p); else if (k === 'EXDATE') ev.ex.push(...v.split(',').map(x => stamp(x, p)).filter(Boolean)); else if (k === 'RRULE') ev.rule = v; else if (k === 'UID') ev.uid = v.trim();
      else if (k === 'DURATION') { const d = v.match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/) || []; ev.mins = (+d[1] || 0) * 10080 + (+d[2] || 0) * 1440 + (+d[3] || 0) * 60 + (+d[4] || 0); } else if (k === 'SUMMARY') ev.title = squash(un(v)); else if (k === 'LOCATION') ev.where = squash(un(v)); else if (k === 'DESCRIPTION') ev.notes = un(v).replace(/_{20,}[\s\S]*/, '').trim();      // drops the Teams joining block
      else if (k === 'STATUS' && /CANCELL?ED/i.test(v) || k === 'X-MICROSOFT-CDO-ALLDAYEVENT' && /TRUE/i.test(v)) ev.off = true;
    }
    const key = (uid, x) => `${uid}|${x.day ? 'd' + x.w : moment(x)}`, gone = new Set(evs.filter(e => e.was).map(e => key(e.uid, e.was)));      // occurrences that were moved or cancelled on their own
    for (const e of evs) {
      if (e.off || e.s.day || /^cancell?ed\s*:/i.test(e.title)) continue; const mins = Math.round(e.e ? (moment(e.e) - moment(e.s)) / 6e4 : e.mins || 0), ex = new Set(e.ex.map(x => key('', x))), until = e.rule && stamp((e.rule.match(/UNTIL=([^;]+)/i) || [])[1]); if (mins >= 1440) continue;
      for (const w of e.rule && !e.was ? repeats(e.s.w, e.rule, lo, hi) : [e.s.w]) {
        const x = { ...e.s, w }, at = moment(x), day = { day: true, w: Math.floor(w / DAY) * DAY }, start = isoTime(new Date(at)), d = start.slice(0, 10), title = (e.title || 'Untitled meeting').slice(0, 200);
        if (d < from || d > to || until && (until.z ? at > until.w : w > until.w + (until.day ? DAY - 1 : 0)) || [x, day].some(y => ex.has(key('', y)) || !e.was && gone.has(key(e.uid, y)))) continue;
        out.set(start + title, { title, start, mins: mins > 0 ? mins : 30, notes: [!/teams meeting/i.test(e.where) && e.where, e.notes].filter(Boolean).join('\n').slice(0, 600), uid: e.uid ? e.uid + (e.was ? '@' + moment(e.was) : e.rule ? '@' + at : '') : '' });
      }
    }
    return [...out.values()].sort((a, b) => a.start < b.start ? -1 : 1);
  }

  /* ---------- a file or a paste, whatever it turns out to be ---------- */
  const some = r => r.items.length ? r : oops(`I couldn’t find any ${r.kind === 'notes' ? 'tasks' : r.kind} in that.`), asNotes = (s, S, at) => some({ kind: 'notes', items: lines(s, S, at) }), asTable = (s, S, at) => some(fromRows(table(s), S, at));
  /* A transcript gives up its next steps. Anything else with words in is read as notes. */
  function asTalk(s, S, at) { const R = GP.reader, T = R.turns(s), me = GP.links?.me() || ''; if (T.length < 3 || new Set(T.map(t => t.who)).size < 2) return readText(s, S, at); const r = R.talk(T, { me, S, at }); return r.found.length ? { kind: 'notes', items: lines(R.lines(r.found.filter(f => f.kind !== 'agreed')), S, at), note: `From a conversation between ${r.people.slice(0, 5).join(', ')}. To be sure what’s yours, open the meeting and use the transcript there.` } : oops('That’s a transcript, but I couldn’t hear any clear next steps in it.'); }
  function asState(s) { let j; try { j = JSON.parse(s.replace(/^\s*```\w*|```\s*$/g, '')); } catch { oops('That looks like a backup with part of it missing, so export it again and use the whole file.'); } return Array.isArray(j?.workstreams) && Array.isArray(j.actions) ? { kind: 'state', state: j } : oops('That isn’t a Glidepath or Command Deck backup, so I’ve left everything as it was.'); }
  function asMeetings(s, S, at) { const from = iso(at), to = plus(from, 90), items = ics(s, { from, to }).map(({ notes, ...e }) => item({ type: 'meeting', ...e, workstream: match(S, e.title), due: e.start.slice(0, 10), time: e.start.slice(11), detail: notes })); return items.length ? { kind: 'meetings', items, note: `Meetings from today to ${C.day(to)}.` } : oops('That calendar has no meetings in the next three months.'); }
  function readText(text, S, at = new Date()) {
    const s = String(text ?? '').replace(/^\uFEFF/, ''), ls = s.split(/[\r\n]+/).filter(l => l.trim()); if (!ls.length) oops('There’s nothing in there to add.'); if (/^\s*(?:```\w*\s*)?\{/.test(s)) return asState(s); if (/^\s*BEGIN:VCALENDAR/im.test(s)) return asMeetings(s, S, at);
    return (ls.filter(l => /\S\t+\S/.test(l)).length > ls.length * .6 || table(s.slice(0, 5000)).slice(0, 8).some(r => Object.keys(heads(r)).length > 1) ? asTable : asNotes)(s, S, at);
  }
  async function read(file, S, at = new Date()) {
    const ext = lc((String(file.name).match(/\.(\w+)$/) || [])[1]); let s = typeof file.text === 'string' ? file.text : null; if (file.size > 2e7) oops('That file is over 20 MB, so cut it down and try again.');
    if (s == null) {
      const u = new Uint8Array(file.buffer || await file.arrayBuffer()), zip = u[0] === 0x50 && u[1] === 0x4B; if (ext === 'docx' && zip) return asTalk(await xlsx(u, true), S, at); if (/^(?:pdf|docx?|pptx?|msg|zip|png|jpe?g|gif|heic)$/.test(ext)) oops('I can only read .xlsx, .csv, .ics, .docx, .vtt, .json, .md and .txt files, so copy the words out of that one and paste them in.'); if (zip || /^xls/.test(ext)) return some(fromRows(await xlsx(u), S, at));
      try { s = new TextDecoder(u[0] === 0xFF ? 'utf-16le' : 'utf-8', { fatal: true }).decode(u); } catch { s = new TextDecoder('windows-1252').decode(u); }       // Excel still saves the old way
    }
    if (/^(?:vtt|srt)$/.test(ext)) return asTalk(s, S, at); const as = { json: asState, ics: asMeetings, csv: asTable, tsv: asTable, md: asNotes }[ext]; return as && s.trim() ? as(s, S, at) : readText(s, S, at);
  }

  /* ---------- putting it in ---------- */
  function add(S, items, { workstream = null } = {}) {
    const t = C.today(), n = { actions: 0, followups: 0, meetings: 0, projects: 0, duplicates: 0, moved: 0 }, same = (...a) => a.map(x => words(x).join(' ') || lc(x)).join('|'), book = M.ext(S).meetings, ids = p => M.ext(S).sample ? (k => () => `${p}-${k++}`)(+M.nextId(S, p).split('-')[1]) : () => M.nextId(S, p);
    for (const i of items) if (i.type === 'project') {
      const type = i.ptype || 'account', name = i.title || LABEL[type]; if (M.live(S).some(w => w.type === type && same(w.name, M.ext(S).customers[w.id]) === same(name, i.customer))) { n.duplicates++; continue; }
      const w = M.seed(S, { type, name, customer: i.customer, deadline: i.due, start: i.begin || (i.due && i.due < t ? i.due : t) }, t); if (i.detail) w.summary = i.detail.slice(0, 400); n.projects++;
    }
    if (!M.byId(S, 'TASKS')) S.workstreams.push(M.workstream({ id: 'TASKS', short: 'Loose tasks', name: 'Loose tasks', type: 'task' })); const A = ids('A'), W = ids('W'), E = ids('E'), seen = new Set([...book.map(e => e.start.slice(0, 16) + lc(e.title)), ...S.workstreams.flatMap(w => w.waiting_on.map(q => same(w.id, q.who, q.what))), ...S.actions.filter(a => a.status !== 'dropped').flatMap(a => [same(a.workstream, a.title) + a.status, same(a.workstream, a.title) + 'done'])]);
    for (const i of items) {
      const w = M.byId(S, i.workstream) || M.byId(S, workstream) || M.byId(S, 'TASKS'), who = i.who || 'Someone', what = i.what || 'a reply', start = i.start || `${i.due || t}T${i.time || '09:00'}`, done = i.status === 'done'; if (i.type === 'project') continue;
      const old = i.uid && book.find(e => e.uid === i.uid); if (old) { if (old.start === start && old.title === i.title && old.mins === (i.mins || 30)) n.duplicates++; else { Object.assign(old, { start, title: i.title, mins: i.mins || 30, done: start.slice(0, 10) < t }); n.moved++; } continue; }       // the calendar moved it, so move it here
      const k = i.type === 'meeting' ? start + lc(i.title) : i.type === 'followup' ? same(w.id, who, what) : same(w.id, i.title.slice(0, 120)) + (done ? 'done' : 'open'); if (seen.has(k)) { n.duplicates++; if (i.uid) { const e = book.find(e => e.start + lc(e.title) === k); if (e) e.uid = i.uid; } continue; } seen.add(k); n[i.type + 's']++;
      if (i.type === 'followup') w.waiting_on.push({ id: W(), who, what, asked: t, due: i.due || null, channel: 'email', blocks: null, chase_ready: false, last_chased: null });
      else if (i.type === 'meeting') for (let d = start.slice(0, 10), g = i.every == null ? 1 : i.every === 'd' ? 20 : 12; g > 0; g--, d = g && nextOn(i.every, plus(d, 1), M.settings(S))) book.push({ id: E(), title: i.title, start: d + start.slice(10), mins: i.mins || 30, workstream: w.id === 'TASKS' ? null : w.id, notes: i.detail || i.notes || '', done: d < t, ...(i.uid ? { uid: i.uid } : {}) });
      else { const at = done && ([i.completed, i.due].find(d => d && d <= t) || t); S.actions.push(M.action({ ...i, id: A(), workstream: w.id, effort_mins: i.effort_mins || i.mins, completed: at, created: at || t }, t)); if (i.every != null) M.ext(S).repeat[S.actions.at(-1).id] = i.every; }
    }
    return n;
  }

  /* ---------- getting it out ---------- */
  function toCsv(S) {
    const q = v => { const s = String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'"); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };      // a cell can't start a formula
    return '\uFEFF' + [['Task', 'Project', 'Customer', 'Status', 'Due date', 'Effort (mins)', 'Kind', 'Created', 'Completed date', 'Notes', 'ID'], ...S.actions.filter(a => a.status !== 'dropped').map(a => { const w = M.byId(S, a.workstream); return [a.title, w?.name, w && M.customer(S, w), a.status === 'done' ? 'Done' : 'Open', a.due, a.effort_mins, a.kind, a.created, a.completed, a.detail, a.id]; })].map(r => r.map(q).join(',') + '\r\n').join('');
  }
  function toIcs(S) {
    const e = s => String(s ?? '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n|\r/g, '\\n'), z = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`, out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Glidepath//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Glidepath'];
    const ev = (id, title, when, notes) => out.push('BEGIN:VEVENT', `UID:${e(id)}@glidepath`, `DTSTAMP:${z(C.now())}`, ...when, `SUMMARY:${e(title)}`, ...(notes ? [`DESCRIPTION:${e(notes)}`] : []), 'END:VEVENT'), all = d => [d, plus(d, 1)].map((x, i) => `DT${i ? 'END' : 'START'};VALUE=DATE:${x.replace(/-/g, '')}`).concat('TRANSP:TRANSPARENT');
    /* Lines fold at 75 bytes, never through the middle of a letter. */
    const fold = l => { let s = '', n = 0; for (const c of l) { const b = new TextEncoder().encode(c).length; if (n + b > 75) { s += '\r\n '; n = 1; } s += c; n += b; } return s + '\r\n'; };
    for (const w of M.live(S)) { const who = M.customer(S, w) || w.name; if (w.deadline) ev(`${w.id}-deadline`, `${who}: ${w.deadline_label || 'deadline'}`, all(w.deadline), w.name); for (const m of w.milestones) if (!/done|deadline/.test(m.status)) ev(`${w.id}-${m.id}`, `${who}: ${m.name}`, all(m.date), w.name); }
    for (const m of M.meetings(S)) { const a = C.parse(m.start); ev(m.id, m.title, [`DTSTART:${z(a)}`, `DTEND:${z(new Date(a.getTime() + m.mins * 6e4))}`], m.notes); } return [...out, 'END:VCALENDAR'].map(fold).join('');
  }
  /* The Command Deck's own shapes. s text, n text or nothing, d day, b yes or no, i whole number; a list means one of these, first one if in doubt. */
  const FIT = { s: v => String(v ?? ''), n: v => v == null ? null : String(v), d: v => isDay(v) ? v : null, b: Boolean, i: v => Math.max(0, Math.round(+v) || 0) }, SHAPE = {
    milestones: { id: 'M', date: 'd', name: 's', status: 'due|done|at_risk|missed|deadline', gate: '|blue|pink|red|green|gold|white' }, raid: { id: 'R', type: 'risk|assumption|issue|dependency', text: 's', impact: 'M|H|L', likelihood: '|H|M|L', owner: 's', mitigation: 's', status: 'open|watch|closed' },
    waiting_on: { id: 'W', who: 's', what: 's', asked: 'd', due: 'd', channel: 'email|slack|call', blocks: 'n', chase_ready: 'b', last_chased: 'd' }, decisions: { id: 'DEC', date: 'd', text: 's', rationale: 's', by: 's' }, log: { date: 'd', text: 's' }, people: { name: 's', role: 's', channel: 'unknown|email|slack|call', owns: 's' } },
    WORK = { id: 's', short: 's', name: 's', type: 'account|rfp|pov|task|incident', status: 'active|blocked|waiting|done', health: 'green|amber|red', health_reason: 's', start: 'd', deadline: 'd', deadline_label: 'n', owner: 's', summary: 's', next_action_id: 'n', exit_criteria: 'n' };
  const fit = (o, shape) => Object.fromEntries(Object.entries(shape).map(([k, r]) => { const l = r.split('|'); return [k, l[1] ? l.includes(o[k]) && o[k] || l[0] || null : (FIT[r] || FIT.s)(o[k])]; }));
  /* A backup the Command Deck will accept: its ids, its words for things, nothing extra, and no em dashes. */
  function toJson(S) {
    const src = JSON.parse(JSON.stringify(S)), okW = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*$/, taken = new Set(src.workstreams.map(w => w.id)), ws = new Map(), ac = new Map(), seen = new Set();
    for (const w of src.workstreams) { const old = w.id; if (!okW.test(old) || seen.has(old)) { const b = (String(old).toUpperCase().match(/[A-Z0-9]+/g) || []).join('-').replace(/^[^A-Z]+/, '') || 'WS'; w.id = b; for (let n = 2; taken.has(w.id); n++) w.id = `${b}-${n}`; taken.add(w.id); } seen.add(w.id); if (!ws.has(old)) ws.set(old, w.id); } for (const a of src.actions) a.workstream = ws.get(a.workstream);
    const N = M.normalise(src), { meta } = N, t = meta.today, x = M.ext(N); let next = +M.nextId(N, 'A').split('-')[1]; for (const a of N.actions) { const old = a.id; if (!/^A-\d{3,}$/.test(old) || seen.has(old)) a.id = `A-${next++}`; seen.add(a.id); if (!ac.has(old)) ac.set(old, a.id); Object.assign(a, fit(a, { detail: 's', blocks: 'n', rollovers: 'i' }), { actual_mins: a.actual_mins == null ? null : FIT.i(a.actual_mins) }); }
    /* What the Command Deck has no place for, kept to one side: addresses, and who's away until when. */
    const more = {}; for (const w of N.workstreams) { const P = w.people.filter(p => p.email || p.slack).map(p => ({ name: p.name, ...(p.email ? { email: p.email } : {}), ...(p.slack ? { slack: p.slack, slackName: p.slackName } : {}) })), Q = w.waiting_on.filter(q => q.hold || q.chased_at).map(q => ({ who: q.who, what: q.what, ...(q.hold ? { hold: q.hold } : {}), ...(q.chased_at ? { chased_at: q.chased_at } : {}) })); if (P.length || Q.length) more[w.id] = { people: P, waits: Q }; } if (Object.keys(more).length) x.more = more;
    N.workstreams = N.workstreams.map(w => {
      const o = { ...fit(w, WORK), success_criteria: w.success_criteria.map(String) }; if (o.start && o.deadline && o.start > o.deadline) o.start = o.deadline;
      for (const k in SHAPE) { const ids = new Set(); o[k] = w[k].filter(e => e && typeof e === 'object').map((e, i) => { const r = fit(e, SHAPE[k]); if ('id' in r) { r.id = r.id || `${SHAPE[k].id}-${i + 1}`; while (ids.has(r.id)) r.id += 'B'; ids.add(r.id); } return r; }).filter(r => r.date !== null); }
      let end = false; for (const m of o.milestones) if (m.status === 'deadline' && o.deadline) { if (end) m.status = 'due'; else m.date = o.deadline; end = true; } for (const q of o.waiting_on) { if (q.asked > t) q.asked = t; if (q.last_chased < q.asked) q.last_chased = null; }
      const a = N.actions.find(y => y.id === ac.get(w.next_action_id)); o.next_action_id = a && a.status === 'open' && a.workstream === o.id ? a.id : null; return o;
    });
    const re = (o, ids) => Object.fromEntries(Object.entries(o).map(([k, v]) => [ids.get(k) || k, v])); for (const k of ['customers', 'landings', 'criteria']) x[k] = re(x[k], ws); x.snooze = re(x.snooze, ac); x.repeat = re(x.repeat, ac); delete x.settings.links; for (const e of x.meetings) e.workstream = ws.get(e.workstream) || null;
    Object.assign(meta, fit(meta, { schema_version: 's', generated: 's', owner: 's', written_by: 's', note: 's' })); if (meta.next_free_slot_mins != null) meta.next_free_slot_mins = FIT.i(meta.next_free_slot_mins); if (meta.working_pattern) meta.working_pattern = fit(meta.working_pattern, { protected_blocks: 's', deadline_day: 's', weekend_ok: 'b' });
    return JSON.stringify({ meta, workstreams: N.workstreams, actions: N.actions, momentum: fit(N.momentum, { streak_days: 'i', days_since_slip: 'i', last_slip: 'n', biggest_unblock: 'n' }) }, null, 2).replace(/(["\d]?)\s*\u2014\s*(?=(["\d]?))/g, (all, a, b) => a + (a === '"' || b === '"' || a && b ? '-' : ', '));
  }

  /* ---------- a snapshot small enough to paste into a chat ---------- */
  function brief(S, at = C.now()) {
    const t = iso(at), out = [`Work snapshot, ${C.day(t)} ${t.slice(0, 4)}, ${isoTime(at).slice(11)}. Lengths are in minutes.`], fc = M.forecast(S, at), ms = M.meetings(S, t), top = fc.find(f => f.w.type !== 'task'), tg = top ? ' #' + tag(S, top.w) : '', when = d => !d ? 'no date' : Math.abs(diff(t, d)) < 2 ? C.rel(d, t) : C.day(d);
    for (const { w, acts, waits, health, why } of fc) {
      if (w.type !== 'task') out.push('', `${w.id}: ${M.customer(S, w)}, ${w.name}${words(w.name).includes(w.type) ? '' : ` (${M.TYPES[w.type]})`}, ${w.deadline ? 'ends ' + when(w.deadline) : 'no end date'}. ${health}: ${why}`); else if (acts.length + waits.length) out.push('', 'Loose tasks'); else continue;
      for (const a of [...acts].sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1).slice(0, 12)) out.push(`- ${a.id} ${a.title}, ${when(a.due)}, ${a.effort_mins}`); if (acts.length > 12) out.push(`- and ${acts.length - 12} more`); for (const q of waits.slice(0, 6)) out.push(`- waiting: ${q.who} for ${q.what}, ${M.silent(q, t)} days`);
    }
    return [...out, '', 'Meetings today', ...(ms.length ? ms.map(e => `- ${e.start.slice(11, 16)} ${e.title}, ${e.mins}`) : ['- none']), '',
      'When you suggest work, answer in plain lines I can paste straight back into my planner, one thing per line, like these:', `Chase Priya for the diagram by Fri 5m${tg}`, `Waiting on Dev for the change window by 12 Jan${tg}`, `Pricing call with Sam Tue 14:00 45m${tg}`, 'New RFP for Acme due 12 Feb',
      'Say by or due before a date, m or h for how long, and # with a customer’s name or a project id. Only list new things, with no bullets and no notes.'].join('\n');
  }

  const wordsIn = async file => { const u = new Uint8Array(await file.arrayBuffer()); return u[0] === 0x50 && u[1] === 0x4B ? xlsx(u, true) : new TextDecoder(u[0] === 0xFF ? 'utf-16le' : 'utf-8').decode(u); };
  GP.io = { wordsIn, daysOff, daysText, quick, lines, table, fromRows, ics, xlsx, read, readText, add, toCsv, toIcs, toJson, brief, tag, match };
})(globalThis.GP ??= {});

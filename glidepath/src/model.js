/* model.js: the data, and every decision made from it. No screen code in here, so it can be tested on its own.

   The data is a Command Deck state.json (schema 0.2): { meta, workstreams, actions, momentum }.
   Anything Glidepath adds lives in meta.glidepath, so an exported file still passes the Command Deck validator.

   meta.glidepath = {
     customers: { <workstream id>: 'Marlowe Bank' },
     meetings:  [ { id, title, start:'YYYY-MM-DDTHH:MM', mins, workstream|null, notes, done } ],
     landings:  { <workstream id>: { at, line, result:'landed'|'diverted', things, days, mins } },
     criteria:  { <workstream id>: [true,false,...] },     ticks against success_criteria
     snooze:    { <action id>: 'YYYY-MM-DDTHH:MM' },        hidden from Now until then
     settings:  { ...core.SETTINGS }, lastUpdate: 'YYYY-MM-DD'|null, best: <ft/min>|null
   } */
(GP => {
  const C = GP.core, { iso, isoTime, parse, diff, add, hm, workday, nextWork, clamp, mins, count, rel, day } = C;
  const CHIEF = ['chase', 'reply', 'approve', 'decide'];                     // kinds that need no warm-up
  const TYPES = { rfp: 'RFP', pov: 'POV', account: 'Account', task: 'Tasks', incident: 'Incident' };
  const ext = S => S.meta.glidepath, settings = S => ext(S).settings;
  const open = (S, id) => S.actions.filter(a => a.status === 'open' && (!id || a.workstream === id));
  const byId = (S, id) => S.workstreams.find(w => w.id === id), live = S => S.workstreams.filter(w => w.status !== 'done');
  const cost = a => a.effort_mins + (a.warmup_mins || 0);
  const customer = (S, w) => ext(S).customers[w.id] || (w.type === 'task' ? '' : w.short);

  /* ---------- making and mending state ---------- */
  function blank(today = C.today()) {
    return normalise({ meta: { schema_version: '0.2', today, week_start: today }, workstreams: [], actions: [] }, today);
  }
  const tidySettings = q => { const d = C.SETTINGS, s = { ...d, ...(q && typeof q === 'object' ? q : {}) }, time = k => /^([01]\d|2[0-3]):[0-5]\d$/.test(s[k]) ? s[k] : d[k], num = (k, a, b) => Number.isFinite(+s[k]) ? Math.min(b, Math.max(a, +s[k])) : d[k], days = (Array.isArray(s.days) ? s.days : d.days).map(Number).filter(n => n >= 0 && n < 7);
    const o = { ...s, start: time('start'), end: time('end'), lunch: time('lunch'), lunchMins: num('lunchMins', 0, 180), focus: num('focus', 10, 100), days: days.length ? [...new Set(days)] : d.days, off: (Array.isArray(s.off) ? s.off : []).filter(C.isDay), signoff: String(s.signoff ?? '').slice(0, 40), ...(s.boss ? { boss: String(s.boss).slice(0, 120) } : {}), ...(s.me ? { me: String(s.me).slice(0, 80) } : {}), ...(s.links && typeof s.links === 'object' ? { links: Object.fromEntries(Object.entries(s.links).filter(([, v]) => v === false || typeof v === 'string')) } : {}), sound: s.sound !== false, holidays: s.holidays !== false }; if (o.end <= o.start) { o.start = d.start; o.end = d.end; } return o; };
  function normalise(raw, today = C.today()) {
    const S = JSON.parse(JSON.stringify(raw || {})), m = S.meta = S.meta || {};
    m.schema_version = m.schema_version || '0.2'; m.today = today; m.generated = m.generated || isoTime(C.now()); m.owner = m.owner || 'Me'; m.written_by = m.written_by || 'glidepath';
    m.week_start = C.isDay(m.week_start) ? m.week_start : today; S.workstreams = Array.isArray(S.workstreams) ? S.workstreams : []; S.actions = Array.isArray(S.actions) ? S.actions : []; S.momentum = S.momentum || { streak_days: 0, days_since_slip: 0 };
    const x = m.glidepath = m.glidepath || {}; x.v = 1;
    for (const k of ['customers', 'landings', 'criteria', 'snooze', 'repeat']) x[k] = x[k] && typeof x[k] === 'object' ? x[k] : {}; for (const k in x.customers) x.customers[k] = String(x.customers[k] ?? '').slice(0, 60);
    x.meetings = (Array.isArray(x.meetings) ? x.meetings : []).filter(e => e && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(e.start)).map(e => ({ ...e, id: String(e.id ?? 'E-' + stamp()), title: String(e.title || 'Meeting').slice(0, 160), start: e.start.slice(0, 16), mins: Math.min(1440, Math.max(5, +e.mins || 30)) })); x.settings = tidySettings(x.settings); x.lastUpdate = C.isDay(x.lastUpdate) ? x.lastUpdate : null; x.best = +x.best || null;
    x.blocks = (Array.isArray(x.blocks) ? x.blocks : []).filter(b => b && b.id && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b.start)).map(b => ({ id: String(b.id), start: b.start, end: String(b.end || b.start), ws: String(b.ws || 'TASKS'), what: (Array.isArray(b.what) ? b.what : []).map(String) })); x.seen = x.seen && typeof x.seen === 'object' && !Array.isArray(x.seen) ? Object.fromEntries(Object.entries(x.seen).filter(([, d]) => C.isDay(d))) : {};
    for (const e of x.meetings) { if (e.link && !/^https:\/\/[^\s"'<>]+$/.test(e.link)) delete e.link; if (e.page && !/^https:\/\/[^\s"'<>]+$/.test(e.page)) delete e.page; if (e.with) e.with = (Array.isArray(e.with) ? e.with : []).filter(p => p && p.email).map(p => ({ name: String(p.name || ''), email: String(p.email) })); }
    for (const k in x.landings) { const l = x.landings[k]; if (!l || typeof l !== 'object') delete x.landings[k]; else Object.assign(l, { at: /^\d{4}-\d\d-\d\d/.test(l.at) ? l.at : today + 'T12:00', line: String(l.line || ''), things: +l.things || 0, days: +l.days || null, mins: +l.mins || 0 }); } for (const k in x.repeat) if (!(x.repeat[k] === 'd' || x.repeat[k] >= 0 && x.repeat[k] < 7)) delete x.repeat[k];
    S.workstreams = S.workstreams.filter(w => w && typeof w === 'object' && w.id); for (const w of S.workstreams) {
      w.id = String(w.id); w.short = String(w.short || w.name || w.id).slice(0, 18); w.name = String(w.name || w.short); w.name = w.name || w.short; w.type = TYPES[w.type] ? w.type : 'account'; w.status = w.status || 'active'; w.owner = w.owner || m.owner; w.health = w.health || 'green';
      for (const k of ['people', 'success_criteria', 'milestones', 'raid', 'waiting_on', 'decisions', 'log']) w[k] = (Array.isArray(w[k]) ? w[k] : []).map(v => k === 'success_criteria' ? String(v?.text ?? v ?? '') : v && typeof v === 'object' ? v : typeof v === 'string' ? { name: v, text: v } : null).filter(Boolean);
      for (const k of ['start', 'deadline']) w[k] = C.isDay(w[k]) ? w[k] : null; w.deadline_label = w.deadline_label || null; w.next_action_id = w.next_action_id || null; w.exit_criteria = w.exit_criteria || null;
      w.milestones = w.milestones.filter(e => C.isDay(e?.date)).map(e => ({ ...e, name: String(e.name || 'Date') })); w.waiting_on = w.waiting_on.filter(e => C.isDay(e?.asked)).map(e => ({ ...e, who: String(e.who || 'Someone'), what: String(e.what || 'a reply'), due: C.isDay(e.due) ? e.due : null, last_chased: C.isDay(e.last_chased) ? e.last_chased : null, ...(C.isDay(e.hold) ? { hold: e.hold } : {}) }));
    }
    for (const w of S.workstreams) { const m = x.more && typeof x.more === 'object' && x.more[w.id]; if (!m) continue; for (const [list, like] of [['people', (a, b) => a.name === b.name], ['waiting_on', (a, b) => a.who === b.who && a.what === b.what]]) for (const e of [].concat(m[list === 'people' ? 'people' : 'waits'] || [])) { const to = e && w[list].find(q => like(q, e)); if (to) for (const k of ['email', 'slack', 'slackName', 'hold', 'chased_at']) if (typeof e[k] === 'string' && !to[k]) to[k] = e[k]; } } delete x.more;
    if (!byId(S, 'TASKS')) S.workstreams.push(workstream({ id: 'TASKS', short: 'Loose tasks', name: 'Loose tasks', type: 'task', owner: m.owner }));
    S.actions = S.actions.filter(a => a && typeof a === 'object' && a.id).map(a => action({ ...a, workstream: byId(S, a.workstream) ? a.workstream : 'TASKS' }, today)); return S;
  }
  const workstream = o => ({ id: '', short: '', name: '', type: 'account', status: 'active', health: 'green', health_reason: '', start: null, deadline: null, deadline_label: null, owner: 'Me', summary: '', next_action_id: null, people: [], success_criteria: [], exit_criteria: null, milestones: [], raid: [], waiting_on: [], decisions: [], log: [], ...o });
  const EFFORT = [2, 5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180], WARM = [0, 5, 10, 15, 20, 30], near = (list, n) => list.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) ? b : a);
  function action(o, today = C.today()) {
    const k = ['do', ...CHIEF].includes(o.kind) ? o.kind : 'do', quick = k !== 'do';
    return { id: o.id, workstream: o.workstream || 'TASKS', title: String(o.title || 'Untitled').slice(0, 120), detail: o.detail || '', kind: k, effort_mins: near(EFFORT, +o.effort_mins || (quick ? 5 : 30)), warmup_mins: near(WARM, o.warmup_mins == null ? 0 : +o.warmup_mins), energy: o.energy === 'low' || o.energy === 'high' ? o.energy : quick || (+o.effort_mins || 30) <= 15 ? 'low' : 'high', context: ['desk', 'call', 'mobile', 'anywhere'].includes(o.context) ? o.context : quick ? 'anywhere' : 'desk', blocks: o.blocks || null, due: C.isDay(o.due) ? o.due : null, status: ['open', 'done', 'dropped'].includes(o.status) ? o.status : 'open', rollovers: +o.rollovers || 0, created: C.isDay(o.created) ? o.created : today, completed: o.status === 'done' ? (C.isDay(o.completed) ? o.completed : today) : null, actual_mins: o.actual_mins ?? null, weekend_ok: !!o.weekend_ok, seeded: !!o.seeded };
  }
  /* Ids are made from the time, so two devices working apart never pick the same one. The made-up week just counts. */
  let last = 0; const stamp = () => last = Math.max(last + 1, Math.floor((C.now().getTime() - 17672256e5) / 1000) * 1000 + Math.floor(Math.random() * 1000));
  const nextId = (S, p) => { if (!ext(S).sample) return `${p}-${stamp()}`; let n = 100; for (const i of p === 'A' ? S.actions.map(a => a.id) : S.workstreams.flatMap(w => [...w.milestones, ...w.raid, ...w.waiting_on, ...w.decisions].map(x => x.id)).concat(ext(S).meetings.map(x => x.id))) { const m = String(i).match(new RegExp('^' + p + '-(\\d+)$')); if (m) n = Math.max(n, +m[1]); } return `${p}-${n + 1}`; };
  const wsId = (S, type, name) => { const base = (type === 'account' ? 'ACC' : type.toUpperCase()) + '-' + (name.toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ')[0] || 'NEW').slice(0, 10); if (!ext(S).sample) return `${base}-${stamp().toString(36).toUpperCase()}`; let n = 1; while (byId(S, base + '-' + C.pad(n))) n++; return base + '-' + C.pad(n); };

  /* ---------- time you really have ---------- */
  const meetings = (S, d) => ext(S).meetings.filter(e => !e.skipped && (!d || e.start.slice(0, 10) === d)).sort((a, b) => a.start < b.start ? -1 : 1);
  const span = e => { const a = hm(e.start.slice(11, 16)); return [a, a + e.mins]; };
  /* Free gaps in a day, in minutes from midnight, after meetings and lunch. */
  function gaps(S, d, from = 0) {
    const set = settings(S); if (!workday(d, set)) return []; const a = Math.max(hm(set.start), from), b = hm(set.end); if (a >= b) return [];
    const busy = meetings(S, d).map(span); if (set.lunchMins) busy.push([hm(set.lunch), hm(set.lunch) + set.lunchMins]); busy.sort((p, q) => p[0] - q[0]);
    const out = []; let t = a; for (const [s, e] of busy) { if (s > t) out.push([t, Math.min(s, b)]); t = Math.max(t, e); if (t >= b) break; } if (t < b) out.push([t, b]); return out.filter(g => g[1] - g[0] >= 5);
  }
  const freeOn = (S, d, from) => gaps(S, d, from).reduce((n, g) => n + g[1] - g[0], 0);
  /* Minutes of real project time between a moment and the end of a day: free time times the share you expect to keep. */
  function freeUntil(S, at, d) { let s = iso(at), n = 0, g = 0; while (s <= d && g++ < 400) { n += freeOn(S, s, s === iso(at) ? C.minsOf(at) : 0); s = add(s, 1); } return n * settings(S).focus / 100; }

  /* ---------- where every project is on its way in ---------- */
  const silent = (w, t) => Math.max(0, diff([w.asked, w.last_chased, w.hold].filter(Boolean).sort().at(-1), t));      // hold: the day they're back
  function forecast(S, at = C.now()) {
    const t = iso(at), items = live(S).map(w => {
      const acts = open(S, w.id), days = w.deadline ? diff(t, w.deadline) : null, work = acts.reduce((n, a) => n + cost(a), 0);
      const waits = [...w.waiting_on].sort((a, b) => silent(b, t) - silent(a, t)), done = S.actions.filter(a => a.workstream === w.id && a.status === 'done').length;
      return { w, acts, days, work, waits, done, all: acts.length + done };
    });
    for (const f of items) {
      const { w, acts, days } = f, end = w.deadline;
      if (end && days >= 0) {
        f.free = freeUntil(S, at, end);                                         // project time left before it lands
        f.need = open(S).filter(a => { const o = byId(S, a.workstream), by = [a.due, o && o.status !== 'done' && o.deadline].filter(Boolean).sort()[0]; return a.workstream === w.id || (by && by <= end); }).reduce((n, a) => n + cost(a), 0);
        const blame = f.work >= Math.max(30, f.need * .2) ? f.need : f.work;       // a five-minute job isn't why the week is full
        f.ratio = f.work ? blame / Math.max(f.free, 1) : 0; f.over = Math.max(0, blame - f.free); f.need = blame;
      } else { f.free = 0; f.need = f.work; f.ratio = 0; f.over = 0; }
      const late = end && days < 0, held = w.status === 'blocked' || w.status === 'waiting' || (!acts.length && f.waits.length) || (f.waits[0] && silent(f.waits[0], t) >= 5 && f.waits[0].blocks && f.ratio <= 1);
      f.ready = w.type !== 'task' && !acts.length && !f.waits.length && f.done > 0;
      f.state = f.ready ? 'ready' : late ? 'late' : f.ratio > 1 ? 'high' : held ? 'hold' : f.ratio > .8 ? 'tight' : 'path';
      Object.assign(f, health(S, f, t));
    }
    return items.sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
  }
  /* The Command Deck's health rules, in its order, plus one of ours: does the work fit the time? */
  function health(S, f, t) {
    const { w, acts, days } = f, H = w.raid.find(r => r.status === 'open' && r.impact === 'H' && r.type === 'issue'), HD = w.raid.find(r => r.status === 'open' && r.impact === 'H' && (r.type === 'issue' || r.type === 'dependency'));
    const ms = w.milestones, missed = ms.find(m => m.status === 'missed'), past = ms.find(m => (m.status === 'due' || m.status === 'at_risk') && m.date < t), risk = ms.find(m => m.status === 'at_risk'), q = f.waits[0], n = q ? silent(q, t) : 0, who = q && first(q.who), slip = acts.find(a => a.rollovers >= 3);
    const r = (c, why) => ({ health: c, why });
    if (f.ready) return r('green', 'Nothing left to do');
    if (days != null && days < 0) return r('red', `Was due ${rel(w.deadline, t)}`);
    if (missed) return r('red', `${missed.name} was missed`);
    if (H && days != null && days <= 7) return r('red', H.text);
    if (q && n >= 8 && q.blocks) return r('red', `${who} has been quiet for ${n} days`);
    if (w.status === 'blocked') return r('red', 'Blocked');
    if (f.ratio > 1) return r('red', `${mins(f.over)} more work than time`);
    if (HD && days != null && days <= 14) return r('amber', HD.text);
    if (past) return r('amber', `${past.name} was due ${rel(past.date, t)}`);
    if (risk) return r('amber', `${risk.name} is at risk`);
    if (q && n >= 5) return r('amber', `Waiting on ${who}, ${n} days`);
    if (slip) return r('amber', `One task has slipped ${slip.rollovers} times`);
    if (f.ratio > .8) return r('amber', `Tight: ${mins(Math.max(0, f.free - f.need))} spare`);
    return r('green', acts.length ? 'On track' : 'Nothing planned yet');
  }
  const first = s => String(s).replace(/[([].*/, '').trim().split(/[\s,]/)[0] || 'Someone';

  /* ---------- the one next thing ---------- */
  function score(S, a, f, t) {
    const why = []; let s = 0; const hit = (n, x) => { s += n; if (x) why.push(x); };
    if (a.blocks) hit(30, `unblocks ${a.blocks}`);
    if (a.due) { const d = diff(t, a.due); if (d < 0) hit(25, `was due ${rel(a.due, t)}`); else if (d < 6) hit(24 - d * 4, d < 2 ? `due ${rel(a.due, t)}` : ''); }
    if (a.rollovers) hit(a.rollovers * 6, a.rollovers > 1 ? `slipped ${a.rollovers} times` : '');
    if (f && f.days != null && f.w.type !== 'task') { if (f.days <= 3) hit(20, `${f.w.short} lands ${rel(f.w.deadline, t)}`); else if (f.days <= 7) hit(10, ''); }
    if (f) hit(f.health === 'red' ? 12 : f.health === 'amber' ? 6 : 0, '');
    if (a.kind === 'chase' || a.kind === 'reply' || a.kind === 'approve') hit(4, ''); return { s, why };
  }
  function rank(S, at, T, o = {}) {
    const t = iso(at), fc = new Map((o.fc || forecast(S, at)).map(f => [f.w.id, f])), z = ext(S).snooze, stamp = isoTime(at);
    return open(S).filter(a => fc.has(a.workstream) && !(z[a.id] > stamp) && (o.any || cost(a) <= T) && !(T <= 10 && !o.any && (a.warmup_mins || !CHIEF.includes(a.kind) && a.effort_mins > 5)) && !(o.easy && a.energy !== 'low'))
      .map(a => ({ a, ...score(S, a, fc.get(a.workstream), t) })).sort((p, q) => q.s - p.s || cost(p.a) - cost(q.a) || (p.a.id < q.a.id ? -1 : 1));
  }
  /* What the yellow sign says. Always exactly one thing. */
  function next(S, at = C.now(), o = {}) {
    const t = iso(at), m = C.minsOf(at), set = settings(S), fc = o.fc || forecast(S, at), ms = meetings(S, t), ends = hm(set.end);
    const inOne = ms.find(e => { const [a, b] = span(e); return !e.done && m >= a && m < b; }), soon = ms.find(e => { const a = span(e)[0]; return a > m && a - m <= 10; }), after = ms.filter(e => span(e)[0] > m)[0];
    const work = workday(t, set), on = work && m >= hm(set.start) - 60 && m < ends, unsaid = ms.filter(e => { const b = span(e)[1]; return !e.done && m >= b && m - b < (on || o.show ? 240 : 30) && e.workstream; }).pop();
    const T = o.T || clamp((after ? span(after)[0] : on ? ends : m + 120) - m, 0, 120);
    const base = { T, after, until: after ? span(after)[0] - m : null, fc };
    if (inOne) return { kind: 'meeting', e: inOne, left: span(inOne)[1] - m, ...base };
    if (soon && !o.T) return { kind: 'prep', e: soon, left: span(soon)[0] - m, ...base };
    if (unsaid) return { kind: 'debrief', e: unsaid, ...base };
    const ready = fc.find(f => f.ready && f.w.type !== 'account'); if (ready) return { kind: 'land', f: ready, ...base };
    if (!on && !o.show) {
      const back = work && m < hm(set.start) ? t : nextWork(t, set), when = parse(back + 'T' + set.start), pick = rank(S, when, 120, { easy: o.easy })[0];
      return { kind: 'off', why: C.holiday(t, set) || (work ? '' : 'weekend'), back, when, pick, early: back === t, ...base };
    }
    const list = rank(S, at, T, { fc, easy: o.easy }); let pick = list[0], part = false;
    if (T >= 20) { const big = rank(S, at, T, { fc, any: true, easy: o.easy }).find(x => cost(x.a) > T && x.a.due && diff(t, x.a.due) <= 1); if (big && (!pick || big.s > pick.s + 8)) { pick = big; part = true; } }
    if (!pick) { const any = rank(S, at, T, { fc, any: true, easy: o.easy })[0]; return any ? { kind: 'gap', pick: any, ...base } : { kind: 'clear', easy: o.easy, snoozed: open(S).length, ...base }; }
    const then = []; let used = cost(pick.a); if (!part) for (const x of list.slice(1)) if (used + cost(x.a) <= T && then.length < 2) { then.push(x); used += cost(x.a); }
    return { kind: 'do', pick, part, then, ...base };
  }

  /* ---------- a plan for the days ahead ---------- */
  function plan(S, at = C.now(), days = 5) {
    const set = settings(S), t = iso(at), fc = forecast(S, at), out = []; let d = workday(t, set) && C.minsOf(at) < hm(set.end) - 10 ? t : nextWork(t, set);
    const q = rank(S, at, 0, { any: true, fc }).map(x => ({ ...x, left: cost(x.a), by: [x.a.due, byId(S, x.a.workstream).deadline].filter(Boolean).sort()[0] || '9999' })).sort((p, r) => (p.by <= t ? t : p.by) < (r.by <= t ? t : r.by) ? -1 : (p.by <= t ? t : p.by) > (r.by <= t ? t : r.by) ? 1   : r.s - cost(r.a) * .15 - p.s + cost(p.a) * .15);
    for (let i = 0; i < days; i++) {
      const g = gaps(S, d, d === t ? C.minsOf(at) : 0), free = g.reduce((n, x) => n + x[1] - x[0], 0); let budget = free * set.focus / 100; const blocks = [];
      const five = n => Math.ceil(n / 5) * 5; for (const [a, b] of g) { let c = five(a); for (const x of q) { if (x.left <= 0 || b - c < 5 || budget < 5) continue; const room = Math.min(Math.floor((b - c) / 5) * 5, x.left > 60 ? 60 : x.left); if (x.left > b - c && b - c < 25 || room > budget + 10) continue; blocks.push({ a: x.a, from: c, to: c + room, part: room < x.left || x.left < cost(x.a) }); x.left -= room; budget -= room; c = five(c + room); } }
      out.push({ d, free, meetings: meetings(S, d), blocks, due: live(S).filter(w => w.deadline === d), milestones: live(S).flatMap(w => w.milestones.filter(m => m.date === d && m.status !== 'done' && m.status !== 'deadline').map(m => ({ m, w }))) }); d = nextWork(d, set);
    }
    return out;
  }
  const overdue = (S, t = C.today()) => open(S).filter(a => a.due && a.due < t).sort((a, b) => a.due < b.due ? -1 : 1);
  function streak(S, t = C.today()) { const set = settings(S), days = new Set(S.actions.filter(a => a.completed).map(a => a.completed)); let n = 0, d = t, g = 0; if (!days.has(d)) d = add(d, -1); while (g++ < 400) { if (days.has(d)) n++; else if (workday(d, set)) break; d = add(d, -1); } return n; }

  /* ---------- follow-ups, graded the way the chase library does it ---------- */
  function grade(w, t) { const n = silent(w, t); return n >= 10 || (n >= 8 && w.blocks) ? 'escalate' : n >= 7 ? 'firm' : 'nudge'; }
  function chase(S, ws, w, g, channel, t = C.today()) {
    const sd = s => `${+s.slice(8, 10)} ${C.M[+s.slice(5, 7) - 1]}`, ahead = ws.milestones.filter(m => m.date >= t && m.status !== 'done'), hit = ahead.find(m => w.blocks && w.blocks.toLowerCase().includes(m.name.split(':')[0].toLowerCase())) || (w.blocks ? null : ahead[0]), next = hit || ahead[0], by = w.due && w.due >= t ? w.due : next ? add(next.date, -1) <= t ? next.date : add(next.date, -1) : nextWork(t, settings(S), 2);
    const who = first(w.who), what = w.what, asked = sd(w.asked), need = day(by), why = w.blocks || (next ? next.name.split(':')[0] : ws.name), on = hit ? `, due ${day(hit.date)}` : '', sign = settings(S).signoff ? `Thanks,\n${settings(S).signoff}` : 'Thanks', cap = what[0].toUpperCase() + what.slice(1);
    const T = {
      nudge: [`${who}, quick one: any movement on ${what}? I asked on ${asked}. Needed by ${need} for ${why}. If a partial is easier, that works.`, `${cap}: by ${need}?`, `Following up on ${what} from ${asked}. I need it by ${need} so it can go into ${why}. A partial, or a pointer to the right person, is fine if the full thing isn't ready.`],
      firm: [`${who}, ${what} is now on the critical path. I need it by ${need} or ${why} slips. Can you confirm today whether that's possible, and if not, what you can give me by then?`, `${cap}: needed by ${need}`, `${cap} (asked ${asked}) is now holding up ${why}. I need it by ${need}. Could you confirm today whether that's achievable? If it isn't, tell me what is, and I'll plan around it.`],
      escalate: [`${who}, flagging that ${what} is blocking ${why}${on}. First asked ${asked}. If it can't land by ${need} I need to know today so I can plan without it.`, `${why} at risk: ${what}`, `${cap}, first requested ${asked}, is now the only thing holding up ${why}${on}. I need it by ${need}. If there's a reason it can't be done, I'd rather know today.`]
    }[g];
    return channel === 'email' ? { subject: T[1], text: `Hi ${who},\n\n${T[2]}\n\n${sign}` } : { text: T[0] };
  }
  const waiting = (S, t = C.today()) => live(S).flatMap(w => w.waiting_on.map(q => ({ w, q, n: silent(q, t) }))).sort((a, b) => b.n - a.n);

  /* ---------- new projects, seeded like pm-intake does it ---------- */
  function seed(S, { type, name, customer: cust, deadline, start, label }, today = C.today()) {
    const set = settings(S), back = s => { let g = 0; while (!workday(s, set) && g++ < 20) s = add(s, -1); return s; }, id = wsId(S, type, cust || name), w = workstream({ id, short: (cust || name).slice(0, 18), name, type, owner: S.meta.owner, start: start || today, deadline: deadline || null, deadline_label: label || null });
    const N = deadline ? diff(today, deadline) : 0, ms = [], acts = [], M = (date, nm, gate = null, status = 'due') => ms.push({ id: '', date, name: nm, status, gate }), A = (title, effort_mins, warmup_mins, due, x = {}) => acts.push({ title, effort_mins, warmup_mins, due: due && due < today ? today : due, seeded: true, ...x });
    if (type === 'rfp' && deadline && N > 0) {
      let red = back(add(today, Math.round(N * .65))), gold = back(add(deadline, -1)), pink = back(add(today, Math.round(N * .38))); if (N < 5) { red = add(deadline, -2) < today ? today : add(deadline, -2); pink = null; }
      const blue = nextWork(today, set); if (N >= 5 && blue < red) M(blue, 'Blue review: do we bid?', 'blue'); if (pink && pink < red && pink > blue) M(pink, 'Pink review: does the draft hold up?', 'pink'); if (red < deadline) M(red, 'Red review: read it as the evaluator', 'red');
      if (N >= 8 && nextWork(red, set) < gold) M(nextWork(red, set), 'Green review: is the price right?', 'green'); if (gold > red) M(gold, 'Gold review: ready to sign', 'gold'); M(add(deadline, 7), 'White review: lessons learned', 'white');
      const p = pink || red; A('Map every question to an answer and flag the gaps', 90, 20, add(p, -1), { blocks: 'the first draft' }); A('Write the win theme for the executive summary', 25, 10, add(p, -1)); A('Give every mandatory requirement an owner and evidence', 45, 15, add(red, -3)); A('Draft the clarification questions', 60, 15, nextWork(today, set, 2)); A('Book the review meetings', 10, 0, nextWork(today, set, 2));
      w.raid.push({ id: '', type: 'dependency', text: 'Legal review of customer terms before Gold', impact: 'H', likelihood: null, owner: 'TBC', mitigation: 'Name someone this week', status: 'watch' });
    } else if (type === 'pov') {
      M(w.start, 'Kick-off', null, w.start < today ? 'done' : 'due');
      if (deadline && N > 6) { const mid = back(add(w.start, Math.round(diff(w.start, deadline) / 2))); if (mid > today) { M(mid, 'Midpoint review'); A('Pull the first results for the midpoint review', 25, 10, add(mid, -2)); } M(back(add(deadline, -4)), 'Success criteria scored'); }
      A('Agree the success criteria in writing with the sponsor', 10, 5, nextWork(today, set, 2), { blocks: 'the whole POV' }); A('Book the midpoint review', 10, 0, nextWork(today, set, 2)); A('Write the exit report', 60, 15, deadline && back(add(deadline, -1)));
      w.raid.push({ id: '', type: 'risk', text: 'Sponsor goes quiet before results land', impact: 'H', likelihood: 'M', owner: S.meta.owner, mitigation: 'Weekly check-in', status: 'watch' });
    } else A(`Write the first three actions for ${w.short}`, 10, 5, nextWork(today, set), { kind: 'decide' });
    if (deadline) M(deadline, label || (type === 'rfp' ? 'Submit' : type === 'pov' ? 'Exit review' : 'Deadline'), null, 'deadline');
    S.workstreams.push(w); if (cust) ext(S).customers[id] = cust; for (const m of ms.sort((a, b) => a.date < b.date ? -1 : 1)) { m.id = nextId(S, 'M'); w.milestones.push(m); } for (const r of w.raid) r.id = r.id || nextId(S, r.type[0].toUpperCase());
    for (const a of acts) S.actions.push(action({ ...a, id: nextId(S, 'A'), workstream: id, created: today }, today)); return w;
  }

  /* ---------- what a manager reads ---------- */
  const letters = n => (n > 25 ? letters((n / 26 | 0) - 1) : '') + String.fromCharCode(65 + n % 26);
  function report(S, { from, to = C.today(), at = C.now(), names = true } = {}) {
    const fc = forecast(S, at), inside = s => s && s >= from && s <= to, label = { green: 'On track', amber: 'Watch', red: 'Needs help' }, landed = S.workstreams.filter(w => w.status === 'done' && ext(S).landings[w.id] && inside(ext(S).landings[w.id].at.slice(0, 10)));
    const nm = w => names ? (ext(S).customers[w.id] ? `${ext(S).customers[w.id]}: ${w.name}` : w.name) : `${TYPES[w.type]} ${letters(S.workstreams.filter(x => x.type === w.type).indexOf(w))}`;
    const moved = w => { const a = S.actions.filter(x => x.workstream === w.id && x.status === 'done' && inside(x.completed)).sort((p, q) => q.effort_mins - p.effort_mins), m = w.milestones.filter(x => x.status === 'done' && inside(x.done_on || x.date)).map(x => x.name.split(':')[0] + ' done'), d = w.decisions.filter(x => inside(x.date)).map(x => 'Decided: ' + x.text); return [...m, ...d, ...a.map(x => x.title)]; };
    const items = fc.filter(f => f.w.type !== 'task').map(f => { const ms = f.w.milestones.filter(m => m.status !== 'done' && m.date >= to)[0], mv = moved(f.w); return { id: f.w.id, name: nm(f.w), type: TYPES[f.w.type], health: f.health, status: label[f.health], why: f.why, due: f.w.deadline, moved: mv.slice(0, 3), more: Math.max(0, mv.length - 3), next: ms ? `${ms.name.split(':')[0]}, ${day(ms.date)}` : f.acts[0] ? f.acts[0].title : 'Nothing booked', done: f.done, all: f.all }; }).sort((a, b) => 'rag'.indexOf(a.health[0]) - 'rag'.indexOf(b.health[0]));
    const asks = []; for (const f of fc) { const q = f.waits[0]; if (q && silent(q, to) >= 8) asks.push(`Help getting ${q.what} from ${names ? q.who : 'a colleague'}. Asked ${rel(q.asked, to)}${q.blocks ? `; it's holding up ${q.blocks}` : ''}.`); if (f.ratio > 1) asks.push(`${names ? f.w.short : nm(f.w)} has ${mins(f.over)} more work than time before ${day(f.w.deadline)}. I need to move a date, drop something or borrow a person.`); }
    const n = { red: 0, amber: 0, green: 0 }; items.forEach(i => n[i.health]++); const closed = S.actions.filter(a => a.status === 'done' && inside(a.completed)).length, bits = []; if (n.green) bits.push(`${n.green} on track`); if (n.amber) bits.push(`${n.amber} to watch`); if (n.red) bits.push(`${n.red} needing help`);
    const out = { from, to, headline: `${count(items.length, 'project')} in progress: ${bits.join(', ') || 'none yet'}.`, second: `${count(closed, 'task')} closed${landed.length ? ` and ${landed.map(w => nm(w)).join(', ')} finished` : ''} since ${day(from)}.`, asks: asks.slice(0, 4), items, landed: landed.map(w => ({ name: nm(w), line: ext(S).landings[w.id].line, result: ext(S).landings[w.id].result })), closed }; return names ? out : hide(S, out, nm);
  }

  /* Names turn up inside task titles too, so go through every line and swap each one we know: the whole name, and any run of its
     words that has something telling in it ("The Crown Estate" also goes when it's written "Crown"). */
  const DULL = /^(a|an|the|and|of|for|in|on|at|to|bank|banking|city|county|north|south|east|west|northern|southern|eastern|western|central|royal|national|british|united|first|global|international|group|health|healthcare|new|data|cloud|digital|network|networks|security|water|energy|power|homes|home|housing|foods|food|rail|trust|council|borough|district|estate|estates|university|college|school|schools|hospital|care|services|service|solutions|systems|technology|technologies|media|retail|insurance|finance|financial|capital|partners|partnership|association|society|limited|ltd|plc|llp|inc|uk|nhs|st|saint|team|support|legal|sales|compliance|procurement|hr|it|bid|board|manager|lead|head|director|office|desk|admin|operations|ops|engineering|product|marketing|point|park|street|house|hall)$/i;
  function hide(S, out, nm) {
    const to = new Map(), set = (s, v) => { s = s.toLowerCase(); if (s.length > 1 && !to.has(s)) to.set(s, v); }, words = s => String(s || '').normalize('NFC').replace(/[’‘]/g, "'").split(/[^\p{L}\p{N}'&.]+/u).map(t => t.replace(/^['.&]+|['.]+$/g, '').replace(/'s$/i, '')).filter(Boolean);
    const runs = (s, v, min) => { const q = words(s); for (let n = q.length; n > 0; n--) for (let i = 0; i + n <= q.length; i++) { const part = q.slice(i, i + n); if (part.some(t => t.length >= min && !DULL.test(t) && !/^\d+$/.test(t))) set(part.join(' '), v); } };
    for (const w of S.workstreams) if (w.type !== 'task') for (const c of [ext(S).customers[w.id], w.short]) if (c) { const q = words(c); set(q.join(' '), nm(w)); runs(c, nm(w), 3); if (q.length > 2) set(q.map(t => t[0]).join(''), nm(w)); for (const t of q) if (t.length > 3 && !DULL.test(t) && !/^\d+$/.test(t)) set(t + 's', nm(w)); }      // Bank of Ireland is also BoI
    for (const w of S.workstreams) for (const who of [...w.people.map(p => p.name), ...w.waiting_on.map(q => q.who), ...w.raid.map(q => q.owner), ...w.decisions.map(q => q.by)]) if (who && !/^(me|i|tbc|someone|a colleague)$/i.test(who)) runs(String(who).replace(/\(.*/, ''), 'someone', 2);
    const re = to.size && new RegExp("(?<![\\p{L}\\p{N}])(" + [...to.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]").replace(/ /g, "(?:['’]s)?[\\s,.-]+")).join('|') + ")(?![\\p{L}\\p{N}])", 'giu');
    const key = m => words(m).join(' ').toLowerCase(), fix = s => { s = s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, 'someone'); if (re) s = s.replace(re, m => { const v = to.get(key(m)); return !v || v === 'someone' && m[0] === m[0].toLowerCase() && m[0] !== m[0].toUpperCase() ? m : v; }); s = s.replace(/someone(?:,? (?:and )?someone)+/gi, 'someone').replace(/someone\s*\([^)]*\)/gi, 'someone'); return s && s[0].toUpperCase() + s.slice(1); };
    const walk = v => typeof v === 'string' ? fix(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ['id', 'from', 'to', 'due', 'health', 'status', 'type', 'result'].includes(k) ? x : walk(x)])) : v; return walk(out);
  }

  /* ---------- changes ---------- */
  const settle = S => { const t = C.today(), fc = forecast(S); for (const f of fc) { f.w.health = f.health; f.w.health_reason = f.why; const o = f.acts[0] && rank(S, C.now(), 0, { any: true, fc }).find(x => x.a.workstream === f.w.id); f.w.next_action_id = o ? o.a.id : f.acts[0] ? f.acts[0].id : null; } for (const w of S.workstreams) if (w.status === 'done') w.next_action_id = null; Object.assign(S.meta, { today: t, generated: isoTime(C.now()), written_by: 'glidepath' }); S.momentum.streak_days = streak(S, t); return S; };
  /* A repeat is a weekday (0 to 6), or 'd' for every working day. Finishing one puts the next one up. */
  const nextOn = (e, d, set) => e === 'd' ? (workday(d, set) ? d : nextWork(d, set)) : add(d, (e - C.dow(d) + 7) % 7);
  const finish = (S, id, actual) => { const a = S.actions.find(x => x.id === id); if (!a || a.status === 'done') return a; const e = ext(S).repeat[id], t = C.today(); if (e != null) { delete ext(S).repeat[id]; const n = { ...a, id: nextId(S, 'A'), created: t, rollovers: 0, due: nextOn(e, add(a.due && a.due > t ? a.due : t, 1), settings(S)) }; S.actions.push(n); ext(S).repeat[n.id] = e; } a.status = 'done'; a.completed = C.today(); if (actual) a.actual_mins = Math.max(1, Math.round(Math.min(actual, Math.max(cost(a) * 2, cost(a) + 60)))); delete ext(S).snooze[id]; return a; };   // a timer left running all night isn't work
  function land(S, id, { line = '', result = 'landed' } = {}) {
    const w = byId(S, id), t = C.today(), done = S.actions.filter(a => a.workstream === id && a.status === 'done'); const shut = { tasks: open(S, id).map(a => a.id), waits: w.waiting_on }; for (const a of open(S, id)) a.status = 'dropped';
    const r = { shut, at: isoTime(C.now()), line, result, things: done.length, days: w.start ? Math.max(1, diff(w.start, t)) : null, mins: done.reduce((n, a) => n + (a.actual_mins || cost(a)), 0) };
    w.status = 'done'; w.waiting_on = []; w.next_action_id = null; for (const m of w.milestones) if ((m.status === 'due' || m.status === 'at_risk') && m.date <= t) m.status = 'done'; w.log.push({ date: t, text: (result === 'landed' ? 'Landed. ' : 'Diverted. ') + line }); ext(S).landings[id] = r; return r;
  }
  /* Changed your mind: back in the air with everything it had when it came down. */
  function reopen(S, id) { const w = byId(S, id), l = ext(S).landings[id]; w.status = 'active'; for (const a of S.actions) if (l?.shut?.tasks.includes(a.id) && a.status === 'dropped') a.status = 'open'; if (l?.shut) w.waiting_on = [...l.shut.waits, ...w.waiting_on]; delete ext(S).landings[id]; }
  /* Add what's new from another copy. What's already here stays as it is, and two different things with one number both live. */
  function absorb(S, I) {
    const x = ext(S), y = ext(I), n = { projects: 0, tasks: 0, followups: 0, meetings: 0 }, to = new Map(), low = s => String(s || '').trim().toLowerCase(), cust = (X, w) => low(ext(X).customers[w.id] || w.short);
    for (const w of I.workstreams) {
      const here = S.workstreams.find(q => q.id === w.id && (q.type === 'task' || cust(S, q) === cust(I, w))) || S.workstreams.find(q => q.type === w.type && q.type !== 'task' && low(q.name) === low(w.name) && cust(S, q) === cust(I, w));
      if (here) { to.set(w.id, here.id); for (const [k, by] of [['milestones', 'name'], ['waiting_on', 'what'], ['raid', 'text'], ['decisions', 'text'], ['people', 'name'], ['log', 'text']]) for (const v of w[k]) if (!here[k].some(q => low(q[by]) === low(v[by]) && (k !== 'waiting_on' || low(q.who) === low(v.who)))) { here[k].push({ ...v, ...(v.id ? { id: nextId(S, String(v.id).split('-')[0]) } : {}) }); if (k === 'waiting_on') n.followups++; } for (const c of w.success_criteria) if (!here.success_criteria.includes(c)) here.success_criteria.push(c); continue; }
      const id = byId(S, w.id) ? wsId(S, w.type, y.customers[w.id] || w.name) : w.id; to.set(w.id, id); S.workstreams.push({ ...w, id }); n.projects++; n.followups += w.waiting_on.length; for (const k of ['customers', 'landings', 'criteria']) if (y[k][w.id]) x[k][id] = y[k][w.id];
    }
    const sig = a => a.workstream + low(a.title), has = new Set(S.actions.map(sig)); for (const a of I.actions) { const q = { ...a, workstream: to.get(a.workstream) || 'TASKS' }; if (has.has(sig(q))) continue; has.add(sig(q)); if (S.actions.some(t => t.id === a.id)) q.id = nextId(S, 'A'); S.actions.push(q); if (a.status === 'open') n.tasks++; if (y.snooze[a.id]) x.snooze[q.id] = y.snooze[a.id]; }
    const at = e => e.start + low(e.title), met = new Set(x.meetings.map(at)); for (const e of y.meetings) { if (met.has(at(e))) continue; met.add(at(e)); x.meetings.push({ ...e, id: x.meetings.some(q => q.id === e.id) ? nextId(S, 'E') : e.id, workstream: to.get(e.workstream) || null }); n.meetings++; } return n;
  }
  /* The words laid along the runway approach: everything you did, oldest first. */
  function trail(S, id, max = 18) {
    const w = byId(S, id); if (!w) return []; const all = [...w.milestones.filter(m => m.status === 'done').map(m => ({ d: m.date, t: m.name.split(':')[0], k: 2 })), ...w.decisions.map(x => ({ d: x.date, t: x.text, k: 1 })), ...S.actions.filter(a => a.workstream === id && a.status === 'done').map(a => ({ d: a.completed, t: a.title, k: a.blocks ? 1 : 0 }))];
    while (all.length > max) { const i = all.findIndex(x => x.k === Math.min(...all.map(y => y.k))); all.splice(i, 1); } return all.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).map(x => x.t);
  }

  /* ---------- the same refusals as validate_state.py ---------- */
  function problems(S) {
    const out = [], ids = S.workstreams.map(w => w.id), aid = S.actions.map(a => a.id), dup = l => [...new Set(l.filter((x, i) => l.indexOf(x) !== i))]; if (dup(ids).length) out.push('Two projects share an id: ' + dup(ids)); if (dup(aid).length) out.push('Two tasks share an id: ' + dup(aid));
    for (const w of S.workstreams) { if (w.start && w.deadline && w.start > w.deadline) out.push(`${w.short} starts after it ends`); const n = S.actions.find(a => a.id === w.next_action_id); if (w.next_action_id && (!n || n.status !== 'open' || n.workstream !== w.id)) out.push(`${w.short} points at a next action that isn't open`); for (const q of w.waiting_on) if (q.asked > C.today()) out.push(`${w.short}: asked ${q.who} in the future`); }
    return out;
  }

  GP.model = { TYPES, ext, settings, open, byId, live, cost, customer, blank, normalise, workstream, action, stamp, nextId, wsId, meetings, span, gaps, freeOn, freeUntil, silent, first, forecast, rank, next, plan, overdue, streak, grade, chase, waiting, seed, report, settle, nextOn, finish, land, reopen, absorb, trail, problems };
})(globalThis.GP ??= {});

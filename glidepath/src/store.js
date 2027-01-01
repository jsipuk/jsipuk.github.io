/* store.js: keeps your data. Always in this browser; also in the page's own private database when Claude provides one,
   so phone and laptop stay in step. Sample data never leaves the browser.

   Database layout (one small document per item, so two devices can edit different things at once):
     projects/<id>   a workstream, plus glide:{ customer, landing, criteria }
     tasks/<id>      an action, plus snooze and repeat (0 to 6 for a weekday from Sunday, or "d" for every working day)
     meetings/<id>   a meeting
     app/main        settings, lastUpdate, best, blocks (focus time Glidepath put in the calendar, by event id), seen (news already dealt with)
     inbox/<any>     { at, items: [{ id, kind: task | followup | fyi, what, who, due, customer, why, url }] }, suggestions you say yes or no to
   To change data from a Claude chat, edit those documents. Never republish the page just to change data. */
(GP => {
  const C = GP.core, M = GP.model, K = 'glidepath:', COL = ['projects', 'tasks', 'meetings', 'app'];
  const get = k => { try { return JSON.parse(localStorage.getItem(K + k)); } catch { return null; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(K + k) : localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } };
  const stable = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, x[k]])) : x);
  const safe = id => String(id).replace(/[^\w-]/g, '_').slice(0, 150) || 'x';

  const st = { S: null, mode: 'sample', sync: 'off', shadow: {}, undo: [], changed: () => {}, error: '', local: true, rev: null };
  let first = false, db = null, remote = null, queue = new Map(), acked = new Map(), busy = false, again = false, wait = 2000;

  /* One string per item, in a fixed key order, so "has this changed?" is a plain comparison. */
  function flat(S) {
    const m = new Map(), x = M.ext(S), set = (c, id, v) => m.set(c + '/' + safe(id), stable(v));
    for (const w of S.workstreams) { const { health, health_reason, next_action_id, ...rest } = w; set('projects', w.id, { ...rest, glide: { customer: x.customers[w.id] || null, landing: x.landings[w.id] || null, criteria: x.criteria[w.id] || null } }); }
    for (const a of S.actions) set('tasks', a.id, { ...a, snooze: x.snooze[a.id] || null, ...(x.repeat[a.id] != null ? { repeat: x.repeat[a.id] } : {}) });
    for (const e of x.meetings) set('meetings', e.id, e);
    set('app', 'main', { settings: x.settings, lastUpdate: x.lastUpdate, best: x.best || null, owner: S.meta.owner, ...(x.moved ? { moved: true } : {}), ...(x.blocks?.length ? { blocks: x.blocks } : {}), ...(x.seen && Object.keys(x.seen).length ? { seen: x.seen } : {}) }); return m;
  }
  function unflat(m) {
    const S = M.blank(), x = M.ext(S), by = (a, b) => a.id < b.id ? -1 : 1; S.workstreams = [];
    for (const [k, s] of m) {
      const v = JSON.parse(s), c = k.split('/')[0];
      if (c === 'projects') { const { glide = {}, ...w } = v; S.workstreams.push(w); if (glide.customer) x.customers[w.id] = glide.customer; if (glide.landing) x.landings[w.id] = glide.landing; if (glide.criteria) x.criteria[w.id] = glide.criteria; }
      else if (c === 'tasks') { const { snooze, repeat, ...a } = v; S.actions.push(a); if (snooze) x.snooze[a.id] = snooze; if (repeat != null) x.repeat[a.id] = repeat; }
      else if (c === 'meetings') x.meetings.push(v); else { Object.assign(x, { settings: v.settings || {}, lastUpdate: v.lastUpdate || null, best: v.best || null, moved: !!v.moved, blocks: v.blocks || [], seen: v.seen || {} }); S.meta.owner = v.owner || 'Me'; }
    }
    S.workstreams.sort(by); S.actions.sort(by); return M.settle(M.normalise(S));
  }

  /* Two people's changes to one thing, put together field by field against the last version both sides knew (b). Lists go item
     by item, so a note added on the phone and a follow-up added on the laptop both live. `win` settles a straight clash. */
  const same = (a, b) => stable(a) === stable(b), isO = v => !!v && typeof v === 'object' && !Array.isArray(v), tag = v => isO(v) ? v.id ?? v.name ?? (v.text ? (v.date || '') + v.text : stable(v)) : stable(v);
  function blend(b, l, r, win = 'l') {
    if (same(l, r) || b !== undefined && same(r, b)) return l; if (b !== undefined && same(l, b)) return r;
    if (isO(l) && isO(r)) { const o = {}; for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = blend(isO(b) ? b[k] === undefined ? null : b[k] : undefined, l[k] ?? null, r[k] ?? null, win); if (v !== undefined) o[k] = v; } return o; }
    if (Array.isArray(l) && Array.isArray(r)) {
      const B = new Map((Array.isArray(b) ? b : []).map(v => [tag(v), v])), L = new Map(l.map(v => [tag(v), v])), R = new Map(r.map(v => [tag(v), v])), out = [];
      for (const k of new Set([...R.keys(), ...L.keys()])) { const x = L.get(k), y = R.get(k), z = B.get(k); if (x !== undefined && y !== undefined) out.push(blend(z, x, y, win)); else { const v = x ?? y; if (z === undefined || !same(v, z)) out.push(v); } }   // in one list only: new or changed, keep it; untouched, the other side deleted it
      return out;
    }
    return win === 'l' ? l ?? r : r ?? l;
  }
  const mix = (b, l, r, win) => stable(blend(b === undefined ? undefined : JSON.parse(b), JSON.parse(l), JSON.parse(r), win));

  /* Bring this side, the database, and what both agreed on last time (the shadow) together. */
  function merge() {
    if (st.mode !== 'mine' || !remote) return; if (busy) { again = true; return; } if (!remote.size || first) st.shadow = {}; first = false;
    const B = st.shadow; let L = flat(st.S), took = 0; queue.clear();
    const clash = [...L].filter(([k, l]) => B[k] === undefined && remote.has(k) && remote.get(k) !== l && /^(tasks|meetings)/.test(k) && JSON.parse(l).title !== JSON.parse(remote.get(k)).title).map(([k]) => k);
    if (clash.length) { renumber(clash); L = flat(st.S); took++; } const out = new Map(L);
    for (const k of new Set([...L.keys(), ...remote.keys(), ...Object.keys(B)])) {
      const l = L.get(k), r = remote.get(k), b = B[k]; if (l === r) { if (r) B[k] = r; else delete B[k]; continue; }
      const v = b === undefined ? l && r ? mix(undefined, l, r, 'r') : l || r : l === b ? r : r === b ? l : l && r ? mix(b, l, r, 'l') : l || r;   // changed here and deleted there: the change stays
      if (v !== l) { v ? out.set(k, v) : out.delete(k); took++; } if (v !== r) queue.set(k, v || null); if (r) B[k] = r; else delete B[k];
    }
    if (took) put2(out); save(); if (took) st.changed('sync'); flush();
  }
  const put2 = m => { const was = M.ext(st.S).sample; st.S = unflat(m); if (was) M.ext(st.S).sample = was; };
  /* A last resort: two devices, apart, gave different things the same number. Keep both; this side's gets a new one. */
  function renumber(keys) {
    const S = st.S, x = M.ext(S); for (const k of keys) { const task = k.startsWith('tasks'), o = (task ? S.actions : x.meetings).find(q => safe(q.id) === k.split('/')[1]), old = o.id; do o.id = `${task ? 'A' : 'E'}-${M.stamp()}`; while (remote.has(k.split('/')[0] + '/' + o.id)); if (x.repeat[old] != null) { x.repeat[o.id] = x.repeat[old]; delete x.repeat[old]; } if (x.snooze[old]) { x.snooze[o.id] = x.snooze[old]; delete x.snooze[old]; } } M.settle(S);
  }
  async function flush() {
    if (busy || !db) return; if (!queue.size) { say('on'); return; } busy = true; say('saving');
    while (queue.size && db && !again) {
      const [k, v] = queue.entries().next().value;
      try { await (v ? db.doc(k).set(JSON.parse(v)) : db.doc(k).delete()); queue.delete(k); acked.set(k, { was: remote?.get(k), v, at: Date.now() }); if (v) { st.shadow[k] = v; remote?.set(k, v); } else { delete st.shadow[k]; remote?.delete(k); } wait = 2000; }
      catch (e) {
        if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument', 'quota_exceeded'].includes(e?.code)) { st.error = e.code; db = null; say('off'); break; }
        say('waiting'); setTimeout(() => { busy = again = false; merge(); }, wait + Math.random() * 500); wait = Math.min(wait * 2, 6e4); save(); return;   // then look again before writing: the other device may have been busy
      }
    }
    busy = false; save(); if (again) { again = false; merge(); } else if (db) say('on');
  }
  const say = s => { if (st.sync !== s) { st.sync = s; st.changed('status'); } };

  async function connect() {
    let ns = null; try { ns = await window.claude?.use?.('db'); } catch {} if (!ns) return; db = ns; remote = null; let given = st.given; const fresh = new Set(), parts = {}; say('loading');
    const slow = setTimeout(() => { if (fresh.size < COL.length) say('waiting'); }, 1e4);
    try { db.collection('inbox').onSnapshot(q => { st.inbox = q.docs.map(d => ({ id: d.id, ...d.data() })); st.changed('links'); }, () => { }); } catch { }      // what a morning routine left for you to say yes or no to
    for (const c of COL) db.collection(c).onSnapshot(q => {
      if (q.metadata.fromCache && !fresh.has(c)) return; if (q.metadata.hasPendingWrites) return; fresh.add(c);
      parts[c] = new Map(q.docs.map(d => [c + '/' + d.id, stable(d.data())])); if (fresh.size < COL.length) return; clearTimeout(slow);
      remote = new Map(COL.flatMap(k => [...parts[k]])); for (const [k, a] of acked) { if (Date.now() - a.at > 2e4) acked.delete(k); else if (remote.get(k) === a.was && a.was !== a.v) a.v ? remote.set(k, a.v) : remote.delete(k); }   // news from before our own last write
      if (busy) { again = true; return; } const has = [...remote.keys()].some(k => k.startsWith('projects/') || k.startsWith('tasks/'));
      if (st.mode === 'sample' && has && !get('chose')) { st.mode = 'mine'; st.shadow = {}; st.S = load('mine') || M.blank(); if (!get('mine')) st.S = unflat(remote); st.changed('switch'); }
      if (given && !has && !/"moved":true/.test(remote.get('app/main'))) first = true; given = false;   // a page that arrived with data inside fills a database that has never held any   // a new device: open on the real thing
      if (st.mode === 'mine') merge(); else say('on');
    }, e => { clearTimeout(slow); st.error = e?.code || ''; db = null; remote = null; say('off'); });
  }

  const load = mode => { const d = get(mode); if (!d?.S) return null; if (mode === 'mine') st.shadow = d.shadow || {}; st.rev = get('rev'); try { return M.settle(M.normalise(d.S)); } catch { return null; } };
  const save = () => {
    const d = st.mode === 'mine' ? { S: st.S, shadow: st.shadow } : { S: st.S, day: C.today() }; let ok = put(st.mode, d); if (!ok && st.mode === 'mine') { put('sample', null); ok = put('mine', d); }
    if (ok) put('rev', st.rev = Math.random().toString(36).slice(2)); put('mode', st.mode); if (st.local !== ok) { st.local = ok; st.changed('local'); }
  };
  /* Another tab may have saved since we last looked. Take its version before changing anything. */
  function adopt() { if (!st.local || get('rev') === st.rev) return false; const S = load(st.mode); if (S) st.S = S; return !!S; }
  /* Your own data, whichever week is on the screen. */
  /* Permission to use a connector belongs to this browser's own data. It never comes in with a file, or from the made-up week. */
  const bare = S => { delete M.settings(S).links; return S; };
  const own = () => { if (st.mode === 'mine') return st.S; const d = get('mine'); return d?.S ? M.settle(M.normalise(d.S)) : null; };
  /* The made-up week, keeping whatever you chose for sound and motion. */
  const made = was => { const S = GP.sample(), q = was && M.settings(was); if (q) { M.settings(S).sound = q.sound; M.settings(S).calm = q.calm; } return S; };
  function boot(given) {
    st.local = put('here', 1); st.mode = get('mode') || 'sample'; const old = get('mine')?.S; if (given && (!old || !old.actions.length && old.workstreams.length < 2 && !M.ext(old)?.moved)) { st.given = true; st.S = bare(M.settle(M.normalise(given))); delete M.ext(st.S).sample; M.ext(st.S).moved = true; st.mode = 'mine'; st.shadow = Object.fromEntries(flat(st.S)); save(); }   // the copy in the page is only a starting point: anything newer in the database wins
    else if (st.mode === 'mine') st.S = load('mine') || M.blank();
    else { const d = get('sample'), was = load('sample'); st.S = d?.day === C.today() && was || made(was); }   // the made-up week starts again every morning
    connect();
  }
  /* Every change goes through here, so every change can be undone: an undo puts back only what that change touched. */
  function commit(fn, quiet) {
    adopt(); const was = quiet ? null : flat(st.S), r = fn(st.S); M.settle(st.S);
    if (!quiet) { const now = flat(st.S), d = []; for (const k of new Set([...was.keys(), ...now.keys()])) if (was.get(k) !== now.get(k)) d.push([k, was.get(k), now.get(k)]); if (d.length) { st.undo.push(d); if (st.undo.length > 30) st.undo.shift(); } }
    save(); push(); st.changed('data'); return r;
  }
  function undo() {
    const d = st.undo.pop(); if (!d) return false; adopt(); const m = flat(st.S);
    for (const [k, was, now] of d) { const c = m.get(k), v = c === now || !c || !was ? was : mix(now, c, was, 'r'); v ? m.set(k, v) : m.delete(k); } put2(m); save(); push(); st.changed('data'); return true;
  }
  const push = () => { if (st.mode === 'mine' && remote) merge(); };
  function use(mode, S) {
    save(); st.undo = []; put('chose', 1); const was = st.S; st.mode = mode; st.S = S ? M.settle(M.normalise(S)) : mode === 'sample' ? made(was) : load('mine') || (b => { if (was) Object.assign(M.settings(b), M.settings(was)); return bare(b); })(M.blank()); if (mode === 'mine') delete M.ext(st.S).sample; save(); push(); st.changed('data');
  }
  const hasMine = () => !!get('mine');
  GP.store = Object.assign(st, { bare, made, adopt, own, blend, stable, get, put, boot, commit, undoLast: undo, use, hasMine, flat, unflat, merge, flush, save });
})(globalThis.GP ??= {});

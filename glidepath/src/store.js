/* store.js: keeps your data. Always in this browser; also in the page's own private database when Claude provides one,
   so phone and laptop stay in step. Sample data never leaves the browser.

   Database layout (one small document per item, so two devices can edit different things at once):
     projects/<id>   a workstream, plus glide:{ customer, landing, criteria }
     tasks/<id>      an action, plus snooze
     meetings/<id>   a meeting
     app/main        settings, lastUpdate, best
   To change data from a Claude chat, edit those documents. Never republish the page just to change data. */
(GP => {
  const C = GP.core, M = GP.model, K = 'glidepath:', COL = ['projects', 'tasks', 'meetings', 'app'];
  const get = k => { try { return JSON.parse(localStorage.getItem(K + k)); } catch { return null; } };
  const put = (k, v) => { try { v == null ? localStorage.removeItem(K + k) : localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } };
  const stable = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, x[k]])) : x);
  const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ a >>> 15) >>> 0).toString(36) + ((b ^ b >>> 13) >>> 0).toString(36); };
  const safe = id => String(id).replace(/[^\w-]/g, '_').slice(0, 150) || 'x';

  const st = { S: null, mode: 'sample', sync: 'off', shadow: {}, undo: [], changed: () => {}, error: '' };
  let db = null, remote = null, queue = new Map(), busy = false, again = false, wait = 2000;

  /* One string per item, in a fixed key order, so "has this changed?" is a plain comparison. */
  function flat(S) {
    const m = new Map(), x = M.ext(S), set = (c, id, v) => m.set(c + '/' + safe(id), stable(v));
    for (const w of S.workstreams) { const { health, health_reason, next_action_id, ...rest } = w; set('projects', w.id, { ...rest, glide: { customer: x.customers[w.id] || null, landing: x.landings[w.id] || null, criteria: x.criteria[w.id] || null } }); }
    for (const a of S.actions) set('tasks', a.id, { ...a, snooze: x.snooze[a.id] || null });
    for (const e of x.meetings) set('meetings', e.id, e);
    set('app', 'main', { settings: x.settings, lastUpdate: x.lastUpdate, best: x.best || null, owner: S.meta.owner }); return m;
  }
  function unflat(m) {
    const S = M.blank(), x = M.ext(S), by = (a, b) => a.id < b.id ? -1 : 1; S.workstreams = [];
    for (const [k, s] of m) {
      const v = JSON.parse(s), c = k.split('/')[0];
      if (c === 'projects') { const { glide = {}, ...w } = v; S.workstreams.push(w); if (glide.customer) x.customers[w.id] = glide.customer; if (glide.landing) x.landings[w.id] = glide.landing; if (glide.criteria) x.criteria[w.id] = glide.criteria; }
      else if (c === 'tasks') { const { snooze, ...a } = v; S.actions.push(a); if (snooze) x.snooze[a.id] = snooze; }
      else if (c === 'meetings') x.meetings.push(v); else { Object.assign(x, { settings: v.settings || {}, lastUpdate: v.lastUpdate || null, best: v.best || null }); S.meta.owner = v.owner || 'Me'; }
    }
    S.workstreams.sort(by); S.actions.sort(by); return M.settle(M.normalise(S));
  }

  /* Three-way merge: what's here, what's in the database, and what both agreed on last time (the shadow). */
  function merge() {
    if (st.mode !== 'mine' || !remote) return; const B = st.shadow; let L = flat(st.S), took = 0; queue.clear();
    const clash = [...L].filter(([k, l]) => !B[k] && remote.has(k) && remote.get(k) !== l && /^(tasks|meetings)/.test(k) && JSON.parse(l).title !== JSON.parse(remote.get(k)).title).map(([k]) => k);
    if (clash.length) { renumber(clash); L = flat(st.S); took++; } const out = new Map(L);
    for (const k of new Set([...L.keys(), ...remote.keys(), ...Object.keys(B)])) {
      const l = L.get(k), r = remote.get(k), hl = l && hash(l), hr = r && hash(r), b = B[k];
      if (hl === hr) { if (hr) B[k] = hr; else delete B[k]; continue; }
      const mine = l && r && !b && /^(app|projects\/TASKS)/.test(k) ? false : l ? hl !== b : hr === b;   // did this side change it?
      if (mine) queue.set(k, l || null); else { r ? (out.set(k, r), B[k] = hr) : (out.delete(k), delete B[k]); took++; }
    }
    if (took) { st.S = unflat(out); st.undo = []; } save(); if (took) st.changed('sync'); flush();
  }
  /* Two devices, apart, both called something A-102. Keep both: this side's gets the next free number. */
  function renumber(keys) {
    const S = st.S, x = M.ext(S), used = [...L0(), ...remote.keys()].map(k => +(/-(\d+)$/.exec(k)?.[1] || 0)); let n = Math.max(100, ...used);
    for (const k of keys) { const list = k.startsWith('tasks') ? S.actions : x.meetings, o = list.find(q => safe(q.id) === k.split('/')[1]), old = o.id, id = o.id = old.replace(/-?\d*$/, '') + '-' + ++n; if (list !== S.actions) continue; for (const a of S.actions) if (a.depends_on && !B0('tasks/' + safe(a.id))) a.depends_on = a.depends_on.map(d => d === old ? id : d); if (x.snooze[old]) { x.snooze[id] = x.snooze[old]; delete x.snooze[old]; } }
    M.settle(S);
  }
  const L0 = () => flat(st.S).keys(), B0 = k => st.shadow[k];
  async function flush() {
    if (busy || !db || !queue.size) { if (!queue.size && db && st.sync !== 'off') say('on'); return; } busy = true; say('saving');
    while (queue.size && db) {
      const [k, v] = queue.entries().next().value;
      try { await (v ? db.doc(k).set(JSON.parse(v)) : db.doc(k).delete()); if (queue.get(k) === v) queue.delete(k); if (v) { st.shadow[k] = hash(v); remote?.set(k, v); } else { delete st.shadow[k]; remote?.delete(k); } wait = 2000; }
      catch (e) {
        if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'invalid_argument', 'quota_exceeded'].includes(e?.code)) { st.error = e.code; db = null; say('off'); break; }
        say('waiting'); setTimeout(() => { busy = false; flush(); }, wait + Math.random() * 500); wait = Math.min(wait * 2, 6e4); save(); return;
      }
    }
    busy = false; save(); if (db) say('on'); if (again) { again = false; merge(); }
  }
  const say = s => { if (st.sync !== s) { st.sync = s; st.changed('status'); } };

  async function connect() {
    let ns = null; try { ns = await window.claude?.use?.('db'); } catch {} if (!ns) return; db = ns; remote = null; const fresh = new Set(), parts = {}; say('loading');
    const slow = setTimeout(() => { if (fresh.size < COL.length) say('waiting'); }, 1e4);
    for (const c of COL) db.collection(c).onSnapshot(q => {
      if (q.metadata.fromCache && !fresh.has(c)) return; if (q.metadata.hasPendingWrites) return; fresh.add(c);
      parts[c] = new Map(q.docs.map(d => [c + '/' + d.id, stable(d.data())])); if (fresh.size < COL.length) return; clearTimeout(slow);
      remote = new Map(COL.flatMap(k => [...parts[k]])); if (busy) { again = true; return; } const has = [...remote.keys()].some(k => k.startsWith('projects/') || k.startsWith('tasks/'));
      if (st.mode === 'sample' && has && !get('chose')) { st.mode = 'mine'; st.shadow = {}; st.S = load('mine') || M.blank(); if (!get('mine')) st.S = unflat(remote); st.changed('sync'); }   // a new device: open on the real thing
      if (st.mode === 'mine') merge(); else say('on');
    }, e => { clearTimeout(slow); st.error = e?.code || ''; db = null; remote = null; say('off'); });
  }

  const load = mode => { const d = get(mode); if (!d?.S) return null; if (mode === 'mine') st.shadow = d.shadow || {}; try { return M.settle(M.normalise(d.S)); } catch { return null; } };
  const save = () => { st.local = put(st.mode, st.mode === 'mine' ? { S: st.S, shadow: st.shadow } : { S: st.S, day: C.today() }); put('mode', st.mode); };
  /* The made-up week, keeping whatever you chose for sound and motion. */
  const made = was => { const S = GP.sample(), q = was && M.settings(was); if (q) { M.settings(S).sound = q.sound; M.settings(S).calm = q.calm; } return S; };
  function boot(given) {
    st.local = put('here', 1); st.mode = get('mode') || 'sample'; if (given && !get('mine')) { st.S = M.settle(M.normalise(given)); delete M.ext(st.S).sample; st.mode = 'mine'; st.shadow = {}; save(); }
    else if (st.mode === 'mine') st.S = load('mine') || M.blank();
    else { const d = get('sample'), was = load('sample'); st.S = d?.day === C.today() && was || made(was); }   // the made-up week starts again every morning
    connect();
  }
  /* Every change goes through here, so every change can be undone. */
  function commit(fn, quiet) { const before = JSON.stringify(st.S), r = fn(st.S); M.settle(st.S); if (!quiet) { st.undo.push(before); if (st.undo.length > 30) st.undo.shift(); } save(); push(); st.changed('data'); return r; }
  function undo() { const s = st.undo.pop(); if (!s) return false; st.S = M.settle(M.normalise(JSON.parse(s))); save(); push(); st.changed('data'); return true; }
  const push = () => { if (st.mode === 'mine' && remote && !busy) merge(); else if (busy) setTimeout(push, 700); };
  function use(mode, S) {
    save(); st.undo = []; put('chose', 1); const was = st.S; st.mode = mode; st.S = S ? M.settle(M.normalise(S)) : mode === 'sample' ? made(was) : load('mine') || (b => { if (was) Object.assign(M.settings(b), M.settings(was)); return b; })(M.blank()); if (mode === 'mine') delete M.ext(st.S).sample; save(); push(); st.changed('data');
  }
  const hasMine = () => !!get('mine');
  GP.store = Object.assign(st, { made, get, put, boot, commit, undoLast: undo, use, hasMine, flat, unflat, merge, flush, save });
})(globalThis.GP ??= {});

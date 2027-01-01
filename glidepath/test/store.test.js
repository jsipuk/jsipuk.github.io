// node test/store.test.js: two devices, one database that answers late, fails and drops out. Nothing may be lost.
const assert = require('node:assert'), fs = require('fs'), path = require('path'), wait = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; const ok = (v, m) => { checks++; assert.ok(v, m); }, eq = (a, b, m) => { checks++; assert.deepStrictEqual(a, b, m); };

/* The database: documents by path, snapshots to every listener, a cached first answer, and faults on demand. */
function cloud() {
  const docs = new Map(), subs = new Set(), c = { docs, writes: 0, fail: 0, code: 'unavailable', delay: 3, silent: false };
  const snap = (col, meta) => ({ docs: [...docs].filter(([k]) => k.startsWith(col + '/')).map(([k, v]) => ({ id: k.split('/')[1], data: () => Object.freeze(JSON.parse(v)) })), metadata: { fromCache: false, hasPendingWrites: false, ...meta } });
  const tell = col => { for (const s of subs) if (s.col === col) setTimeout(() => subs.has(s) && !c.silent && s.next(snap(col)), c.delay); };
  c.open = () => ({ doc: p => { assert.match(p, /^[\w-]+\/[\w-]+$/, p); const run = f => new Promise((yes, no) => setTimeout(() => { if (c.fail > 0) { c.fail--; return no({ code: c.code }); } c.writes++; f(); tell(p.split('/')[0]); yes(); }, c.delay)); return { set: v => run(() => docs.set(p, JSON.stringify(v))), delete: () => run(() => docs.delete(p)) }; },
    collection: col => ({ onSnapshot(next, err) { const s = { col, next, err }; subs.add(s); setTimeout(() => next({ docs: [], metadata: { fromCache: true, hasPendingWrites: false } }), 1); if (!c.silent) setTimeout(() => next(snap(col)), c.delay); return () => subs.delete(s); } }) });
  return c;
}
/* A device: its own storage and its own copy of the scripts. */
function device(db, at = '2027-01-04T09:45', mem = {}) {
  const vm = require('vm'), Real = Date, fixed = new Real(at).getTime(), box = { console, setTimeout, clearTimeout, Math, JSON, Intl, localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { if (mem.full) throw Error('full'); mem[k] = String(v); }, removeItem: k => { delete mem[k]; } } };
  box.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(fixed); } static now() { return fixed; } }; box.window = box; box.globalThis = box; if (db) box.claude = { use: async n => n === 'db' ? db.open() : null }; vm.createContext(box);
  for (const f of ['core', 'model', 'sample', 'store']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', f + '.js'), 'utf8'), box); box.GP.mem = mem; return box.GP;
}
const titles = g => g.store.S.actions.filter(a => a.status === 'open').map(a => a.title).sort(), addTask = (g, t) => g.store.commit(S => S.actions.push(g.model.action({ id: g.model.nextId(S, 'A'), title: t })));

(async () => {
  { const g = device(); g.store.boot(); eq(g.store.mode, 'sample'); ok(titles(g).length > 20); ok(g.store.local, 'says it can save'); g.store.use('mine'); eq(titles(g), []); addTask(g, 'one'); const h = device(null, undefined, g.mem); h.store.boot(); eq(h.store.mode, 'mine'); eq(titles(h), ['one'], 'a reload keeps it'); }
  { const db = cloud(), g = device(db); g.store.boot(); await wait(60); eq(db.writes, 0, 'sample data never reaches the database'); eq(g.store.sync, 'on'); g.store.commit(S => { S.actions[0].title = 'changed'; }); await wait(40); eq(db.writes, 0);
    g.store.use('mine'); addTask(g, 'from the laptop'); await wait(120); ok(db.docs.has('tasks/A-101')); const n = db.writes; await wait(80); eq(db.writes, n, 'goes quiet once it has saved');
    const p = device(db); p.store.boot(); await wait(80); eq(p.store.mode, 'mine', 'a new phone opens on the real thing'); eq(titles(p), ['from the laptop']);
    addTask(p, 'from the phone'); await wait(120); eq(titles(g), ['from the laptop', 'from the phone'], 'the laptop sees it');
    g.store.commit(S => { S.actions[0].status = 'done'; }); p.store.commit(S => { S.actions[1].title = 'from the phone, edited'; }); await wait(200); eq(titles(g), ['from the phone, edited']); eq(titles(p), ['from the phone, edited'], 'both edits survive');
    g.store.commit(S => { S.actions = S.actions.filter(a => a.title !== 'from the phone, edited'); }); await wait(150); eq(titles(p), [], 'a deletion travels'); g.store.undoLast(); await wait(200); eq(titles(p), ['from the phone, edited'], 'and so does undoing it'); }
  { const db = cloud(), g = device(db); g.store.boot(); await wait(40); g.store.use('mine'); db.fail = 1; addTask(g, 'through a fault'); await wait(3200); ok([...db.docs.values()].some(v => v.includes('through a fault')), 'tries again after a fault'); eq(g.store.sync, 'on'); }
  { const db = cloud(), a = device(db); a.store.boot(); await wait(40); a.store.use('mine'); addTask(a, 'shared'); await wait(100); const mem = { ...a.mem }, off = device(null, undefined, mem); off.store.boot(); addTask(off, 'written on a plane'); off.store.commit(S => { S.actions.find(t => t.title === 'shared').title = 'shared, edited offline'; }); addTask(a, 'written meanwhile'); await wait(120);
    const back = device(db, undefined, mem); back.store.boot(); await wait(250); ok(titles(back).includes('shared, edited offline')); ok(titles(a).includes('shared, edited offline'), 'offline edits arrive'); await wait(200); for (const d of [a, back]) eq(titles(d), ['shared, edited offline', 'written meanwhile', 'written on a plane'], 'two devices used the same number apart and both tasks live'); eq(new Set(back.store.S.actions.map(t => t.id)).size, 3); const n = db.writes; await wait(150); eq(db.writes, n, 'and then it settles'); }
  { const db = cloud(), a = device(db); a.store.boot(); await wait(40); a.store.use('mine'); a.store.commit(S => { a.model.settings(S).start = '08:00'; }); await wait(100); const b = device(db); b.store.boot(); b.store.use('mine'); await wait(150); eq(b.model.settings(b.store.S).start, '08:00', 'a new device takes your hours, never resets them'); eq(a.model.settings(a.store.S).start, '08:00'); }
  { const g = device(); g.store.boot(); g.model.settings(g.store.S).sound = false; g.store.use('sample'); eq(g.model.settings(g.store.S).sound, false, 'a reset keeps your sound setting'); g.store.use('mine'); eq(g.model.settings(g.store.S).sound, false); }
  { const db = cloud(), g = device(db); g.store.boot(); await wait(40); g.store.use('mine'); db.fail = 99; db.code = 'revoked'; addTask(g, 'kept here'); await wait(60); eq(g.store.sync, 'off'); eq(titles(g), ['kept here']); eq(JSON.parse(g.mem['glidepath:mine']).S.actions.length, 1, 'still saved in the browser'); }
  { const db = cloud(); db.silent = true; const g = device(db); g.store.boot(); await wait(30); g.store.use('mine'); addTask(g, 'no answer yet'); await wait(60); eq(db.writes, 0, 'never writes before the first real answer'); }
  { const g = device(); g.mem.full = true; g.store.boot(); ok(!g.store.local, 'owns up when it can’t save'); addTask(g, 'x'); ok(titles(g).includes('x')); }
  { const g = device(); g.store.boot(); const S = JSON.parse(JSON.stringify(g.store.S)), h = device(); h.store.boot(S); eq(h.store.mode, 'mine', 'a moved page opens on the data inside it'); ok(!h.model.ext(h.store.S).sample); const again = device(null, undefined, h.mem); again.store.commit; again.store.boot(S); eq(again.store.mode, 'mine'); addTask(again, 'newer'); const third = device(null, undefined, again.mem); third.store.boot(S); ok(titles(third).includes('newer'), 'and never overwrites newer work with it'); }
  { const g = device(null, '2027-01-04T09:45'); g.store.boot(); g.store.commit(S => { S.actions[0].title = 'scribble'; }); const same = device(null, '2027-01-04T17:00', g.mem); same.store.boot(); ok(same.store.S.actions.some(a => a.title === 'scribble')); const next = device(null, '2027-01-05T09:00', g.mem); next.store.boot(); ok(!next.store.S.actions.some(a => a.title === 'scribble'), 'the made-up week resets overnight'); }
  console.log(`${checks} store checks passed`);
})().catch(e => { console.error(e.message, '\n', e.stack.split('\n').slice(1, 4).join('\n')); process.exit(1); });

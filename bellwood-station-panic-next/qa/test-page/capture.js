(() => {
  // Test page only. Saves each trip, the sound state and any page error to this private page's own
  // database, so Claude can review phone sessions. The game sends nothing; it only fires
  // 'bellwood:log' in the page. Same approach as Lowbridge's test page.
  const queue = [];
  let db = null, count = 0, errors = 0;
  const session = Math.random().toString(36).slice(2, 10);
  const context = () => ({
    at: new Date().toISOString(), session, build: 'test-copy-6',
    screen: innerWidth + 'x' + innerHeight, browser: navigator.userAgent.slice(0, 200),
  });
  const write = ([collection, row]) => { try { db.collection(collection).add(row).catch(() => {}); } catch { /* best effort */ } };
  const keep = (collection, row) => {
    const item = [collection, JSON.parse(JSON.stringify({ ...row, ...context() }))];
    if (db) write(item); else if (queue.length < 60) queue.push(item);
  };
  addEventListener('bellwood:log', (e) => { if (count++ < 400) keep(e.detail.type === 'trip' ? 'trips' : 'events', e.detail); });
  const onError = (message) => { if (errors++ < 20) keep('errors', { message: String(message).slice(0, 500) }); };
  addEventListener('error', (e) => onError(e.message + ' ' + (e.lineno || '')));
  addEventListener('unhandledrejection', (e) => onError(e.reason?.stack || e.reason));
  window.claude?.use?.('db').then((d) => {
    if (!d) return;
    db = d;
    window.bellwoodLogging = true; // The title screen then says PLAY LOG ON.
    while (queue.length) write(queue.shift());
  }).catch(() => {});
})();

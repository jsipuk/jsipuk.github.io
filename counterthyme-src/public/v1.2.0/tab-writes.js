export function revision(raw) {
  try {
    const number = JSON.parse(raw)?.revision;
    return Number.isSafeInteger(number) && number > 0 ? number : 0;
  } catch {
    return 0;
  }
}

// Local storage may reach a second renderer after the browser grants it a Web
// Lock. Publish the committed revision in the lock manager before handing over
// the write lock. A reader can then wait for actual visibility without sleeping.
export function mealWriter(key, read) {
  const prefix = key + '/published/';
  let published;
  function withdraw() {
    published?.release();
    published = null;
  }
  window.addEventListener('storage', event => {
    if (published && (event.key === key || event.key === null) && read() !== published.raw) withdraw();
  });
  window.addEventListener('pagehide', withdraw);
  document.addEventListener('freeze', withdraw);

  async function publish(raw) {
    withdraw();
    const name = prefix + revision(raw);
    await new Promise((ready, reject) => {
      navigator.locks.request(name, { mode: 'shared' }, () => new Promise(release => {
        published = { name, raw, release };
        ready();
      })).catch(reject);
    });
  }

  async function waitForVisibleWrite() {
    for (;;) {
      const { held } = await navigator.locks.query();
      const latest = Math.max(0, ...held.filter(lock => lock.name.startsWith(prefix) &&
        lock.name !== published?.name).map(lock => Number(lock.name.slice(prefix.length))));
      const raw = read();
      if (raw === undefined || revision(raw) >= latest) return;
      // A legacy writer or a closed tab can also withdraw the advertised revision.
      const abort = new AbortController();
      try {
        const visible = new Promise(resolve => {
          const check = () => {
            const value = read();
            if (value === undefined || revision(value) >= latest) resolve();
          };
          window.addEventListener('storage', check, { signal: abort.signal });
          check();
        });
        await Promise.race([visible,
          navigator.locks.request(prefix + latest, { signal: abort.signal }, () => {})]);
      } finally {
        abort.abort();
      }
    }
  }

  return async function withLock(change) {
    let applied = false;
    try {
      if (navigator.locks) {
        await navigator.locks.request(key, async () => {
          await waitForVisibleWrite();
          const before = read();
          applied = true;
          change();
          const after = read();
          if (after !== before && revision(after)) await publish(after);
        });
        return;
      }
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
    }
    if (!applied) change();
  };
}

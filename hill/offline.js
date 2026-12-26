/* offline.js — keeps a copy of the page on the device, so it opens with no signal. See sw.js. */
if ('serviceWorker' in navigator && window.self === window.top && /^(jsip\.uk|localhost|127\.0\.0\.1)$/.test(location.hostname)) addEventListener('load', () => {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.ready.then(r => { if (r.active) r.active.postMessage('refill'); }).catch(() => { });
});

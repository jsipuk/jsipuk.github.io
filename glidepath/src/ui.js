/* ui.js: the small machinery under the screens. Patch the page in place, sheets, toasts, icons, copy and save. */
(GP => {
  const esc = GP.core.esc, $ = (s, r = document) => r.querySelector(s);

  /* Make an element match some HTML without rebuilding it, so typing, focus and scrolling survive a redraw. */
  function patch(el, html) { const t = document.createElement('template'); t.innerHTML = html; morph(el, t.content); }
  function morph(a, b) {
    let at = a.firstChild;
    for (const n of [...b.childNodes]) {
      const k = n.dataset?.k, m = k ? [...a.children].find(c => c.dataset.k === k) : at && !at.dataset?.k && at.nodeName === n.nodeName && at.className === n.className ? at : null;
      if (!m) { a.insertBefore(n, at); continue; } if (m === at) at = at.nextSibling; else a.insertBefore(m, at);
      if (m.nodeType === 3) { if (m.data !== n.data) m.data = n.data; } else if (m.nodeType === 1) sync(m, n);
    }
    while (at) { const x = at.nextSibling; at.remove(); at = x; }
  }
  function sync(m, n) {
    for (const { name } of [...m.attributes]) if (!n.hasAttribute(name) && !(name === 'open' && m.tagName === 'DETAILS')) m.removeAttribute(name);
    for (const { name, value } of [...n.attributes]) if (m.getAttribute(name) !== value && !(name === 'open' && m.tagName === 'DETAILS')) m.setAttribute(name, value);
    const typing = m === document.activeElement && /INPUT|TEXTAREA|SELECT/.test(m.tagName);
    if (m.tagName === 'TEXTAREA') { if (!typing && m.defaultValue !== n.defaultValue) m.value = m.defaultValue = n.defaultValue; return; }
    if (m.tagName === 'INPUT' && !typing) { if (m.type === 'checkbox' || m.type === 'radio') m.checked = n.hasAttribute('checked'); else if (m.type !== 'file' && m.type !== 'range') m.value = n.getAttribute('value') || ''; }
    if (!typing) morph(m, n);
  }

  const P = {
    now: '<path d="M12 20V4M5 11l7-7 7 7"/>', week: '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3v4M15.5 3v4"/>', add: '<path d="M12 5v14M5 12h14"/>',
    plane: '<path fill="currentColor" stroke="none" d="M12 1.8c.9 0 1.5 1.1 1.5 2.7v4.7l8.2 4.9v2l-8.2-2.5v4.5l2.4 1.8v1.6L12 20.4l-3.9 1.1v-1.6l2.4-1.8v-4.5l-8.2 2.5v-2l8.2-4.9V4.5c0-1.6.6-2.7 1.5-2.7z"/>',
    land: '<path fill="currentColor" stroke="none" d="M3 20h18v2H3zM2.6 7.4l1.5-.4 1.6 2.3 4.6 1.2L8.3 3.6l1.9.5 4.7 7.6 4.6 1.2c1.2.3 2 1.3 1.7 2.3-.2.9-1.2 1.2-2.4.9L4.2 12.3z"/>',
    wait: '<path d="M4 5h16v11H11l-4.5 4V16H4z"/>', people: '<path d="M8.5 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.400zM2.5 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 11.500a2.8 2.8 0 1 0-.7-5.500M17 14.300c2.7.3 4.5 2.5 4.5 5.7"/>',
    clock: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.500l3.5 2"/>', moon: '<path d="M20 14.500A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.500z"/>', tick: '<path d="M4.5 12.500l5 5 10-11"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', go: '<path d="M9 5l7 7-7 7"/>', sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>'
  };
  const icon = (n, s = 24) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true">${P[n]}</svg>`;

  /* One sheet at a time: up from the bottom on a phone, in from the side on a laptop. */
  let sheetView = null, opener = null;
  const box = () => $('#sheet');
  function sheet(view) { const d = box(); if (!d.open) opener = document.activeElement; sheetView = view; const v = view(); if (d.open && d.firstElementChild?.dataset.k === (v.k || 'pane')) patch(d, frame(v)); else { d.innerHTML = frame(v); d.scrollTop = 0; } if (!d.open) { d.showModal ? d.showModal() : d.setAttribute('open', ''); d.scrollTop = 0; } const f = d.querySelector('[data-first]'); if (f) f.focus(); }
  const frame = v => `<div class="pane" data-k="${esc(v.k || 'pane')}"><header><h2 tabindex="-1">${v.title}</h2><button class="icon" data-do="close" aria-label="Close">${icon('x')}</button></header>${v.html}</div>`;
  const redraw = () => { if (sheetView && box().open) { const v = sheetView(); v ? patch(box(), frame(v)) : close(); } };
  function close() { const d = box(); sheetView = null; if (d.open) d.close ? d.close() : d.removeAttribute('open'); if (opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; }

  let hush; function toast(text, act, go) { const t = $('#toast'); clearTimeout(hush); t.innerHTML = `<span>${esc(text)}</span>${act ? `<button>${esc(act)}</button>` : ''}`; t.classList.add('on'); const b = t.querySelector('button'); if (b) b.onclick = () => { t.classList.remove('on'); go(); }; hush = setTimeout(() => t.classList.remove('on'), act ? 7000 : 3500); }

  const quiet = () => $('#toast').classList.remove('on');

  async function copy(text, html) {
    try { if (html && window.ClipboardItem && navigator.clipboard?.write) { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]); return true; } } catch { }
    try { await navigator.clipboard.writeText(text); return true; } catch { }
    const host = box().open ? box() : document.body, a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; host.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); return ok;
  }
  /* Inside Claude a file has to go through its own save prompt; anywhere else it's an ordinary download. */
  async function save(filename, data) {
    let d = null; try { d = await Promise.race([window.claude?.use?.('downloads'), new Promise(r => setTimeout(r, 4000, null))]); } catch { }
    if (d) { try { await d.save({ filename, data }); return 'saved'; } catch (e) { return e?.code === 'declined' ? 'declined' : e?.code === 'rate_limited' ? 'busy' : 'failed'; } }
    if (window.claude?.use) return 'failed'; const u = URL.createObjectURL(new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3e4); return 'saved';
  }
  GP.ui = { $, patch, icon, sheet, redraw, close, toast, quiet, copy, save, get open() { return !!sheetView; } };
})(globalThis.GP ??= {});

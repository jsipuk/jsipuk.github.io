/* boot.js: the bars at the top and bottom, then off we go. Claude may hand back where you were after a republish. */
(GP => {
  const { icon, $ } = GP.ui, t = (k, l, i, c = '') => `<button class="nav ${c}" data-tab="${k}">${i ? icon(i, 22) : ''}<span>${l}</span></button>`;
  $('#top').innerHTML = `<button class="mark" data-tab="now" aria-label="Glidepath, go to Now">${icon('plane', 32)}<span>Glidepath</span></button>${t('now', 'Now', '', 'wide')}${t('week', 'Week', '', 'wide')}${t('projects', 'Projects', '', 'wide')}${t('follow', 'Follow-ups', '', 'wide')}<span class="gap"></span>${t('add', 'Add', 'add', 'wide')}${t('update', 'Update')}${t('data', 'Data')}`;
  $('#bar').innerHTML = t('now', 'Now', 'now') + t('week', 'Week', 'week') + t('add', 'Add', 'add', 'plus') + t('projects', 'Projects', 'plane') + t('follow', 'Follow-ups', 'wait');
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ tab: GP.V.tab })); hot?.ready ? hot.ready(GP.app.start) : GP.app.start(hot?.data ?? {});
})(globalThis.GP);

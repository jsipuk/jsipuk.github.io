// Kept apart from app.js so the planner still works if a browser blocks this file.
const siteToken = '89660efd453647c780f4d0aa840ad74e';
const choiceKey = 'counterthyme:analytics';
const live = location.hostname === 'counterthyme.com';
const blockedByBrowser = navigator.globalPrivacyControl === true;
const choice = document.getElementById('analytics-choice');
const status = document.getElementById('analytics-status');
let unsavedChoice = null;

function savedChoice() {
  try {
    return localStorage.getItem(choiceKey) !== 'off';
  } catch {
    // Without storage an earlier "off" could be lost, so stay off.
    return false;
  }
}

function allowed() {
  return !blockedByBrowser && (unsavedChoice ?? savedChoice());
}

function setChoice(on) {
  unsavedChoice = null;
  try {
    if (on) localStorage.removeItem(choiceKey);
    else localStorage.setItem(choiceKey, 'off');
  } catch {
    // Handled below by keeping the choice for this visit.
  }
  if (savedChoice() !== on) unsavedChoice = on;
}

function applyChoice() {
  const on = allowed();
  choice.checked = on;
  choice.disabled = blockedByBrowser;
  if (!live) return;
  // Look for our own marker: Cloudflare can inject a beacon of its own.
  if (on && !document.querySelector('script[data-counts]')) {
    const beacon = document.createElement('script');
    beacon.type = 'module';
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.dataset.counts = '';
    beacon.dataset.cfBeacon = JSON.stringify({ token: siteToken });
    document.head.append(beacon);
  }
  if (!on && !document.querySelector('meta[data-counts-off]')) {
    // A loaded beacon can't be unloaded, but this stops it sending.
    const policy = document.createElement('meta');
    policy.httpEquiv = 'Content-Security-Policy';
    policy.content = "connect-src 'self'";
    policy.dataset.countsOff = '';
    document.head.append(policy);
  }
}

choice.addEventListener('change', () => {
  setChoice(choice.checked);
  applyChoice();
  status.textContent = (choice.checked ? 'Anonymous counts are on' : 'Anonymous counts are off') +
    (unsavedChoice === null ? '.' : ' until you close this page.');
});
window.addEventListener('storage', event => {
  if (event.key === choiceKey || event.key === null) applyChoice();
});
document.addEventListener('planner:count', event => {
  if (!live || !allowed()) return;
  fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: event.detail }),
    keepalive: true,
  }).catch(() => {});
});

if (blockedByBrowser) status.textContent = 'Your browser asks sites not to track you, so counts stay off.';
applyChoice();

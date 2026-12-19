'use strict';

const storageKey = 'supper-club-plan-v1'; // Keep meals saved before the rebrand.
const storageWarning = 'Browser storage is unavailable. Keep this page open to keep your plan.';
const clockFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const form = document.getElementById('dish-form');
const serve = document.getElementById('serve');
const dish = document.getElementById('dish');
const minutes = document.getElementById('minutes');
const notice = document.getElementById('notice');
const order = document.getElementById('order');
const empty = document.getElementById('empty');
const serveClock = document.getElementById('serve-clock');

function validDuration(value) {
  return Number.isInteger(value) && value >= 1 && value <= 1439;
}

function loadPlan() {
  const initial = { serve: '19:00', items: [] };
  let stored;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    notice.textContent = storageWarning;
    return initial;
  }
  if (!stored) return initial;
  try {
    const saved = JSON.parse(stored);
    if (typeof saved?.serve === 'string' && clockFormat.test(saved.serve) && Array.isArray(saved.items)) {
      const items = saved.items.filter(item =>
        typeof item?.name === 'string' && item.name.trim() && validDuration(item.duration)
      );
      return { serve: saved.serve, items };
    }
  } catch {
    // A malformed saved meal must still leave the planner usable.
  }
  return initial;
}

const plan = loadPlan();
serve.value = plan.serve;

function save(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(plan));
    notice.textContent = message;
  } catch {
    notice.textContent = message + ' ' + storageWarning;
  }
  render();
}

function render() {
  const [hour, minute] = plan.serve.split(':').map(Number);
  const servingMinutes = hour * 60 + minute;
  const rows = document.createDocumentFragment();
  for (const item of [...plan.items].sort((a, b) => b.duration - a.duration)) {
    const start = servingMinutes - item.duration;
    const clock = (start + 1440) % 1440;
    const time = document.createElement('time');
    time.dateTime = [Math.floor(clock / 60), clock % 60]
      .map(n => String(n).padStart(2, '0')).join(':');
    time.textContent = time.dateTime;

    const info = document.createElement('div');
    const name = document.createElement('strong');
    const detail = document.createElement('small');
    name.textContent = item.name;
    detail.textContent = item.duration + ' min' + (start < 0 ? ' · Start previous day' : '');
    info.append(name, detail);

    const remove = document.createElement('button');
    remove.className = 'remove';
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + item.name);
    remove.addEventListener('click', () => {
      plan.items = plan.items.filter(other => other !== item);
      save(item.name + ' removed.');
      dish.focus();
    });

    const row = document.createElement('li');
    row.className = 'cooking-row';
    row.append(time, info, remove);
    rows.append(row);
  }
  order.replaceChildren(rows);
  empty.hidden = plan.items.length > 0;
  serveClock.dateTime = plan.serve;
  serveClock.textContent = plan.serve;
}

function fieldMessage(field) {
  if (field === serve && !clockFormat.test(serve.value)) {
    return 'Choose a serving time. The order still uses ' + plan.serve + '.';
  }
  if (field === dish && !dish.value.trim()) return 'Enter a dish name.';
  if (field === dish && dish.value.length > 80) return 'Use 80 characters or fewer.';
  if (field === minutes && !validDuration(minutes.valueAsNumber)) {
    return 'Enter a whole number from 1 to 1439.';
  }
  return '';
}

function validate(field) {
  const message = fieldMessage(field);
  const error = document.getElementById(field.id + '-error');
  error.textContent = message ? 'Error: ' + message : '';
  error.hidden = !message;
  if (message) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
  return !message;
}

for (const field of [serve, dish, minutes]) {
  field.addEventListener('blur', () => {
    if (field === serve || field.value || field.validity.badInput || field.hasAttribute('aria-invalid')) {
      validate(field);
    }
  });
  field.addEventListener('input', () => {
    if (field.hasAttribute('aria-invalid')) validate(field);
  });
}

serve.addEventListener('change', () => {
  if (validate(serve) && serve.value !== plan.serve) {
    plan.serve = serve.value;
    save('Serving time updated.');
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const invalid = [serve, dish, minutes].filter(field => !validate(field));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  const name = dish.value.trim();
  plan.serve = serve.value;
  plan.items.push({ name, duration: minutes.valueAsNumber });
  dish.value = '';
  minutes.value = '';
  save(name + ' added.');
  dish.focus();
});

render();

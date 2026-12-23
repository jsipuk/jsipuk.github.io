import { durationFields } from '../v1.2.0/durations.js';

// Times are total minutes. A null duration must be supplied by the cook.
// Items may also supply rest (minutes), notes and optional (initially unchecked).
export const mealPresets = [{
  id: 'traditional-christmas',
  name: 'Traditional Christmas dinner',
  items: [
    { name: 'Roast turkey', duration: null, steps: [
      { label: 'Uncover if your recipe calls for it', when: 'checklist' },
      { label: 'Carve', when: 'serve' },
    ] },
    { name: 'Roast potatoes', duration: 60 },
    { name: 'Honey-roasted parsnips', duration: 40 },
    { name: 'Roasted carrots', duration: 40 },
    { name: 'Pigs in blankets', duration: 30 },
    { name: 'Stuffing', duration: 30 },
    { name: 'Yorkshire puddings', duration: 25 },
    { name: 'Cauliflower cheese', duration: 30 },
    { name: 'Brussels sprouts', duration: 15 },
    { name: 'Braised red cabbage', duration: 45 },
    { name: 'Peas', duration: 5 },
    { name: 'Bread sauce', duration: 15 },
    { name: 'Gravy', duration: 15 },
    { name: 'Gammon', duration: null, optional: true },
    { name: 'Roast beef', duration: null, optional: true },
    { name: 'Nut roast', duration: null, optional: true },
    { name: 'Mashed potatoes', duration: null, optional: true },
    { name: 'Green beans', duration: null, optional: true },
    { name: 'Christmas pudding', duration: null, optional: true },
  ],
}];

export function setupPresets({ getItems, withMealLock, saveItems }) {
  const dialog = document.getElementById('preset-dialog');
  const form = document.getElementById('preset-form');
  const opener = document.getElementById('load-preset');
  const select = document.getElementById('preset-select');
  const list = document.getElementById('preset-items');
  const template = document.getElementById('preset-row');
  const placement = document.getElementById('preset-mode');
  const timings = document.getElementById('confirm-timings');
  const status = document.getElementById('preset-status');
  const settings = document.getElementById('preset-settings');
  const submit = form.querySelector('[type="submit"]');
  let rows = [];
  let session;

  for (const preset of mealPresets) select.add(new Option(preset.name, preset.id));

  function showItems() {
    const preset = mealPresets.find(entry => entry.id === select.value);
    const fragment = document.createDocumentFragment();
    rows = [];
    for (const optional of [false, true]) {
      const group = preset.items.filter(item => Boolean(item.optional) === optional);
      if (optional && group.length) {
        const heading = document.createElement('h3');
        heading.className = 'extras-heading';
        heading.textContent = 'Optional extras';
        fragment.append(heading);
      }
      for (const item of group) {
        const row = template.content.firstElementChild.cloneNode(true);
        const [include, hours, minutes] = row.querySelectorAll('input');
        row.querySelector('span').textContent = item.name;
        hours.setAttribute('aria-label', item.name + ' hours');
        minutes.setAttribute('aria-label', item.name + ' minutes');
        const duration = durationFields(hours, minutes);
        duration.set(item.duration);
        include.checked = !optional;
        hours.disabled = minutes.disabled = optional;
        include.addEventListener('change', () => {
          hours.disabled = minutes.disabled = !include.checked;
        });
        rows.push({ item, include, duration });
        fragment.append(row);
      }
    }
    list.replaceChildren(fragment);
    timings.checked = false;
    status.textContent = '';
  }

  function reviewCurrentMeal() {
    const items = getItems();
    session.reviewed = JSON.stringify(items);
    placement.hidden = !items.length;
    document.getElementById('existing-dishes').textContent =
      'Current meal · ' + items.length + (items.length === 1 ? ' dish' : ' dishes');
    for (const radio of placement.querySelectorAll('input')) radio.checked = false;
  }

  function setWaiting(waiting) {
    settings.disabled = submit.disabled = waiting;
    form.setAttribute('aria-busy', String(waiting));
  }

  function close() {
    session = null; // A queued write from a cancelled sheet must never run.
    setWaiting(false);
    dialog.close();
    opener.focus();
  }

  opener.addEventListener('click', () => {
    session = {};
    form.reset();
    showItems();
    reviewCurrentMeal();
    dialog.showModal();
    select.focus();
  });
  select.addEventListener('change', showItems);
  list.addEventListener('input', () => { timings.checked = false; });
  document.getElementById('cancel-preset').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!session || submit.disabled) return;
    status.textContent = '';
    const selected = rows.filter(row => row.include.checked);
    if (!selected.length) {
      status.textContent = 'Choose at least one dish.';
      rows[0].include.focus();
      return;
    }
    for (const row of selected) {
      if (!row.duration.reportValidity()) {
        status.textContent = 'Check the cooking time for ' + row.item.name + '.';
        return;
      }
    }
    const mode = form.elements.mode.value;
    if (!placement.hidden && !mode) {
      status.textContent = 'Choose whether to append or replace your existing dishes.';
      placement.querySelector('input').focus();
      return;
    }
    if (!timings.reportValidity()) return;
    const additions = selected.map(({ item, duration }) => {
      const dish = { name: item.name, duration: duration.total() };
      if (item.rest) dish.rest = item.rest;
      if (item.notes) dish.notes = item.notes;
      if (item.steps) dish.steps = item.steps;
      return dish;
    });
    const request = session;
    setWaiting(true);
    status.textContent = 'Waiting to load dishes.';
    try {
      await withMealLock(() => {
        if (request !== session) return;
        const current = getItems();
        if (mode !== 'append' && request.reviewed !== JSON.stringify(current)) {
          reviewCurrentMeal();
          status.textContent = 'The meal changed in another tab. Review your choice before loading.';
          return;
        }
        const warning = saveItems(additions, mode === 'append');
        if (warning) status.textContent = warning;
        else close();
      });
    } finally {
      if (request === session) setWaiting(false);
    }
  });
}

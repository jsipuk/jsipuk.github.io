import { maxMinutes } from '../v1.2.0/durations.js';

export function validStep(step) {
  return typeof step?.id === 'string' && Boolean(step.id) &&
    typeof step.label === 'string' && Boolean(step.label.trim()) && step.label.length <= 100 &&
    (step.when === 'checklist' || step.when === 'serve' ||
      (step.when === 'after-start' && Number.isInteger(step.minutes) &&
       step.minutes >= 0 && step.minutes <= maxMinutes));
}

export function savedSteps(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const steps = [];
  for (const step of value) {
    if (!validStep(step) || seen.has(step.id)) continue;
    seen.add(step.id);
    const copy = { id: step.id, label: step.label.trim(), when: step.when };
    if (copy.when === 'after-start') copy.minutes = step.minutes;
    steps.push(copy);
  }
  return steps;
}

export function stepKey(step) {
  return 'step/' + step.id;
}

export function actionName(item, key) {
  if (!item) return '';
  if (key === 'start') return 'Start cooking ' + item.name;
  if (key === 'rest' && item.rest) return 'Rest ' + item.name;
  const step = item.steps?.find(entry => stepKey(entry) === key);
  return step ? item.name + ', ' + step.label : '';
}

export function keepTicks(item, keys) {
  const present = Array.isArray(keys) ? [...new Set(keys)].filter(key => actionName(item, key)) : [];
  if (present.length) item.done = present;
  else delete item.done;
}

// A shorter cook time saved by an older version can move a step outside the cook.
// Keep that action available as a manual step until the cook reviews its timing.
export function inChecklist(step, duration) {
  return step.when === 'checklist' || (step.when === 'after-start' && step.minutes > duration);
}

export function cookingEvents(items) {
  const events = [];
  for (const item of items) {
    const rest = item.rest || 0;
    const start = item.duration + rest;
    events.push({ item, key: 'start', beforeServe: start });
    for (const step of item.steps || []) {
      if (!inChecklist(step, item.duration)) {
        const beforeServe = step.when === 'serve' ? 0 : start - step.minutes;
        events.push({ item, step, key: stepKey(step), beforeServe });
      }
    }
    if (rest) events.push({ item, key: 'rest', beforeServe: rest });
  }
  return events.sort((a, b) => b.beforeServe - a.beforeServe);
}

export function createStepEditor(newId) {
  const section = document.getElementById('edit-steps');
  const list = document.getElementById('step-fields');
  const template = document.getElementById('step-fields-template');
  const add = document.getElementById('add-step');

  function numberRows() {
    Array.from(list.children).forEach((row, index) => {
      row.querySelector('legend').textContent = 'Step ' + (index + 1);
      row.querySelector('.step-up').disabled = index === 0;
    });
  }

  function addRow(step) {
    const row = template.content.firstElementChild.cloneNode(true);
    const label = row.querySelector('.step-label');
    const when = row.querySelector('.step-when');
    const minutes = row.querySelector('.step-minutes');
    row.dataset.id = step.id;
    when.id = 'step-when-' + step.id;
    row.querySelector('.step-when-label').htmlFor = when.id;
    label.value = step.label;
    when.value = step.when;
    minutes.value = step.minutes ?? '';
    function showTiming() {
      minutes.closest('label').hidden = when.value !== 'after-start';
      minutes.disabled = when.value !== 'after-start';
    }
    when.addEventListener('change', showTiming);
    showTiming();
    row.querySelector('.step-up').addEventListener('click', () => {
      list.insertBefore(row, row.previousElementSibling);
      numberRows();
      label.focus();
    });
    row.querySelector('.step-remove').addEventListener('click', () => {
      const nearby = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      numberRows();
      (nearby?.querySelector('.step-label') || add).focus();
    });
    list.append(row);
    return label;
  }

  add.addEventListener('click', () => {
    const input = addRow({ id: newId(), label: '', when: 'checklist' });
    numberRows();
    input.focus();
  });

  function show(steps = []) {
    list.replaceChildren();
    for (const step of steps) addRow(step);
    numberRows();
    section.open = steps.length > 0;
  }

  function read(cookMinutes) {
    const result = [];
    for (const row of list.children) {
      const label = row.querySelector('.step-label');
      const minutes = row.querySelector('.step-minutes');
      const when = row.querySelector('.step-when').value;
      label.setCustomValidity(label.value.trim() ? '' : 'Name this step or remove it.');
      const validOffset = /^\d+$/.test(minutes.value) && minutes.valueAsNumber <= cookMinutes;
      minutes.setCustomValidity(when === 'after-start' && !validOffset
        ? 'Enter a whole number from 0 to ' + cookMinutes + ' minutes.' : '');
      const invalid = [label, minutes].find(input => !input.disabled && !input.validity.valid);
      if (invalid) {
        section.open = true;
        invalid.reportValidity();
        return null;
      }
      const step = { id: row.dataset.id, label: label.value.trim(), when };
      if (when === 'after-start') step.minutes = minutes.valueAsNumber;
      result.push(step);
    }
    return result;
  }

  function setWaiting(waiting) {
    add.disabled = waiting;
    for (const row of list.children) row.disabled = waiting;
  }
  return { show, read, setWaiting };
}

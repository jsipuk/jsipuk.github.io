'use strict';

const storageKey = 'supper-club-plan-v1'; // Keep meals saved before the rebrand.
const pendingDraftKey = storageKey + '-pending-draft';
const pendingEditKey = storageKey + '-pending-edit';
const storageWarning = 'Browser storage is unavailable. Changes are not saved. Keep this page open.';
const conflictWarning = 'The saved meal changed. Your changes are not saved. Keep this page open.';
const clockFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const form = document.getElementById('dish-form');
const serve = document.getElementById('serve');
const dish = document.getElementById('dish');
const minutes = document.getElementById('minutes');
const notice = document.getElementById('notice');
const order = document.getElementById('order');
const empty = document.getElementById('empty');
const serveClock = document.getElementById('serve-clock');
const editDialog = document.getElementById('edit-dialog');
const editForm = document.getElementById('edit-form');
const editStatus = document.getElementById('edit-status');
const editButtons = new WeakMap();
const editConflict = 'The meal changed. Copy your draft before cancelling to review the saved dish.';
let editing = null;

function dishValues(item) {
  return { name: item.name, duration: item.duration, notes: item.notes || '' };
}

function matchesOriginal(item, original) {
  return item && item.name === original.name && item.duration === original.duration &&
    (item.notes || '') === original.notes;
}

function showDishEditor(session, draft, message) {
  editing = session;
  const { dishName, duration, notes } = editForm.elements;
  dishName.setCustomValidity('');
  dishName.value = draft.name;
  duration.value = draft.duration;
  notes.value = draft.notes;
  editStatus.textContent = message;
  editDialog.showModal();
  dishName.focus();
}

function openDishEditor(item) {
  const button = editButtons.get(item);
  const position = [...order.children].indexOf(button.closest('li'));
  const original = dishValues(item);
  showDishEditor({ id: item.id, original, position }, original, unsavedWarning);
}

function setEditWaiting(waiting) {
  editing.waiting = waiting;
  updateNavigationGuard();
  const { dishName, duration, notes } = editForm.elements;
  for (const field of [dishName, duration, notes]) field.readOnly = waiting;
  editForm.querySelector('[type="submit"]').disabled = waiting;
}

function closeDishEditor() {
  const { id, position } = editing;
  try {
    sessionStorage.removeItem(pendingEditKey);
  } catch {
    // Tab storage may be unavailable.
  }
  setEditWaiting(false);
  editing = null;
  editDialog.close();
  const editedButton = editButtons.get(plan.items.find(item => item.id === id));
  const nearby = order.children[Math.min(position, order.children.length - 1)];
  (editedButton || nearby?.querySelector('.edit') || dish).focus();
}

function restorePendingEdit() {
  if (!editDialog) return;
  let record;
  try {
    record = JSON.parse(sessionStorage.getItem(pendingEditKey));
  } catch {
    return;
  }
  if (!record || typeof record.id !== 'string' || !Number.isInteger(record.position) ||
      ![record.original, record.draft].every(value => typeof value?.name === 'string' &&
        validDuration(value.duration) && typeof value.notes === 'string')) return;
  const { id, original, position, draft } = record;
  const item = plan.items.find(row => row.id === id);
  const message = matchesOriginal(item, original)
    ? 'Review your interrupted edit. Save changes to retry or Cancel to discard.'
    : editConflict;
  showDishEditor({ id, original, position }, draft, message);
}

if (editDialog) {
  const { dishName, duration, notes } = editForm.elements;
  dishName.addEventListener('input', () => dishName.setCustomValidity(''));
  document.getElementById('cancel-edit').addEventListener('click', closeDishEditor);
  editDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeDishEditor();
  });
  editForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!editing || editing.waiting) return;
    const draft = { name: dishName.value.trim(), duration: duration.valueAsNumber, notes: notes.value.trim() };
    if (!draft.name) {
      dishName.setCustomValidity('Enter a dish name.');
      dishName.reportValidity();
      return;
    }
    const session = editing;
    let waitingMessage = 'Waiting to save. Keep this page open.';
    try {
      const { id, original, position } = session;
      sessionStorage.setItem(pendingEditKey, JSON.stringify({ id, original, position, draft }));
    } catch {
      waitingMessage += ' This tab cannot keep a draft after reload.';
    }
    setEditWaiting(true);
    editStatus.textContent = waitingMessage;
    try {
      await withMealLock(() => {
        if (editing !== session) return; // The cook discarded this queued submission.
        const index = plan.items.findIndex(row => row.id === session.id);
        if (!matchesOriginal(plan.items[index], session.original)) {
          editStatus.textContent = editConflict;
          return;
        }
        const updated = { id: session.id, name: draft.name, duration: draft.duration };
        if (draft.notes) updated.notes = draft.notes;
        const next = { serve: plan.serve, items: plan.items.slice() };
        next.items[index] = updated;
        const warning = writePlan(next);
        if (warning) {
          editStatus.textContent = warning;
          return;
        }
        plan = next;
        unsavedWarning = '';
        render();
        closeDishEditor();
        reportStatus(draft.name + ' updated.');
      });
    } finally {
      if (editing === session) setEditWaiting(false);
    }
  });
}

function validDuration(value) {
  return Number.isInteger(value) && value >= 1 && value <= 1439;
}

function announce(message, alreadyVisible = false) {
  notice.classList.toggle('visually-hidden', alreadyVisible);
  notice.textContent = message;
}

function readStorage() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return undefined;
  }
}

function loadPlan(stored, onDamage = announce) {
  const initial = { serve: '19:00', items: [] };
  if (stored === undefined || stored === null) return initial;
  try {
    const saved = JSON.parse(stored);
    const validTime = typeof saved?.serve === 'string' && clockFormat.test(saved.serve);
    if (validTime) initial.serve = saved.serve;
    if (Array.isArray(saved?.items)) {
      // Two tabs opening the same legacy meal must agree on IDs before either writes.
      // Reserve existing IDs so partially upgraded meals cannot acquire duplicates.
      const reserved = new Set(saved.items.map(item => item?.id));
      const seen = new Set();
      let legacyIndex = 0;
      initial.items = saved.items.filter(item =>
        typeof item?.name === 'string' && item.name.trim() && validDuration(item.duration)
      ).map(({ id, name, duration, notes }) => {
        if (typeof id !== 'string' || !id || seen.has(id)) {
          do { id = 'legacy-' + legacyIndex++; } while (reserved.has(id));
        }
        seen.add(id);
        const item = { id, name, duration };
        if (typeof notes === 'string' && notes.trim()) item.notes = notes;
        return item;
      });
      if (validTime && initial.items.length === saved.items.length) return initial;
    }
  } catch {
    // Keep the original storage entry until the user makes an edit.
  }
  onDamage('Some saved details could not be restored. Check the time and dishes.');
  return initial;
}

let lastSaved = readStorage();
let unsavedWarning = '';
let pendingAdd = null;
let draftRevision = 0;
announce(lastSaved === undefined ? storageWarning : '');
let plan = loadPlan(lastSaved);
serve.value = plan.serve;

function reportStatus(message = '') {
  const invalid = form.querySelector('[aria-invalid="true"]');
  const warning = unsavedWarning || (lastSaved === undefined ? storageWarning : '');
  const pending = pendingAdd ? 'Waiting to save ' + pendingAdd.name + '. Keep this page open.' : '';
  const feedback = invalid ? fieldMessage(invalid) : message;
  announce([feedback, pending, warning].filter(Boolean).join(' '), invalid && !pending && !warning);
}

function syncPlan() {
  const stored = readStorage();
  if (stored === undefined || stored === lastSaved) return;
  // A first successful read of an empty store gives our in-memory edits a safe base.
  if (lastSaved === undefined && stored === null) {
    lastSaved = null;
    reportStatus();
    return;
  }
  if (unsavedWarning) {
    unsavedWarning = conflictWarning;
    reportStatus();
    return;
  }
  const followsSavedTime = serve.value === plan.serve;
  lastSaved = stored;
  let updateMessage = 'Meal updated in another tab.';
  plan = loadPlan(stored, warning => { updateMessage = warning; });
  if (followsSavedTime) serve.value = plan.serve;
  validate(serve);
  reportStatus(updateMessage);
  render();
  if (editing && !matchesOriginal(plan.items.find(item => item.id === editing.id), editing.original)) {
    editStatus.textContent = editConflict;
  }
}

window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) syncPlan();
});
window.addEventListener('pageshow', syncPlan);

// Read the latest meal and apply one synchronous operation under the same lock.
async function withMealLock(change) {
  function update() {
    syncPlan();
    change();
  }
  try {
    if (navigator.locks) {
      await navigator.locks.request(storageKey, update);
      return;
    }
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
  }
  update();
}

function writePlan(next) {
  try {
    const stored = readStorage();
    if (stored === undefined) return storageWarning;
    if (stored !== lastSaved) return conflictWarning;
    const serialized = JSON.stringify(next);
    localStorage.setItem(storageKey, serialized);
    lastSaved = serialized;
    return '';
  } catch {
    return storageWarning;
  }
}

function save(message, change) {
  return withMealLock(() => {
    if (change() === false) return;
    unsavedWarning = writePlan(plan);
    render();
    reportStatus(unsavedWarning ? '' : message);
  });
}

function render() {
  const focused = document.activeElement;
  const actionSelector = focused.classList.contains('edit') ? '.edit' : '.remove';
  const position = order.contains(focused) ? [...order.querySelectorAll(actionSelector)].indexOf(focused) : -1;
  const focusedDishId = focused.closest('.cooking-row')?.dataset.dishId;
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
    if (item.notes) {
      const notes = document.createElement('p');
      notes.className = 'dish-notes';
      notes.textContent = item.notes;
      info.append(notes);
    }

    const remove = document.createElement('button');
    remove.className = 'remove';
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove ' + item.name);
    remove.addEventListener('click', event => {
      if (event.detail > 1) return;
      // Some touch browsers do not focus a tapped button.
      remove.focus({ preventScroll: true });
      save(item.name + ' removed.', () => {
        // A refresh can replace the row while this click is pending.
        if (!plan.items.includes(item)) {
          announce('The meal changed. Check the order before removing a dish.');
          return false;
        }
        plan.items = plan.items.filter(other => other !== item);
      });
    });

    const row = document.createElement('li');
    row.className = 'cooking-row';
    row.dataset.dishId = item.id;
    row.append(time, info);
    if (editDialog) {
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'edit';
      edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit ' + item.name);
      edit.addEventListener('click', () => openDishEditor(item));
      editButtons.set(item, edit);
      actions.append(edit, remove);
      row.append(actions);
    } else {
      // A cached older document still has the original single-action layout.
      row.append(remove);
    }
    rows.append(row);
  }
  order.replaceChildren(rows);
  if (position >= 0) {
    const current = [...order.querySelectorAll(actionSelector)];
    const equivalent = current.find(button => button.closest('.cooking-row').dataset.dishId === focusedDishId);
    const next = equivalent ?? current[Math.min(position, current.length - 1)] ?? dish;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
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
    if (field !== serve) draftRevision++;
    if (field.hasAttribute('aria-invalid')) validate(field);
  });
}

serve.addEventListener('change', () => {
  if (!validate(serve)) {
    reportStatus();
    return;
  }
  const value = serve.value;
  save('Serving time updated.', () => {
    plan.serve = value;
  });
});

serve.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    if (validate(serve)) dish.focus();
  }
});

form.querySelector('.add-dish').addEventListener('click', event => {
  // A second pointer click would immediately submit the cleared fields.
  if (event.detail > 1) event.preventDefault();
});

function warnBeforeLeaving(event) {
  event.preventDefault();
  event.returnValue = true;
}

function updateNavigationGuard() {
  if (pendingAdd || editing?.waiting) window.addEventListener('beforeunload', warnBeforeLeaving);
  else window.removeEventListener('beforeunload', warnBeforeLeaving);
}

// The interrupted submission is a draft for explicit review, never an automatic retry.
function restorePendingDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(pendingDraftKey));
    if (!draft || typeof draft.name !== 'string' || !draft.name.trim() ||
        draft.name.length > 80 || !validDuration(draft.duration)) return;
    dish.value = draft.name;
    minutes.value = draft.duration;
    reportStatus('A dish was waiting to save. Check the order before adding it again.');
  } catch {
    // Tab storage can be unavailable alongside meal storage.
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const invalid = [serve, dish, minutes].filter(field => !validate(field));
  if (invalid.length) {
    reportStatus();
    invalid[0].focus();
    return;
  }
  if (pendingAdd) {
    reportStatus('Finish this save before adding another dish.');
    return;
  }
  pendingAdd = { name: dish.value.trim(), duration: minutes.valueAsNumber };
  const revision = draftRevision;
  try {
    sessionStorage.setItem(pendingDraftKey, JSON.stringify(pendingAdd));
  } catch {
    // The visible draft and navigation warning also work without tab storage.
  }
  updateNavigationGuard();
  reportStatus();
  save(pendingAdd.name + ' added.', () => {
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
    plan.items.push({ id, ...pendingAdd });
    pendingAdd = null;
    updateNavigationGuard();
    try {
      sessionStorage.removeItem(pendingDraftKey);
    } catch {
      // Restored drafts always require explicit review before resubmission.
    }
    if (draftRevision === revision && !form.querySelector('[aria-invalid="true"]')) {
      const focusDish = document.activeElement === minutes || document.activeElement === form.querySelector('.add-dish');
      dish.value = '';
      minutes.value = '';
      if (focusDish) dish.focus();
    }
  });
});

const resetMeal = document.getElementById('reset-meal');
if (resetMeal) {
  let resetting = false;
  resetMeal.addEventListener('click', async event => {
    if (resetting || event.detail > 1) return;
    if (pendingAdd) {
      reportStatus('Wait for the dish to finish saving before resetting the meal.');
      return;
    }
    if (unsavedWarning === conflictWarning) {
      reportStatus();
      return;
    }
    if (!plan.items.length && plan.serve === '19:00' && !unsavedWarning) {
      reportStatus('The meal is already empty and set to 19:00.');
      return;
    }
    const confirmedMeal = JSON.stringify(plan);
    const confirmedTime = serve.value;
    if (!window.confirm('Reset this meal? All dishes and their notes will be cleared, and the serving time will return to 19:00.')) return;
    resetting = true;
    reportStatus('Waiting to reset the meal.');
    try {
      await save('Meal reset. Serving time is 19:00.', () => {
        // A tab may edit the meal while the dialog is open or the lock is queued.
        if (confirmedMeal !== JSON.stringify(plan) || confirmedTime !== serve.value ||
            unsavedWarning === conflictWarning) {
          reportStatus('The meal changed. Review it before resetting.');
          return false;
        }
        plan = { serve: '19:00', items: [] };
        serve.value = plan.serve;
        validate(serve);
        if (document.activeElement === resetMeal) dish.focus();
      });
    } finally {
      resetting = false;
    }
  });
  resetMeal.hidden = false;
}

restorePendingDraft();
render();
for (const control of form.elements) control.disabled = false;
restorePendingEdit();

const currentClock = document.getElementById('current-clock');
if (currentClock) {
  const time = currentClock.querySelector('time');
  const text = time.querySelector('span');
  const digits = time.querySelectorAll('path');
  // The seven strokes run clockwise from the top, with the centre stroke last.
  const strokes = [
    'M1 1L2 0H8L9 1L8 2H2Z',
    'M9 1.5L10 2.5V8.5L9 9.5L8 8.5V2.5Z',
    'M9 10.5L10 11.5V17.5L9 18.5L8 17.5V11.5Z',
    'M1 19L2 18H8L9 19L8 20H2Z',
    'M1 10.5L2 11.5V17.5L1 18.5L0 17.5V11.5Z',
    'M1 1.5L2 2.5V8.5L1 9.5L0 8.5V2.5Z',
    'M1 10L2 9H8L9 10L8 11H2Z',
  ];
  const segments = ['012345', '12', '01643', '01236', '5126', '05623', '054326', '012', '0123456', '012356'];
  const glyphs = segments.map(indices => Array.from(indices, index => strokes[index]).join(' '));
  let timer;

  function updateCurrentTime() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const value = hour + ':' + minute;
    if (time.dateTime !== value) {
      time.dateTime = value;
      text.textContent = value;
      const characters = hour + minute;
      digits.forEach((digit, index) => digit.setAttribute('d', glyphs[characters[index]]));
      currentClock.hidden = false;
    }
    timer = setTimeout(updateCurrentTime, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
  }

  document.addEventListener('visibilitychange', updateCurrentTime);
  window.addEventListener('pageshow', updateCurrentTime);
  updateCurrentTime();
}

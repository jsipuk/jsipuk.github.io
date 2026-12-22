export const maxMinutes = 1439;

export function formatDuration(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && hours + 'h', minutes && minutes + 'm'].filter(Boolean).join(' ') || '0m';
}

// Component values are only an editing convenience. The saved value is always total minutes.
export function durationFields(hours, minutes, minimum = 1) {
  const message = 'Use whole numbers totalling ' + minimum + ' to 1439 minutes.';

  function total() {
    return Number(hours.value) * 60 + Number(minutes.value);
  }

  function invalidField() {
    for (const field of [hours, minutes]) {
      if (field.validity.badInput || (field.value && !/^\d+$/.test(field.value)) ||
          Number(field.value) > Number(field.max)) return field;
    }
    return total() < minimum || total() > maxMinutes ? minutes : null;
  }

  function set(value) {
    hours.value = value == null ? '' : Math.floor(value / 60);
    minutes.value = value == null ? '' : value % 60;
    hours.setCustomValidity('');
    minutes.setCustomValidity('');
  }

  for (const field of [hours, minutes]) {
    field.addEventListener('input', () => {
      hours.setCustomValidity('');
      minutes.setCustomValidity('');
    });
  }
  minutes.addEventListener('change', () => {
    if (!invalidField() && Number(minutes.value) >= 60) set(total());
  });

  function reportValidity() {
    const invalid = invalidField();
    if (!invalid) return true;
    invalid.setCustomValidity(message);
    invalid.reportValidity();
    return false;
  }

  return { total, set, invalidField, reportValidity, message };
}

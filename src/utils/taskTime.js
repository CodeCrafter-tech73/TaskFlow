export const DEFAULT_DUE_TIME = '00:00';

const DUE_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidStoredDueTime(dueTime) {
  return (
    typeof dueTime === 'string' && DUE_TIME_PATTERN.test(dueTime)
  );
}

export function parseDueTime(dueTime) {
  const match = isValidStoredDueTime(dueTime)
    ? DUE_TIME_PATTERN.exec(dueTime)
    : null;

  if (!match) {
    return null;
  }

  const hour24 = Number(match[1]);

  return {
    hour: String(hour24 % 12 || 12).padStart(2, '0'),
    minute: match[2],
    period: hour24 >= 12 ? 'PM' : 'AM',
  };
}

export function toStoredDueTime(hour, minute, period) {
  if (!/^(?:0?[1-9]|1[0-2])$/.test(hour)) {
    return null;
  }

  if (!/^\d{1,2}$/.test(minute) || Number(minute) > 59) {
    return null;
  }

  if (period !== 'AM' && period !== 'PM') {
    return null;
  }

  const hour12 = Number(hour);
  const hour24 = (hour12 % 12) + (period === 'PM' ? 12 : 0);

  return `${String(hour24).padStart(2, '0')}:${String(
    Number(minute)
  ).padStart(2, '0')}`;
}

export function formatDueTime(dueTime) {
  const parsed = parseDueTime(dueTime);

  if (!parsed) {
    return dueTime || '';
  }

  return `${parsed.hour}:${parsed.minute} ${parsed.period}`;
}

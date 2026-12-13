// Date formatting for notes. A fixed locale keeps output (and tests) predictable.
const LOCALE = 'en-GB';
const relativeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "12 Dec 2026" */
export function formatDate(value) {
  const date = toDate(value);
  return date ? date.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

/** "12 Dec 2026, 14:05" */
export function formatDateTime(value) {
  const date = toDate(value);
  return date
    ? date.toLocaleString(LOCALE, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}

/**
 * "just now", "5 minutes ago", "3 hours ago", "yesterday", "4 days ago",
 * or "on 12 Dec 2026" for anything older than a week.
 */
export function formatRelativeTime(value, now = new Date()) {
  const date = toDate(value);
  if (!date) {
    return '';
  }

  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);

  if (abs < 45) {
    return 'just now';
  }
  if (abs < HOUR) {
    return relativeFormat.format(Math.round(seconds / MINUTE), 'minute');
  }
  if (abs < DAY) {
    return relativeFormat.format(Math.round(seconds / HOUR), 'hour');
  }
  if (abs < WEEK) {
    return relativeFormat.format(Math.round(seconds / DAY), 'day');
  }
  return `on ${formatDate(date)}`;
}

import { formatDate, formatDateTime, formatRelativeTime } from './date';

const NOW = new Date('2026-12-12T12:00:00Z');
const ago = (seconds) => new Date(NOW.getTime() - seconds * 1000).toISOString();

describe('formatRelativeTime', () => {
  it.each([
    [10, 'just now'],
    [5 * 60, '5 minutes ago'],
    [60 * 60, '1 hour ago'],
    [3 * 60 * 60, '3 hours ago'],
    [24 * 60 * 60, 'yesterday'],
    [4 * 24 * 60 * 60, '4 days ago'],
  ])('%i seconds ago -> "%s"', (seconds, expected) => {
    expect(formatRelativeTime(ago(seconds), NOW)).toBe(expected);
  });

  it('shows the date for anything older than a week', () => {
    expect(formatRelativeTime('2026-11-01T09:00:00Z', NOW)).toBe('on 1 Nov 2026');
  });

  it('returns an empty string for invalid dates', () => {
    expect(formatRelativeTime('not a date', NOW)).toBe('');
    expect(formatRelativeTime(undefined, NOW)).toBe('');
  });
});

describe('formatDate / formatDateTime', () => {
  it('formats dates in a fixed, readable way', () => {
    expect(formatDate('2026-01-15T10:00:00Z')).toBe('15 Jan 2026');
    expect(formatDateTime('2026-01-15T10:00:00Z')).toMatch(/^15 Jan 2026, \d{2}:\d{2}$/);
    expect(formatDate('nope')).toBe('');
    expect(formatDateTime('nope')).toBe('');
  });
});

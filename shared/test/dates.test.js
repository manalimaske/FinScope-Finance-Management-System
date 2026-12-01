import {
  DateError,
  addMonthsClamped,
  dayRange,
  daysInMonth,
  isFutureInTz,
  isValidTimeZone,
  localDateParts,
  localMidnightToUtc,
  monthRange,
  periodRange,
  toLocalDateString,
} from '../src/dates.js';

const iso = (range) => ({ start: range.start.toISOString(), end: range.end.toISOString() });

describe('isValidTimeZone', () => {
  it('accepts IANA zones and rejects garbage', () => {
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(undefined)).toBe(false);
  });

  it('helpers throw DateError for unknown zones', () => {
    expect(() => dayRange(new Date(), 'Nowhere/Zone')).toThrow(DateError);
  });
});

describe('localDateParts / toLocalDateString', () => {
  it('uses the user timezone, not UTC', () => {
    const instant = new Date('2026-03-31T20:00:00Z');
    expect(localDateParts(instant, 'Asia/Kolkata')).toEqual({ year: 2026, month: 4, day: 1 });
    expect(toLocalDateString(instant, 'America/New_York')).toBe('2026-03-31');
  });

  it('handles the extreme offsets', () => {
    const instant = new Date('2026-06-15T11:00:00Z');
    expect(toLocalDateString(instant, 'Pacific/Kiritimati')).toBe('2026-06-16');
    expect(toLocalDateString(instant, 'Etc/GMT+12')).toBe('2026-06-14');
  });

  it('rejects invalid dates', () => {
    expect(() => localDateParts('not a date', 'UTC')).toThrow(DateError);
  });
});

describe('localMidnightToUtc', () => {
  it('converts local midnight to the right UTC instant', () => {
    expect(localMidnightToUtc({ year: 2026, month: 1, day: 1 }, 'Asia/Kolkata').toISOString()).toBe(
      '2025-12-31T18:30:00.000Z',
    );
  });

  it('normalises month and day overflow', () => {
    expect(localMidnightToUtc({ year: 2026, month: 13, day: 1 }, 'UTC').toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
    expect(localMidnightToUtc({ year: 2026, month: 1, day: 0 }, 'UTC').toISOString()).toBe(
      '2025-12-31T00:00:00.000Z',
    );
  });
});

describe('dayRange', () => {
  it('returns a half-open local day', () => {
    expect(iso(dayRange(new Date('2026-07-10T12:00:00Z'), 'Asia/Kolkata'))).toEqual({
      start: '2026-07-09T18:30:00.000Z',
      end: '2026-07-10T18:30:00.000Z',
    });
  });

  it('is 23 hours on the US spring-forward day and 25 on fall-back', () => {
    const spring = dayRange(new Date('2026-03-08T15:00:00Z'), 'America/New_York');
    expect((spring.end - spring.start) / 3_600_000).toBe(23);
    const fall = dayRange(new Date('2026-11-01T15:00:00Z'), 'America/New_York');
    expect((fall.end - fall.start) / 3_600_000).toBe(25);
  });
});

describe('monthRange', () => {
  it('covers the whole local month', () => {
    expect(iso(monthRange(new Date('2026-02-14T00:00:00Z'), 'Asia/Kolkata'))).toEqual({
      start: '2026-01-31T18:30:00.000Z',
      end: '2026-02-28T18:30:00.000Z',
    });
  });

  it('puts an instant in the user month even when UTC disagrees', () => {
    const lateMarchUtc = new Date('2026-03-31T19:00:00Z');
    expect(iso(monthRange(lateMarchUtc, 'Asia/Kolkata')).start).toBe('2026-03-31T18:30:00.000Z');
    expect(iso(monthRange(lateMarchUtc, 'UTC')).start).toBe('2026-03-01T00:00:00.000Z');
  });

  it('crosses year boundaries and DST correctly', () => {
    expect(iso(monthRange(new Date('2026-12-20T00:00:00Z'), 'America/New_York'))).toEqual({
      start: '2026-12-01T05:00:00.000Z',
      end: '2027-01-01T05:00:00.000Z',
    });
    expect(iso(monthRange(new Date('2026-03-20T00:00:00Z'), 'America/New_York'))).toEqual({
      start: '2026-03-01T05:00:00.000Z',
      end: '2026-04-01T04:00:00.000Z',
    });
  });
});

describe('periodRange', () => {
  it('equals the calendar month when the start day is 1', () => {
    const value = new Date('2026-05-15T00:00:00Z');
    expect(iso(periodRange(value, 'UTC', 1))).toEqual(iso(monthRange(value, 'UTC')));
  });

  it('starts in the current month on or after the start day', () => {
    expect(iso(periodRange(new Date('2026-05-25T00:00:00Z'), 'UTC', 25))).toEqual({
      start: '2026-05-25T00:00:00.000Z',
      end: '2026-06-25T00:00:00.000Z',
    });
  });

  it('starts in the previous month before the start day', () => {
    expect(iso(periodRange(new Date('2026-05-24T23:59:59Z'), 'UTC', 25))).toEqual({
      start: '2026-04-25T00:00:00.000Z',
      end: '2026-05-25T00:00:00.000Z',
    });
  });

  it('wraps across the year in the user timezone', () => {
    expect(iso(periodRange(new Date('2026-01-04T20:00:00Z'), 'Asia/Kolkata', 5))).toEqual({
      start: '2026-01-04T18:30:00.000Z',
      end: '2026-02-04T18:30:00.000Z',
    });
    expect(iso(periodRange(new Date('2026-01-03T00:00:00Z'), 'UTC', 28))).toEqual({
      start: '2025-12-28T00:00:00.000Z',
      end: '2026-01-28T00:00:00.000Z',
    });
  });

  it('rejects start days outside 1-28', () => {
    for (const day of [0, 29, 31, 1.5]) {
      expect(() => periodRange(new Date(), 'UTC', day)).toThrow(DateError);
    }
  });
});

describe('isFutureInTz', () => {
  const now = new Date('2026-11-14T20:00:00Z');

  it('allows anything up to the end of today in the user timezone', () => {
    expect(isFutureInTz(new Date('2026-11-14T23:59:59Z'), 'UTC', now)).toBe(false);
    expect(isFutureInTz(new Date('2026-11-15T00:00:00Z'), 'UTC', now)).toBe(true);
  });

  it('uses the user day, so "tomorrow in UTC" can be today locally', () => {
    // 20:00 UTC on 14 Nov is 15 Nov 01:30 in Kolkata, so 15 Nov is today there.
    expect(isFutureInTz(new Date('2026-11-15T10:00:00Z'), 'Asia/Kolkata', now)).toBe(false);
    expect(isFutureInTz(new Date('2026-11-15T18:30:00Z'), 'Asia/Kolkata', now)).toBe(true);
  });
});

describe('daysInMonth / addMonthsClamped', () => {
  it('knows month lengths including leap years', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
  });

  it('falls back to the last day of shorter months and recovers afterwards', () => {
    const start = { year: 2026, month: 1 };
    expect(addMonthsClamped(start, 1, 31)).toEqual({ year: 2026, month: 2, day: 28 });
    expect(addMonthsClamped(start, 2, 31)).toEqual({ year: 2026, month: 3, day: 31 });
    expect(addMonthsClamped(start, 3, 31)).toEqual({ year: 2026, month: 4, day: 30 });
    expect(addMonthsClamped({ year: 2024, month: 1 }, 1, 30)).toEqual({
      year: 2024,
      month: 2,
      day: 29,
    });
  });

  it('crosses years in both directions', () => {
    expect(addMonthsClamped({ year: 2026, month: 11 }, 3, 15)).toEqual({
      year: 2027,
      month: 2,
      day: 15,
    });
    expect(addMonthsClamped({ year: 2026, month: 1 }, -1, 31)).toEqual({
      year: 2025,
      month: 12,
      day: 31,
    });
    expect(addMonthsClamped({ year: 2026, month: 2 }, 12, 29)).toEqual({
      year: 2027,
      month: 2,
      day: 28,
    });
  });

  it('rejects invalid anchor days', () => {
    expect(() => addMonthsClamped({ year: 2026, month: 1 }, 1, 32)).toThrow(DateError);
  });
});

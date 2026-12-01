// Dates are stored as UTC instants. Calendar questions ("which day / month / budget
// period is this?") are answered in the user's IANA timezone. All ranges are half-open:
// start <= instant < end.

import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export class DateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DateError';
    this.code = code;
  }
}

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || timeZone.length === 0) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function assertTimeZone(timeZone) {
  if (!isValidTimeZone(timeZone)) {
    throw new DateError('INVALID_TIMEZONE', `Unknown timezone: ${String(timeZone)}`);
  }
}

function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new DateError('INVALID_DATE', 'Invalid date');
  }
  return date;
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Calendar date ({ year, month 1-12, day }) of an instant as seen in `timeZone`. */
export function localDateParts(value, timeZone) {
  assertTimeZone(timeZone);
  const [year, month, day] = formatInTimeZone(toDate(value), timeZone, 'yyyy-MM-dd')
    .split('-')
    .map(Number);
  return { year, month, day };
}

/** 'yyyy-MM-dd' of an instant in `timeZone`. */
export function toLocalDateString(value, timeZone) {
  assertTimeZone(timeZone);
  return formatInTimeZone(toDate(value), timeZone, 'yyyy-MM-dd');
}

/**
 * UTC instant of local midnight for a calendar date in `timeZone`.
 * Overflowing months/days are normalised (month 13 -> January of next year).
 */
export function localMidnightToUtc({ year, month, day }, timeZone) {
  assertTimeZone(timeZone);
  const normalised = new Date(Date.UTC(year, month - 1, day));
  const iso = normalised.toISOString().slice(0, 10);
  return fromZonedTime(`${iso}T00:00:00`, timeZone);
}

export function dayRange(value, timeZone) {
  const { year, month, day } = localDateParts(value, timeZone);
  return {
    start: localMidnightToUtc({ year, month, day }, timeZone),
    end: localMidnightToUtc({ year, month, day: day + 1 }, timeZone),
  };
}

export function monthRange(value, timeZone) {
  const { year, month } = localDateParts(value, timeZone);
  return {
    start: localMidnightToUtc({ year, month, day: 1 }, timeZone),
    end: localMidnightToUtc({ year, month: month + 1, day: 1 }, timeZone),
  };
}

/**
 * The budget/reporting period containing `value`, for periods that start on
 * `startDay` (1-28) of each month.
 */
export function periodRange(value, timeZone, startDay = 1) {
  if (!Number.isInteger(startDay) || startDay < 1 || startDay > 28) {
    throw new DateError('INVALID_START_DAY', 'Start day must be an integer from 1 to 28');
  }
  const { year, month, day } = localDateParts(value, timeZone);
  const startMonth = day >= startDay ? month : month - 1;
  return {
    start: localMidnightToUtc({ year, month: startMonth, day: startDay }, timeZone),
    end: localMidnightToUtc({ year, month: startMonth + 1, day: startDay }, timeZone),
  };
}

/** True when the instant falls on a calendar day after today in `timeZone`. */
export function isFutureInTz(value, timeZone, now = new Date()) {
  const { end } = dayRange(now, timeZone);
  return toDate(value).getTime() >= end.getTime();
}

/**
 * Adds months to a calendar date, keeping `anchorDay` where the month allows it and
 * otherwise falling back to the month's last day (31 Jan + 1 month -> 28/29 Feb).
 */
export function addMonthsClamped({ year, month }, months, anchorDay) {
  if (!Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 31) {
    throw new DateError('INVALID_DAY', 'Anchor day must be an integer from 1 to 31');
  }
  const totalMonths = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (totalMonths % 12) + 1;
  return {
    year: nextYear,
    month: nextMonth,
    day: Math.min(anchorDay, daysInMonth(nextYear, nextMonth)),
  };
}

// Recurring transaction scheduling and occurrence calculation helpers.

import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { daysInMonth, localDateParts } from './dates.js';

export const RECURRING_FREQUENCY_DAILY = 'daily';
export const RECURRING_FREQUENCY_WEEKLY = 'weekly';
export const RECURRING_FREQUENCY_MONTHLY = 'monthly';
export const RECURRING_FREQUENCY_YEARLY = 'yearly';

export const RECURRING_FREQUENCIES = [
  RECURRING_FREQUENCY_DAILY,
  RECURRING_FREQUENCY_WEEKLY,
  RECURRING_FREQUENCY_MONTHLY,
  RECURRING_FREQUENCY_YEARLY,
];

export const RECURRING_STATUS_ACTIVE = 'active';
export const RECURRING_STATUS_PAUSED = 'paused';
export const RECURRING_STATUS_CANCELLED = 'cancelled';

export const RECURRING_STATUSES = [
  RECURRING_STATUS_ACTIVE,
  RECURRING_STATUS_PAUSED,
  RECURRING_STATUS_CANCELLED,
];

/**
 * Computes the next occurrence date after currentDate for a recurring rule in timeZone.
 * Respects SPEC invariant: day 29-31 in shorter months falls on the last day of the month.
 *
 * @param {Date|string|number} currentDate - The current occurrence date
 * @param {string} frequency - daily, weekly, monthly, yearly
 * @param {string} timeZone - IANA timezone (e.g. 'Asia/Kolkata', 'UTC')
 * @param {number} [originalStartDay] - The day-of-month of the rule's initial start date
 * @returns {Date} The next occurrence date as a UTC Date instant
 */
export function computeNextOccurrence(
  currentDate,
  frequency,
  timeZone = 'UTC',
  originalStartDay = null,
) {
  const current = currentDate instanceof Date ? currentDate : new Date(currentDate);
  const parts = localDateParts(current, timeZone);
  const timeStr = formatInTimeZone(current, timeZone, 'HH:mm:ss.SSS');

  const baseDay =
    typeof originalStartDay === 'number' && originalStartDay >= 1 && originalStartDay <= 31
      ? originalStartDay
      : parts.day;

  if (frequency === RECURRING_FREQUENCY_DAILY) {
    // Add 1 calendar day
    const nextParts = localDateParts(new Date(current.getTime() + 24 * 60 * 60 * 1000), timeZone);
    const iso = `${String(nextParts.year).padStart(4, '0')}-${String(nextParts.month).padStart(2, '0')}-${String(nextParts.day).padStart(2, '0')}T${timeStr}`;
    return fromZonedTime(iso, timeZone);
  }

  if (frequency === RECURRING_FREQUENCY_WEEKLY) {
    // Add 7 calendar days
    const nextParts = localDateParts(
      new Date(current.getTime() + 7 * 24 * 60 * 60 * 1000),
      timeZone,
    );
    const iso = `${String(nextParts.year).padStart(4, '0')}-${String(nextParts.month).padStart(2, '0')}-${String(nextParts.day).padStart(2, '0')}T${timeStr}`;
    return fromZonedTime(iso, timeZone);
  }

  if (frequency === RECURRING_FREQUENCY_MONTHLY) {
    let nextYear = parts.year;
    let nextMonth = parts.month + 1;
    if (nextMonth > 12) {
      nextYear += 1;
      nextMonth = 1;
    }

    const maxDays = daysInMonth(nextYear, nextMonth);
    // SPEC: Day 29–31 in shorter months falls on the last day of the month.
    const targetDay = Math.min(baseDay, maxDays);

    const iso = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}T${timeStr}`;
    return fromZonedTime(iso, timeZone);
  }

  if (frequency === RECURRING_FREQUENCY_YEARLY) {
    const nextYear = parts.year + 1;
    const nextMonth = parts.month;
    const maxDays = daysInMonth(nextYear, nextMonth);
    // Handles Feb 29 on leap year falling on Feb 28 on non-leap years
    const targetDay = Math.min(baseDay, maxDays);

    const iso = `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}T${timeStr}`;
    return fromZonedTime(iso, timeZone);
  }

  throw new Error(`Unknown recurring frequency: ${String(frequency)}`);
}

/**
 * Projects upcoming occurrence dates for a rule without persisting them.
 *
 * @param {Object} rule - Rule containing frequency, startDate, endDate, nextOccurrenceDate, timezone, originalStartDay
 * @param {Object} options
 * @param {number} [options.count=10] - Maximum occurrences to project
 * @param {Date|string} [options.fromDate] - Start of projection window (defaults to now)
 * @param {Date|string} [options.toDate] - End of projection window
 * @returns {Date[]} Array of projected occurrence dates
 */
export function projectUpcomingOccurrences(
  rule,
  { count = 10, fromDate = new Date(), toDate = null } = {},
) {
  if (!rule || rule.status !== RECURRING_STATUS_ACTIVE) {
    return [];
  }

  const occurrences = [];
  const fromInstant = (fromDate instanceof Date ? fromDate : new Date(fromDate)).getTime();
  const toInstant = toDate
    ? (toDate instanceof Date ? toDate : new Date(toDate)).getTime()
    : Infinity;
  const ruleEndInstant = rule.endDate ? new Date(rule.endDate).getTime() : Infinity;
  const finalLimit = Math.min(toInstant, ruleEndInstant);

  const timeZone = rule.timezone || 'UTC';
  const startDay =
    rule.originalStartDay || (rule.startDate ? localDateParts(rule.startDate, timeZone).day : null);

  let current = rule.nextOccurrenceDate
    ? new Date(rule.nextOccurrenceDate)
    : new Date(rule.startDate);

  // Fast-forward if current is in the past
  while (current.getTime() < fromInstant) {
    const next = computeNextOccurrence(current, rule.frequency, timeZone, startDay);
    if (next.getTime() <= current.getTime()) break;
    current = next;
  }

  while (occurrences.length < count && current.getTime() <= finalLimit) {
    occurrences.push(new Date(current));
    const next = computeNextOccurrence(current, rule.frequency, timeZone, startDay);
    if (next.getTime() <= current.getTime()) break;
    current = next;
  }

  return occurrences;
}

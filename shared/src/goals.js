// Savings goal calculation helpers and constants.
// Money values are always stored and calculated as integer paise.

import { localDateParts } from './dates.js';

export const GOAL_STATUS_ACTIVE = 'active';
export const GOAL_STATUS_PAUSED = 'paused';
export const GOAL_STATUS_COMPLETED = 'completed';
export const GOAL_STATUS_ARCHIVED = 'archived';

export const GOAL_STATUSES = [
  GOAL_STATUS_ACTIVE,
  GOAL_STATUS_PAUSED,
  GOAL_STATUS_COMPLETED,
  GOAL_STATUS_ARCHIVED,
];

/**
 * Calculates progress percentage rounded to 1 decimal place.
 * Returns 0 if target is non-positive.
 */
export function calculateGoalProgress(savedPaise, targetPaise) {
  if (typeof targetPaise !== 'number' || targetPaise <= 0) {
    return 0;
  }
  const saved = typeof savedPaise === 'number' ? Math.max(0, savedPaise) : 0;
  const pct = (saved / targetPaise) * 100;
  return Math.round(pct * 10) / 10;
}

/**
 * Calculates remaining paise needed to reach the target amount.
 * Cannot be negative (floored at 0).
 */
export function calculateGoalRemaining(targetPaise, savedPaise) {
  const target = typeof targetPaise === 'number' ? Math.max(0, targetPaise) : 0;
  const saved = typeof savedPaise === 'number' ? Math.max(0, savedPaise) : 0;
  return Math.max(0, Math.round(target - saved));
}

/**
 * Calculates calendar months left until targetDate in the given timezone.
 * Returns a minimum of 1 month per SPEC.
 */
export function calculateMonthsLeft(targetDate, fromDate = new Date(), timeZone = 'UTC') {
  const target = localDateParts(targetDate, timeZone);
  const from = localDateParts(fromDate, timeZone);

  const diffMonths = (target.year - from.year) * 12 + (target.month - from.month);
  return Math.max(1, diffMonths);
}

/**
 * Calculates the required monthly contribution in integer paise.
 * Uses ceiling to ensure the full target is covered across remaining months.
 * Minimum months left is 1.
 */
export function calculateRequiredMonthly(remainingPaise, monthsLeft) {
  const rem = typeof remainingPaise === 'number' ? Math.max(0, remainingPaise) : 0;
  if (rem <= 0) {
    return 0;
  }
  const validMonths = typeof monthsLeft === 'number' && monthsLeft > 0 ? monthsLeft : 1;
  return Math.ceil(rem / validMonths);
}

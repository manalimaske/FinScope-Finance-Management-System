// Budget calculation utilities and constants.
// Money is always in integer paise.

export const THRESHOLD_50 = 50;
export const THRESHOLD_75 = 75;
export const THRESHOLD_90 = 90;
export const THRESHOLD_100 = 100;
export const THRESHOLD_EXCEEDED = 101; // Represents spending exceeding 100%

export const BUDGET_ALERT_THRESHOLDS = [
  THRESHOLD_50,
  THRESHOLD_75,
  THRESHOLD_90,
  THRESHOLD_100,
  THRESHOLD_EXCEEDED,
];

export function thresholdLabel(threshold) {
  if (threshold === THRESHOLD_EXCEEDED) {
    return 'Exceeded';
  }
  return `${threshold}%`;
}

/**
 * Calculates net spending from expenses and refunds in integer paise.
 * Net spent cannot be negative.
 */
export function calculateSpent(expensesPaise, refundsPaise = 0) {
  const exp = typeof expensesPaise === 'number' ? expensesPaise : 0;
  const ref = typeof refundsPaise === 'number' ? refundsPaise : 0;
  return Math.max(0, Math.round(exp) - Math.round(ref));
}

/**
 * Calculates remaining budget in integer paise.
 * Can be negative if over budget.
 */
export function calculateRemaining(limitPaise, spentPaise) {
  const lim = typeof limitPaise === 'number' ? limitPaise : 0;
  const sp = typeof spentPaise === 'number' ? spentPaise : 0;
  return Math.round(lim) - Math.round(sp);
}

/**
 * Calculates percentage utilization, rounded to 1 decimal place.
 * Returns 0 if limit is not positive.
 */
export function calculateUtilization(spentPaise, limitPaise) {
  if (typeof limitPaise !== 'number' || limitPaise <= 0) {
    return 0;
  }
  const sp = typeof spentPaise === 'number' ? spentPaise : 0;
  const pct = (sp / limitPaise) * 100;
  return Math.round(pct * 10) / 10;
}

/**
 * Returns all alert thresholds that have been crossed based on utilization percentage.
 */
export function getCrossedThresholds(utilization) {
  if (typeof utilization !== 'number' || utilization < 50) {
    return [];
  }
  const crossed = [];
  if (utilization >= 50) crossed.push(THRESHOLD_50);
  if (utilization >= 75) crossed.push(THRESHOLD_75);
  if (utilization >= 90) crossed.push(THRESHOLD_90);
  if (utilization >= 100) crossed.push(THRESHOLD_100);
  if (utilization > 100) crossed.push(THRESHOLD_EXCEEDED);
  return crossed;
}

/**
 * Returns unspent paise to carry forward to the next period.
 * Only positive unused amount is carried forward (capped at 0).
 */
export function calculateCarryForward(previousLimitPaise, previousSpentPaise) {
  if (typeof previousLimitPaise !== 'number' || previousLimitPaise <= 0) {
    return 0;
  }
  const sp = typeof previousSpentPaise === 'number' ? previousSpentPaise : 0;
  return Math.max(0, Math.round(previousLimitPaise) - Math.round(sp));
}

/**
 * Checks whether the sum of category limits does not exceed the overall budget limit.
 */
export function validateCategoryLimitsSum(categoryLimits, overallLimit) {
  if (!Array.isArray(categoryLimits) || categoryLimits.length === 0) {
    return true;
  }
  const total = categoryLimits.reduce((sum, item) => sum + (item.limit || 0), 0);
  return total <= (overallLimit || 0);
}

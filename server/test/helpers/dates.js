// Dates for tests that must stay valid whenever the suite runs (no hardcoded calendar days).

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 'YYYY-MM-DD' for `days` days ago in UTC. With days >= 1 this is never a future day in any
 * timezone (UTC-12 to UTC+14), so the "no future transactions" rule never rejects it.
 */
export function daysAgo(days) {
  if (!Number.isInteger(days) || days < 1) {
    throw new Error('daysAgo needs a whole number of days >= 1');
  }
  return new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10);
}

/** A budget-style period that safely contains every date from 30 days ago to 30 days ahead. */
export function periodAroundNow() {
  return {
    periodStart: new Date(Date.now() - 30 * DAY_MS),
    periodEnd: new Date(Date.now() + 30 * DAY_MS),
  };
}

/** A date `days` days in the future (for goal target dates and similar). */
export function daysFromNow(days) {
  return new Date(Date.now() + days * DAY_MS);
}

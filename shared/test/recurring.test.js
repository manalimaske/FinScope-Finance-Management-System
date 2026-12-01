import {
  RECURRING_FREQUENCIES,
  RECURRING_FREQUENCY_DAILY,
  RECURRING_FREQUENCY_MONTHLY,
  RECURRING_FREQUENCY_WEEKLY,
  RECURRING_FREQUENCY_YEARLY,
  RECURRING_STATUS_ACTIVE,
  RECURRING_STATUSES,
  computeNextOccurrence,
  projectUpcomingOccurrences,
} from '../src/recurring.js';
import { localDateParts } from '../src/dates.js';

describe('recurring calculations module', () => {
  describe('constants', () => {
    it('defines expected recurring frequencies', () => {
      expect(RECURRING_FREQUENCIES).toEqual([
        RECURRING_FREQUENCY_DAILY,
        RECURRING_FREQUENCY_WEEKLY,
        RECURRING_FREQUENCY_MONTHLY,
        RECURRING_FREQUENCY_YEARLY,
      ]);
      expect(RECURRING_STATUSES).toContain(RECURRING_STATUS_ACTIVE);
    });
  });

  describe('computeNextOccurrence', () => {
    it('advances daily frequency by 1 calendar day', () => {
      const current = new Date('2026-03-15T10:00:00.000Z');
      const next = computeNextOccurrence(current, RECURRING_FREQUENCY_DAILY, 'UTC');
      expect(localDateParts(next, 'UTC')).toEqual({ year: 2026, month: 3, day: 16 });
    });

    it('advances weekly frequency by 7 calendar days', () => {
      const current = new Date('2026-03-15T10:00:00.000Z');
      const next = computeNextOccurrence(current, RECURRING_FREQUENCY_WEEKLY, 'UTC');
      expect(localDateParts(next, 'UTC')).toEqual({ year: 2026, month: 3, day: 22 });
    });

    it('advances monthly frequency normally for standard days', () => {
      const current = new Date('2026-03-15T10:00:00.000Z');
      const next = computeNextOccurrence(current, RECURRING_FREQUENCY_MONTHLY, 'UTC', 15);
      expect(localDateParts(next, 'UTC')).toEqual({ year: 2026, month: 4, day: 15 });
    });

    it('clamps to the last day of shorter months (SPEC: Day 29–31 falls on last day)', () => {
      // Jan 31 -> Feb 28 in non-leap year (2026 is non-leap)
      const jan31 = new Date('2026-01-31T12:00:00.000Z');
      const feb = computeNextOccurrence(jan31, RECURRING_FREQUENCY_MONTHLY, 'UTC', 31);
      expect(localDateParts(feb, 'UTC')).toEqual({ year: 2026, month: 2, day: 28 });

      // Aug 31 -> Sep 30 (September has 30 days)
      const aug31 = new Date('2026-08-31T12:00:00.000Z');
      const sep = computeNextOccurrence(aug31, RECURRING_FREQUENCY_MONTHLY, 'UTC', 31);
      expect(localDateParts(sep, 'UTC')).toEqual({ year: 2026, month: 9, day: 30 });
    });

    it('restores originalStartDay in subsequent months with enough days', () => {
      // Starting on 31st: Feb 28 -> March 31
      const feb28 = new Date('2026-02-28T12:00:00.000Z');
      const mar = computeNextOccurrence(feb28, RECURRING_FREQUENCY_MONTHLY, 'UTC', 31);
      expect(localDateParts(mar, 'UTC')).toEqual({ year: 2026, month: 3, day: 31 });
    });

    it('advances yearly frequency by 1 year', () => {
      const current = new Date('2026-05-20T10:00:00.000Z');
      const next = computeNextOccurrence(current, RECURRING_FREQUENCY_YEARLY, 'UTC', 20);
      expect(localDateParts(next, 'UTC')).toEqual({ year: 2027, month: 5, day: 20 });
    });

    it('handles leap year Feb 29 yearly advance to Feb 28 on non-leap year', () => {
      // 2028 is a leap year (Feb 29 exists)
      const leapDay = new Date('2028-02-29T10:00:00.000Z');
      const nonLeapNext = computeNextOccurrence(leapDay, RECURRING_FREQUENCY_YEARLY, 'UTC', 29);
      expect(localDateParts(nonLeapNext, 'UTC')).toEqual({ year: 2029, month: 2, day: 28 });
    });
  });

  describe('projectUpcomingOccurrences', () => {
    it('returns empty array when rule is not active', () => {
      const rule = {
        status: 'paused',
        frequency: RECURRING_FREQUENCY_MONTHLY,
        nextOccurrenceDate: new Date('2026-04-01T00:00:00Z'),
      };
      expect(projectUpcomingOccurrences(rule)).toEqual([]);
    });

    it('projects up to the requested count', () => {
      const rule = {
        status: 'active',
        frequency: RECURRING_FREQUENCY_WEEKLY,
        nextOccurrenceDate: new Date('2026-04-01T00:00:00Z'),
        startDate: new Date('2026-04-01T00:00:00Z'),
        timezone: 'UTC',
      };

      const occurrences = projectUpcomingOccurrences(rule, {
        count: 4,
        fromDate: new Date('2026-04-01T00:00:00Z'),
      });
      expect(occurrences).toHaveLength(4);
      expect(localDateParts(occurrences[0], 'UTC')).toEqual({ year: 2026, month: 4, day: 1 });
      expect(localDateParts(occurrences[1], 'UTC')).toEqual({ year: 2026, month: 4, day: 8 });
      expect(localDateParts(occurrences[2], 'UTC')).toEqual({ year: 2026, month: 4, day: 15 });
      expect(localDateParts(occurrences[3], 'UTC')).toEqual({ year: 2026, month: 4, day: 22 });
    });

    it('stops projecting when endDate is reached', () => {
      const rule = {
        status: 'active',
        frequency: RECURRING_FREQUENCY_DAILY,
        nextOccurrenceDate: new Date('2026-04-01T00:00:00Z'),
        startDate: new Date('2026-04-01T00:00:00Z'),
        endDate: new Date('2026-04-03T12:00:00Z'),
        timezone: 'UTC',
      };

      const occurrences = projectUpcomingOccurrences(rule, {
        count: 10,
        fromDate: new Date('2026-04-01T00:00:00Z'),
      });
      expect(occurrences).toHaveLength(3); // April 1, 2, 3
    });
  });
});

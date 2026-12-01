import { CURRENCY_CODES, REPORTING_PERIODS, THEMES } from '@finscope/shared/preferences';
import { z } from 'zod';
import { signedPaiseSchema, timeZoneSchema } from './common.js';

const OPAQUE_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name cannot be empty').max(100).optional(),
    preferences: z
      .object({
        currency: z
          .string()
          .trim()
          .toUpperCase()
          .refine((c) => CURRENCY_CODES.includes(c), 'Unsupported currency')
          .optional(),
        timezone: timeZoneSchema.optional(),
        monthlyIncome: signedPaiseSchema
          .refine((v) => v >= 0, 'Monthly income cannot be negative')
          .optional(),
        budgetStartDay: z.number().int().min(1).max(28).optional(),
        reportingPeriod: z.enum(REPORTING_PERIODS).optional(),
        theme: z.enum(THEMES).optional(),
        notifications: z
          .object({
            budgetAlerts: z.boolean().optional(),
            weeklySummary: z.boolean().optional(),
            accountActivity: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const changeEmailSchema = z
  .object({
    newEmail: z.string().trim().toLowerCase().email('Must be a valid email').max(254),
    password: z.string().min(1, 'Password is required').max(256),
  })
  .strict();

export const confirmEmailSchema = z
  .object({
    token: z.string().regex(OPAQUE_TOKEN_REGEX, 'Invalid or expired token'),
  })
  .strict();

import {
  ACCOUNT_TYPES,
  CURRENCY_CODES,
  REPORTING_PERIODS,
  THEMES,
} from '@finscope/shared/preferences';
import { z } from 'zod';
import { signedPaiseSchema, timeZoneSchema } from './common.js';

export const completeSetupSchema = z
  .object({
    preferences: z
      .object({
        currency: z
          .string()
          .trim()
          .toUpperCase()
          .refine((c) => CURRENCY_CODES.includes(c), 'Unsupported currency'),
        timezone: timeZoneSchema,
        monthlyIncome: signedPaiseSchema
          .refine((v) => v >= 0, 'Monthly income cannot be negative')
          .default(0),
        budgetStartDay: z.number().int().min(1).max(28).default(1),
        reportingPeriod: z.enum(REPORTING_PERIODS).default('calendar_month'),
        theme: z.enum(THEMES).default('system'),
        notifications: z
          .object({
            budgetAlerts: z.boolean().default(true),
            weeklySummary: z.boolean().default(false),
            accountActivity: z.boolean().default(true),
          })
          .strict()
          .optional(),
      })
      .strict(),
    account: z
      .object({
        name: z.string().trim().min(1, 'Account name is required').max(100),
        type: z.enum(ACCOUNT_TYPES),
        openingBalance: signedPaiseSchema,
      })
      .strict()
      .superRefine((val, ctx) => {
        if (val.type !== 'Credit Card' && val.openingBalance < 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['openingBalance'],
            message: 'Only credit card accounts can have a negative opening balance.',
          });
        }
      }),
  })
  .strict();

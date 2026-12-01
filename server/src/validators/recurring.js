import { z } from 'zod';
import mongoose from 'mongoose';
import { RECURRING_FREQUENCIES, RECURRING_STATUSES } from '@finscope/shared/recurring';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId.',
});

export const createRecurringRuleSchema = z
  .object({
    accountId: objectIdSchema,
    categoryId: objectIdSchema,
    type: z.enum(['income', 'expense'], {
      errorMap: () => ({ message: "Type must be either 'income' or 'expense'." }),
    }),
    amount: z
      .number({ required_error: 'Amount is required.' })
      .int('Amount must be an integer in paise.')
      .positive('Amount must be greater than zero.'),
    description: z
      .string({ required_error: 'Description is required.' })
      .trim()
      .min(1, 'Description cannot be empty.')
      .max(200, 'Description must be 200 characters or fewer.'),
    notes: z.string().max(1000).nullable().optional().default(null),
    frequency: z.enum(RECURRING_FREQUENCIES, {
      errorMap: () => ({
        message: `Frequency must be one of: ${RECURRING_FREQUENCIES.join(', ')}.`,
      }),
    }),
    startDate: z
      .string({ required_error: 'Start date is required.' })
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid start date.'),
    endDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid end date.')
      .nullable()
      .optional()
      .default(null),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endDate && data.startDate) {
      const start = new Date(data.startDate).getTime();
      const end = new Date(data.endDate).getTime();
      if (end <= start) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'End date must be after start date.',
          path: ['endDate'],
        });
      }
    }
  });

export const updateRecurringRuleSchema = z
  .object({
    accountId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    type: z.enum(['income', 'expense']).optional(),
    amount: z
      .number()
      .int('Amount must be an integer in paise.')
      .positive('Amount must be greater than zero.')
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Description cannot be empty.')
      .max(200, 'Description must be 200 characters or fewer.')
      .optional(),
    notes: z.string().max(1000).nullable().optional(),
    frequency: z.enum(RECURRING_FREQUENCIES).optional(),
    endDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid end date.')
      .nullable()
      .optional(),
  })
  .strict();

export const updateRecurringStatusSchema = z
  .object({
    status: z.enum(RECURRING_STATUSES, {
      errorMap: () => ({
        message: `Status must be one of: ${RECURRING_STATUSES.join(', ')}.`,
      }),
    }),
  })
  .strict();

export const recurringQuerySchema = z
  .object({
    status: z.enum(RECURRING_STATUSES).optional(),
    type: z.enum(['income', 'expense']).optional(),
  })
  .strict();

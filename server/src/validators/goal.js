import { z } from 'zod';
import mongoose from 'mongoose';
import { GOAL_STATUSES } from '@finscope/shared/goals';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId.',
});

export const createGoalSchema = z
  .object({
    name: z
      .string({ required_error: 'Goal name is required.' })
      .trim()
      .min(1, 'Goal name cannot be empty.')
      .max(100, 'Goal name must be 100 characters or fewer.'),
    targetAmount: z
      .number({ required_error: 'Target amount is required.' })
      .int('Target amount must be an integer in paise.')
      .positive('Target amount must be greater than zero.'),
    targetDate: z
      .string({ required_error: 'Target date is required.' })
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid target date.')
      .refine((val) => new Date(val).getTime() > Date.now(), 'Target date must be in the future.'),
    initialSavedAmount: z
      .number()
      .int('Initial saved amount must be an integer in paise.')
      .nonnegative('Initial saved amount cannot be negative.')
      .optional()
      .default(0),
    icon: z.string().max(50).optional().default('target'),
    color: z.string().max(20).optional().default('#10B981'),
    notes: z.string().max(1000).nullable().optional().default(null),
  })
  .strict();

export const updateGoalSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Goal name cannot be empty.')
      .max(100, 'Goal name must be 100 characters or fewer.')
      .optional(),
    targetAmount: z
      .number()
      .int('Target amount must be an integer in paise.')
      .positive('Target amount must be greater than zero.')
      .optional(),
    targetDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid target date.')
      .optional(),
    initialSavedAmount: z
      .number()
      .int('Initial saved amount must be an integer in paise.')
      .nonnegative('Initial saved amount cannot be negative.')
      .optional(),
    icon: z.string().max(50).optional(),
    color: z.string().max(20).optional(),
    notes: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const updateGoalStatusSchema = z
  .object({
    status: z.enum(GOAL_STATUSES, {
      errorMap: () => ({ message: `Status must be one of: ${GOAL_STATUSES.join(', ')}.` }),
    }),
  })
  .strict();

export const createContributionSchema = z
  .object({
    amount: z
      .number({ required_error: 'Contribution amount is required.' })
      .int('Contribution amount must be an integer in paise.')
      .positive('Contribution amount must be greater than zero.'),
    date: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid contribution date.')
      .optional(),
    notes: z.string().max(500).nullable().optional().default(null),
  })
  .strict();

export const updateContributionSchema = z
  .object({
    amount: z
      .number()
      .int('Contribution amount must be an integer in paise.')
      .positive('Contribution amount must be greater than zero.')
      .optional(),
    date: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid contribution date.')
      .optional(),
    notes: z.string().max(500).nullable().optional(),
  })
  .strict();

import { z } from 'zod';
import mongoose from 'mongoose';
import { validateCategoryLimitsSum } from '@finscope/shared/budgets';

const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId.',
});

const categoryLimitItemSchema = z
  .object({
    categoryId: objectIdSchema,
    limit: z
      .number({ required_error: 'Category limit is required.' })
      .int('Category limit must be an integer in paise.')
      .positive('Category limit must be greater than zero.'),
    carryForward: z.boolean().optional().default(false),
  })
  .strict();

export const createBudgetSchema = z
  .object({
    periodDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid periodDate.')
      .optional(),
    periodStart: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid periodStart.')
      .optional(),
    periodEnd: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid periodEnd.')
      .optional(),
    overallLimit: z
      .number({ required_error: 'Overall limit is required.' })
      .int('Overall limit must be an integer in paise.')
      .positive('Overall limit must be greater than zero.'),
    categoryLimits: z.array(categoryLimitItemSchema).optional().default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    // 1. Check duplicate categoryIds
    if (Array.isArray(data.categoryLimits)) {
      const seen = new Set();
      for (let i = 0; i < data.categoryLimits.length; i += 1) {
        const catId = data.categoryLimits[i].categoryId;
        if (seen.has(catId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Duplicate category limit in budget.',
            path: ['categoryLimits', i, 'categoryId'],
          });
        }
        seen.add(catId);
      }

      // 2. Sum of category limits <= overallLimit
      if (!validateCategoryLimitsSum(data.categoryLimits, data.overallLimit)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Sum of category limits cannot exceed the overall budget limit.',
          path: ['categoryLimits'],
        });
      }
    }
  });

export const updateBudgetSchema = z
  .object({
    overallLimit: z
      .number()
      .int('Overall limit must be an integer in paise.')
      .positive('Overall limit must be greater than zero.')
      .optional(),
    categoryLimits: z.array(categoryLimitItemSchema).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Array.isArray(data.categoryLimits)) {
      const seen = new Set();
      for (let i = 0; i < data.categoryLimits.length; i += 1) {
        const catId = data.categoryLimits[i].categoryId;
        if (seen.has(catId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Duplicate category limit in budget.',
            path: ['categoryLimits', i, 'categoryId'],
          });
        }
        seen.add(catId);
      }

      if (data.overallLimit && !validateCategoryLimitsSum(data.categoryLimits, data.overallLimit)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Sum of category limits cannot exceed the overall budget limit.',
          path: ['categoryLimits'],
        });
      }
    }
  });

export const budgetQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    periodDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid periodDate.')
      .optional(),
  })
  .strict();

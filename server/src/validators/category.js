import { z } from 'zod';
import { CATEGORY_TYPES } from '@finscope/shared/categories';

export const createCategorySchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required.' })
      .trim()
      .min(1, 'Name is required.')
      .max(50, 'Name must be at most 50 characters.'),
    type: z.enum(CATEGORY_TYPES, {
      errorMap: () => ({ message: 'Invalid category type.' }),
    }),
    icon: z
      .string({ required_error: 'Icon is required.' })
      .trim()
      .min(1, 'Icon is required.')
      .max(50, 'Icon must be at most 50 characters.'),
    color: z
      .string({ required_error: 'Color is required.' })
      .trim()
      .min(1, 'Color is required.')
      .max(20, 'Color must be at most 20 characters.'),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required.')
      .max(50, 'Name must be at most 50 characters.')
      .optional(),
    icon: z
      .string()
      .trim()
      .min(1, 'Icon is required.')
      .max(50, 'Icon must be at most 50 characters.')
      .optional(),
    color: z
      .string()
      .trim()
      .min(1, 'Color is required.')
      .max(20, 'Color must be at most 20 characters.')
      .optional(),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.icon !== undefined || data.color !== undefined,
    { message: 'At least one field (name, icon, color) must be provided.' },
  );

export const listCategoriesQuerySchema = z
  .object({
    type: z.enum(CATEGORY_TYPES).optional(),
    archived: z.enum(['true', 'false', 'all']).optional(),
  })
  .strict();

export const categoryTotalsQuerySchema = z
  .object({
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD.')
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD.')
      .optional(),
    type: z.enum(CATEGORY_TYPES).optional(),
  })
  .strict();

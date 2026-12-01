import { z } from 'zod';
import { REPORT_PRESETS } from '@finscope/shared/reports';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const reportQuerySchema = z
  .object({
    preset: z.enum(REPORT_PRESETS).optional(),
    startDate: z.string().regex(DATE_REGEX, 'Start date must be YYYY-MM-DD').optional(),
    endDate: z.string().regex(DATE_REGEX, 'End date must be YYYY-MM-DD').optional(),
  })
  .refine(
    (data) => {
      if (data.preset === 'custom' || (!data.preset && data.startDate && data.endDate)) {
        return !!data.startDate && !!data.endDate;
      }
      return true;
    },
    { message: 'Both startDate and endDate are required when using custom range' },
  )
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    { message: 'startDate must be before or equal to endDate' },
  );

export const exportTransactionsQuerySchema = z
  .object({
    preset: z.enum(REPORT_PRESETS).optional(),
    startDate: z.string().regex(DATE_REGEX, 'Start date must be YYYY-MM-DD').optional(),
    endDate: z.string().regex(DATE_REGEX, 'End date must be YYYY-MM-DD').optional(),
    type: z.enum(['income', 'expense', 'transfer', 'refund']).optional(),
    categoryId: z
      .string()
      .regex(/^[a-fA-F0-9]{24}$/, 'Invalid category ID')
      .optional(),
    accountId: z
      .string()
      .regex(/^[a-fA-F0-9]{24}$/, 'Invalid account ID')
      .optional(),
    search: z.string().max(100).optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }
      return true;
    },
    { message: 'startDate must be before or equal to endDate' },
  );

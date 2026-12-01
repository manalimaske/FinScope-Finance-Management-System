import { z } from 'zod';

export const dashboardQuerySchema = z
  .object({
    period: z.enum(['this-month', 'last-month', 'custom']).default('this-month'),
    startDate: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid start date format.')
      .optional(),
    endDate: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid end date format.')
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.period === 'custom') {
      if (!data.startDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: 'startDate is required when period is custom.',
        });
      }
      if (!data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['endDate'],
          message: 'endDate is required when period is custom.',
        });
      }
      if (data.startDate && data.endDate) {
        if (new Date(data.startDate).getTime() > new Date(data.endDate).getTime()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['startDate'],
            message: 'startDate cannot be after endDate.',
          });
        }
      }
    }
  });

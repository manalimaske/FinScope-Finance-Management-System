import { z } from 'zod';
import { ACCOUNT_TYPES } from '@finscope/shared/preferences';
import { isPaise } from '@finscope/shared/money';

export const createAccountSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required.' })
      .trim()
      .min(1, 'Name is required.')
      .max(100, 'Name must be at most 100 characters.'),
    type: z.enum(ACCOUNT_TYPES, {
      errorMap: () => ({ message: 'Invalid account type.' }),
    }),
    openingBalance: z
      .number({ required_error: 'Opening balance is required.' })
      .int('Opening balance must be an integer number of paise.')
      .refine(isPaise, 'Opening balance is out of allowed range.'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.type !== 'Credit Card' && data.openingBalance < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['openingBalance'],
        message: 'Opening balance cannot be negative for this account type.',
      });
    }
  });

export const updateAccountSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required.')
      .max(100, 'Name must be at most 100 characters.')
      .optional(),
    type: z
      .enum(ACCOUNT_TYPES, {
        errorMap: () => ({ message: 'Invalid account type.' }),
      })
      .optional(),
    openingBalance: z
      .number()
      .int('Opening balance must be an integer number of paise.')
      .refine(isPaise, 'Opening balance is out of allowed range.')
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.type !== undefined &&
      data.type !== 'Credit Card' &&
      data.openingBalance !== undefined
    ) {
      if (data.openingBalance < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['openingBalance'],
          message: 'Opening balance cannot be negative for this account type.',
        });
      }
    }
  });

export const listAccountsQuerySchema = z
  .object({
    archived: z.enum(['true', 'false', 'all']).optional(),
  })
  .strict();

export const accountHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

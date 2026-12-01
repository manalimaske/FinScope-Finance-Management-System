import { z } from 'zod';
import mongoose from 'mongoose';
import { MAX_TRANSACTION_ATTACHMENTS, TRANSACTION_TYPES } from '@finscope/shared/transactions';

const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId.',
});

export const createTransactionSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES, {
      errorMap: () => ({ message: 'Invalid transaction type.' }),
    }),
    amount: z
      .number({ required_error: 'Amount is required.' })
      .int('Amount must be an integer number of paise.')
      .positive('Amount must be greater than zero.'),
    accountId: objectIdSchema,
    toAccountId: objectIdSchema.optional().nullable(),
    categoryId: objectIdSchema.optional().nullable(),
    date: z
      .string({ required_error: 'Date is required.' })
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date format.'),
    description: z
      .string({ required_error: 'Description is required.' })
      .trim()
      .min(1, 'Description is required.')
      .max(200, 'Description must be at most 200 characters.'),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes must be at most 1000 characters.')
      .optional()
      .nullable(),
    attachments: z
      .array(objectIdSchema)
      .max(
        MAX_TRANSACTION_ATTACHMENTS,
        `Cannot attach more than ${MAX_TRANSACTION_ATTACHMENTS} receipts.`,
      )
      .optional(),
    refundOf: objectIdSchema.optional().nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    // Transfer rules
    if (data.type === 'transfer') {
      if (!data.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Destination account is required for transfers.',
        });
      } else if (data.accountId === data.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Source and destination accounts must be different.',
        });
      }
      if (data.categoryId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['categoryId'],
          message: 'Transfers do not have a category.',
        });
      }
    } else {
      // Non-transfer rules
      if (!data.categoryId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['categoryId'],
          message: 'Category is required for this transaction type.',
        });
      }
      if (data.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Destination account is only allowed for transfers.',
        });
      }
    }
  });

export const updateTransactionSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES).optional(),
    amount: z
      .number()
      .int('Amount must be an integer number of paise.')
      .positive('Amount must be greater than zero.')
      .optional(),
    accountId: objectIdSchema.optional(),
    toAccountId: objectIdSchema.optional().nullable(),
    categoryId: objectIdSchema.optional().nullable(),
    date: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date format.')
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Description is required.')
      .max(200, 'Description must be at most 200 characters.')
      .optional(),
    notes: z
      .string()
      .trim()
      .max(1000, 'Notes must be at most 1000 characters.')
      .optional()
      .nullable(),
    attachments: z
      .array(objectIdSchema)
      .max(
        MAX_TRANSACTION_ATTACHMENTS,
        `Cannot attach more than ${MAX_TRANSACTION_ATTACHMENTS} receipts.`,
      )
      .optional(),
    refundOf: objectIdSchema.optional().nullable(),
  })
  .strict();

export const listTransactionsQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    type: z.enum(TRANSACTION_TYPES).optional(),
    accountId: objectIdSchema.optional(),
    categoryId: objectIdSchema.optional(),
    minAmount: z.coerce.number().int().min(0, 'minAmount must be non-negative.').optional(),
    maxAmount: z.coerce.number().int().min(0, 'maxAmount must be non-negative.').optional(),
    startDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid start date.')
      .optional(),
    endDate: z
      .string()
      .refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid end date.')
      .optional(),
    sortBy: z.enum(['date', 'amount']).default('date'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.minAmount !== undefined && data.maxAmount !== undefined) {
      if (data.minAmount > data.maxAmount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['minAmount'],
          message: 'minAmount cannot be greater than maxAmount.',
        });
      }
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
  });

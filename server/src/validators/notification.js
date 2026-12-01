import { z } from 'zod';
import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '@finscope/shared/notifications';

export const objectIdSchema = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId.',
});

export const notificationQuerySchema = z
  .object({
    read: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === true || val === 'true')),
    type: z.enum(NOTIFICATION_TYPES).optional(),
    limit: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val ? Number(val) : 50)),
    cursor: z.string().optional(),
  })
  .strict();

export const updateNotificationPreferencesSchema = z
  .record(
    z.string().refine((k) => NOTIFICATION_TYPES.includes(k), {
      message: 'Invalid notification type key.',
    }),
    z
      .object({
        inApp: z.boolean().optional(),
        email: z.boolean().optional(),
      })
      .strict(),
  )
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one notification preference must be provided.',
  });

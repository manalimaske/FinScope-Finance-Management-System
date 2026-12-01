import { passwordIssues } from '@finscope/shared/password';
import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const newPasswordSchema = z.string().superRefine((password, ctx) => {
  for (const message of passwordIssues(password)) {
    ctx.addIssue({ code: 'custom', message });
  }
});

// Existing passwords are only compared, never re-validated against today's policy.
const currentPasswordSchema = z.string().min(1, 'Password is required').max(1000);

const nameSchema = z.string().trim().min(1, 'Name is required').max(100, 'Name is too long');

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Invalid link');

export const registerSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: newPasswordSchema,
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: currentPasswordSchema,
  reactivate: z.boolean().optional(),
});

export const emailOnlySchema = z.strictObject({ email: emailSchema });

export const tokenOnlySchema = z.strictObject({ token: tokenSchema });

export const resetPasswordSchema = z.strictObject({
  token: tokenSchema,
  password: newPasswordSchema,
});

export const changePasswordSchema = z.strictObject({
  currentPassword: currentPasswordSchema,
  newPassword: newPasswordSchema,
});

export const confirmPasswordSchema = z.strictObject({ password: currentPasswordSchema });

export const deleteAccountSchema = z.strictObject({
  password: currentPasswordSchema,
  confirmation: z.literal('DELETE', { message: 'Type DELETE to confirm' }),
});

export const emptyBodySchema = z.strictObject({});

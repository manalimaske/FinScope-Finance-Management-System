import { passwordIssues } from '@finscope/shared/password';
import { z } from 'zod';

// Client-side checks for instant feedback only; the server validates everything again.

const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'));

const newPassword = z.string().superRefine((password, ctx) => {
  const [first] = passwordIssues(password);
  if (first) ctx.addIssue({ code: 'custom', message: first });
});

const password = z.string().min(1, 'Password is required');

const withConfirmation = (schema, field) =>
  schema.refine((values) => values[field] === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginFormSchema = z.object({ email, password });

export const registerFormSchema = withConfirmation(
  z.object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
    email,
    password: newPassword,
    confirmPassword: z.string(),
  }),
  'password',
);

export const emailFormSchema = z.object({ email });

export const resetPasswordFormSchema = withConfirmation(
  z.object({ password: newPassword, confirmPassword: z.string() }),
  'password',
);

export const changePasswordFormSchema = withConfirmation(
  z.object({ currentPassword: password, newPassword, confirmPassword: z.string() }),
  'newPassword',
).refine((values) => values.newPassword !== values.currentPassword, {
  message: 'New password must be different from your current password',
  path: ['newPassword'],
});

export const confirmPasswordFormSchema = z.object({ password });

export const deleteAccountFormSchema = z.object({
  password,
  confirmation: z.literal('DELETE', { message: 'Type DELETE in capital letters to confirm' }),
});

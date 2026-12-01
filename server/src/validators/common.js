import { MAX_PAISE } from '@finscope/shared/money';
import { isValidTimeZone } from '@finscope/shared/dates';
import { z } from 'zod';

/** A MongoDB ObjectId as a 24-character hex string. */
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

/** Money in integer paise, strictly positive (amounts, limits, targets). */
export const positivePaiseSchema = z
  .number()
  .int('Amount must be a whole number of paise')
  .positive('Amount must be greater than zero')
  .max(MAX_PAISE, 'Amount is too large');

/** Money in integer paise that may be zero or negative (opening balances). */
export const signedPaiseSchema = z
  .number()
  .int('Amount must be a whole number of paise')
  .min(-MAX_PAISE, 'Amount is too small')
  .max(MAX_PAISE, 'Amount is too large');

export const timeZoneSchema = z.string().refine(isValidTimeZone, 'Must be a valid IANA timezone');

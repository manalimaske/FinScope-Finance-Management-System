// Money is always an integer number of paise (1/100 of the currency unit).
// Conversions go through strings and integer maths so no float error can creep in.

export const MAX_PAISE = 10_000_000_000_000;

const AMOUNT_PATTERN = /^(-)?(\d*)(?:\.(\d{1,2}))?$/;

export class MoneyError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'MoneyError';
    this.code = code;
  }
}

export function isPaise(value) {
  return Number.isSafeInteger(value) && Math.abs(value) <= MAX_PAISE;
}

export function assertPaise(value) {
  if (!isPaise(value)) {
    throw new MoneyError('INVALID_AMOUNT', 'Amount must be an integer number of paise');
  }
  return value;
}

/**
 * Converts a user-entered amount ("1,234.50", "12", 12.5) into integer paise.
 * Rejects more than two decimal places, exponents and out-of-range values.
 */
export function toPaise(input, { allowNegative = false } = {}) {
  let text;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new MoneyError('INVALID_AMOUNT', 'Amount must be a finite number');
    }
    text = String(input);
  } else if (typeof input === 'string') {
    text = input.trim().replaceAll(',', '');
  } else {
    throw new MoneyError('INVALID_AMOUNT', 'Amount must be a number or a string');
  }

  const match = AMOUNT_PATTERN.exec(text);
  if (!match || (match[2] === '' && match[3] === undefined)) {
    throw new MoneyError('INVALID_AMOUNT', 'Amount must be a number with at most 2 decimal places');
  }

  const [, sign, wholePart, fractionPart = ''] = match;
  if (sign && !allowNegative) {
    throw new MoneyError('INVALID_AMOUNT', 'Amount cannot be negative');
  }

  const whole = wholePart.replace(/^0+(?=\d)/, '');
  // Cheap guard before Number() so huge inputs never lose precision; MAX_PAISE has 12 whole digits.
  if (whole.length > 12) {
    throw new MoneyError('AMOUNT_OUT_OF_RANGE', 'Amount is too large');
  }

  const paise = Number(whole || '0') * 100 + Number(fractionPart.padEnd(2, '0'));
  if (paise > MAX_PAISE) {
    throw new MoneyError('AMOUNT_OUT_OF_RANGE', 'Amount is too large');
  }
  return sign && paise !== 0 ? -paise : paise;
}

/** Exact decimal string for paise, e.g. 123456 -> "1234.56", -5 -> "-0.05". */
export function fromPaise(paise) {
  assertPaise(paise);
  const abs = Math.abs(paise);
  const whole = Math.trunc(abs / 100);
  const fraction = String(abs % 100).padStart(2, '0');
  return `${paise < 0 ? '-' : ''}${whole}.${fraction}`;
}

/** Locale-aware currency display. Intl formats the exact decimal string, not a float. */
export function formatPaise(
  paise,
  { currency = 'INR', locale = 'en-IN', signDisplay = 'auto' } = {},
) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay,
  }).format(fromPaise(paise));
}

export function sumPaise(values) {
  let total = 0;
  for (const value of values) {
    total += assertPaise(value);
    if (!Number.isSafeInteger(total)) {
      throw new MoneyError('AMOUNT_OUT_OF_RANGE', 'Total is too large');
    }
  }
  return total;
}

/**
 * Integer division rounded half away from zero, e.g. for splitting a remaining amount
 * evenly across months.
 */
export function divideRoundHalfUp(paise, divisor) {
  assertPaise(paise);
  if (!Number.isSafeInteger(divisor) || divisor <= 0) {
    throw new MoneyError('INVALID_DIVISOR', 'Divisor must be a positive integer');
  }
  const abs = Math.abs(paise);
  const rounded = Math.floor((2 * abs + divisor) / (2 * divisor));
  return paise < 0 ? -rounded : rounded;
}

/**
 * part / whole * 100, rounded half away from zero to `decimals` places.
 * Returns null when whole is 0 because a percentage of nothing is undefined.
 */
export function percentOf(part, whole, decimals = 2) {
  assertPaise(part);
  assertPaise(whole);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 6) {
    throw new MoneyError('INVALID_PRECISION', 'Decimals must be an integer from 0 to 6');
  }
  if (whole === 0) {
    return null;
  }
  const scale = 10n ** BigInt(decimals);
  const numerator = BigInt(Math.abs(part)) * 100n * scale;
  const denominator = BigInt(Math.abs(whole));
  const rounded = (2n * numerator + denominator) / (2n * denominator);
  const negative = part < 0 !== whole < 0 && part !== 0;
  return Number(negative ? -rounded : rounded) / Number(scale);
}

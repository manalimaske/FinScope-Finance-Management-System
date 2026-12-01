import {
  MAX_PAISE,
  MoneyError,
  divideRoundHalfUp,
  formatPaise,
  fromPaise,
  isPaise,
  percentOf,
  sumPaise,
  toPaise,
} from '../src/money.js';

describe('toPaise', () => {
  it.each([
    ['0', 0],
    ['1', 100],
    ['1.5', 150],
    ['1.05', 105],
    ['0.01', 1],
    ['.5', 50],
    ['007.10', 710],
    ['1,23,456.78', 12345678],
    ['  99.99  ', 9999],
    [12.34, 1234],
    [100, 10000],
    ['100000000000', MAX_PAISE],
  ])('converts %p to %p paise', (input, expected) => {
    expect(toPaise(input)).toBe(expected);
  });

  it('avoids float drift that naive multiplication would cause', () => {
    expect(toPaise('19.99')).toBe(1999);
    expect(toPaise('4.35')).toBe(435);
    expect(19.99 * 100).not.toBe(1999);
  });

  it.each([
    '',
    '.',
    '1.234',
    '1e3',
    'abc',
    '1.2.3',
    '--1',
    '12.',
    NaN,
    Infinity,
    null,
    undefined,
    {},
  ])('rejects %p', (input) => {
    expect(() => toPaise(input)).toThrow(MoneyError);
  });

  it('rejects a float that has accumulated rounding error', () => {
    expect(() => toPaise(0.1 + 0.2)).toThrow(MoneyError);
  });

  it('rejects negatives unless allowed', () => {
    expect(() => toPaise('-5')).toThrow('Amount cannot be negative');
    expect(toPaise('-5.25', { allowNegative: true })).toBe(-525);
    expect(Object.is(toPaise('-0', { allowNegative: true }), 0)).toBe(true);
  });

  it('rejects amounts above the maximum', () => {
    expect(() => toPaise('100000000000.01')).toThrow(
      expect.objectContaining({ code: 'AMOUNT_OUT_OF_RANGE' }),
    );
    expect(() => toPaise('999999999999999999')).toThrow(
      expect.objectContaining({ code: 'AMOUNT_OUT_OF_RANGE' }),
    );
  });
});

describe('fromPaise', () => {
  it.each([
    [0, '0.00'],
    [5, '0.05'],
    [123456, '1234.56'],
    [-5, '-0.05'],
    [-123400, '-1234.00'],
    [MAX_PAISE, '100000000000.00'],
  ])('formats %p as %p', (paise, expected) => {
    expect(fromPaise(paise)).toBe(expected);
  });

  it('rejects non-integers', () => {
    expect(() => fromPaise(1.5)).toThrow(MoneyError);
    expect(() => fromPaise(MAX_PAISE + 1)).toThrow(MoneyError);
  });

  it('round-trips with toPaise', () => {
    for (const paise of [0, 1, 99, 100, 101, 987654321]) {
      expect(toPaise(fromPaise(paise))).toBe(paise);
    }
  });
});

describe('formatPaise', () => {
  it('formats INR with Indian grouping', () => {
    expect(formatPaise(12345678)).toBe('₹1,23,456.78');
  });

  it('formats other currencies and locales', () => {
    expect(formatPaise(123456, { currency: 'USD', locale: 'en-US' })).toBe('$1,234.56');
  });

  it('formats negatives and can force a sign', () => {
    expect(formatPaise(-150)).toBe('-₹1.50');
    expect(formatPaise(150, { signDisplay: 'always' })).toBe('+₹1.50');
  });

  it('keeps precision at the maximum amount', () => {
    expect(formatPaise(MAX_PAISE - 1, { currency: 'USD', locale: 'en-US' })).toBe(
      '$99,999,999,999.99',
    );
  });
});

describe('sumPaise', () => {
  it('sums integers exactly', () => {
    expect(sumPaise([10, 20, 1999, -5])).toBe(2024);
    expect(sumPaise([])).toBe(0);
  });

  it('rejects non-paise values', () => {
    expect(() => sumPaise([1, 0.5])).toThrow(MoneyError);
    expect(() => sumPaise(['10'])).toThrow(MoneyError);
  });

  it('stays exact for many large values', () => {
    const values = Array.from({ length: 800 }, () => MAX_PAISE);
    expect(sumPaise(values)).toBe(MAX_PAISE * 800);
    expect(isPaise(MAX_PAISE)).toBe(true);
  });
});

describe('divideRoundHalfUp', () => {
  it.each([
    [10, 3, 3],
    [11, 2, 6],
    [10, 4, 3],
    [9, 4, 2],
    [-11, 2, -6],
    [0, 7, 0],
    [100000, 12, 8333],
  ])('%p / %p = %p', (paise, divisor, expected) => {
    expect(divideRoundHalfUp(paise, divisor)).toBe(expected);
  });

  it('rejects zero, negative and fractional divisors', () => {
    expect(() => divideRoundHalfUp(10, 0)).toThrow(MoneyError);
    expect(() => divideRoundHalfUp(10, -2)).toThrow(MoneyError);
    expect(() => divideRoundHalfUp(10, 1.5)).toThrow(MoneyError);
  });
});

describe('percentOf', () => {
  it.each([
    [50, 100, 50],
    [1, 3, 33.33],
    [2, 3, 66.67],
    [150, 100, 150],
    [0, 100, 0],
    [-25, 100, -25],
    [1, 8, 12.5],
  ])('%p of %p is %p%%', (part, whole, expected) => {
    expect(percentOf(part, whole)).toBe(expected);
  });

  it('supports custom precision', () => {
    expect(percentOf(1, 3, 0)).toBe(33);
    expect(percentOf(1, 3, 4)).toBe(33.3333);
  });

  it('returns null when the whole is zero', () => {
    expect(percentOf(10, 0)).toBeNull();
  });

  it('is exact for very large values', () => {
    expect(percentOf(MAX_PAISE - 1, MAX_PAISE)).toBe(100);
    expect(percentOf(MAX_PAISE / 2, MAX_PAISE)).toBe(50);
  });

  it('rejects invalid precision', () => {
    expect(() => percentOf(1, 2, 7)).toThrow(MoneyError);
  });
});

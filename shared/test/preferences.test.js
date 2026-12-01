import {
  ACCOUNT_TYPES,
  CURRENCY_CODES,
  REPORTING_PERIODS,
  SUPPORTED_CURRENCIES,
  THEMES,
} from '../src/preferences.js';

describe('preferences shared constants', () => {
  test('supported currencies include INR and USD', () => {
    expect(CURRENCY_CODES).toContain('INR');
    expect(CURRENCY_CODES).toContain('USD');
    expect(SUPPORTED_CURRENCIES.length).toBeGreaterThanOrEqual(5);
  });

  test('valid account types and reporting periods', () => {
    expect(ACCOUNT_TYPES).toContain('Bank');
    expect(ACCOUNT_TYPES).toContain('Cash');
    expect(REPORTING_PERIODS).toContain('calendar_month');
    expect(THEMES).toEqual(['light', 'dark', 'system']);
  });
});

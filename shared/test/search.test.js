import { describe, expect, it } from '@jest/globals';
import { escapeRegex } from '../src/search.js';

describe('search helpers', () => {
  describe('escapeRegex', () => {
    it('returns empty string for non-string or empty inputs', () => {
      expect(escapeRegex('')).toBe('');
      expect(escapeRegex(null)).toBe('');
      expect(escapeRegex(undefined)).toBe('');
      expect(escapeRegex(123)).toBe('');
      expect(escapeRegex({})).toBe('');
    });

    it('leaves plain alphanumeric characters unchanged', () => {
      expect(escapeRegex('coffee and tea')).toBe('coffee and tea');
      expect(escapeRegex('Salary123')).toBe('Salary123');
    });

    it('escapes all regex special characters', () => {
      const special = '.*+?^${}()|[]\\';
      const escaped = escapeRegex(special);
      expect(escaped).toBe('\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\');

      // Verifying that creating a RegExp with the escaped string works without throwing
      const regex = new RegExp(escaped);
      expect(regex.test(special)).toBe(true);
      expect(regex.test('regular string')).toBe(false);
    });

    it('safely matches string containing brackets or wildcards', () => {
      const pattern = escapeRegex('[Discount 50%]');
      const regex = new RegExp(pattern, 'i');
      expect(regex.test('Got a [Discount 50%] coupon')).toBe(true);
      expect(regex.test('Discount 50%')).toBe(false); // missing brackets
    });
  });
});

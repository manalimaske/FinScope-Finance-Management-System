import { passwordByteLength, passwordIssues } from '../src/password.js';

describe('passwordIssues', () => {
  it.each(['abcdefg1', 'Password123', 'pässwörd9', '12345678a', 'a'.repeat(71) + '1'])(
    'accepts %p',
    (password) => {
      expect(passwordIssues(password)).toEqual([]);
    },
  );

  it('requires 8 characters', () => {
    expect(passwordIssues('abc123')).toEqual(['Use at least 8 characters']);
  });

  it('requires a letter and a number', () => {
    expect(passwordIssues('12345678')).toEqual(['Include at least one letter']);
    expect(passwordIssues('abcdefgh')).toEqual(['Include at least one number']);
  });

  it('reports every broken rule at once', () => {
    expect(passwordIssues('')).toEqual([
      'Use at least 8 characters',
      'Include at least one letter',
      'Include at least one number',
    ]);
  });

  it('limits passwords to 72 bytes, counting multi-byte characters correctly', () => {
    expect(passwordIssues('a'.repeat(72) + '1')).toContain(
      'Use at most 72 bytes (about 72 letters or digits)',
    );
    // 'é' is 2 bytes in UTF-8: 35 of them plus a digit is 71 bytes, 36 plus a digit is 73.
    const twoByte = 'é'.repeat(35) + '1';
    expect(passwordByteLength(twoByte)).toBe(71);
    expect(passwordIssues(twoByte)).toEqual([]);
    expect(passwordIssues('é'.repeat(36) + '1')).toContain(
      'Use at most 72 bytes (about 72 letters or digits)',
    );
  });

  it('rejects non-strings', () => {
    expect(passwordIssues(undefined)).toEqual(['Password is required']);
    expect(passwordIssues(12345678)).toEqual(['Password is required']);
  });
});

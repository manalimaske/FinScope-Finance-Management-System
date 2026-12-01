import jwt from 'jsonwebtoken';
import {
  OPAQUE_TOKEN_PATTERN,
  generateOpaqueToken,
  hashToken,
  signAccessToken,
  verifyAccessToken,
} from '../../src/services/token.service.js';
import { createPasswordService } from '../../src/services/password.service.js';

const SECRET = 's'.repeat(40);

describe('opaque tokens', () => {
  it('are 256-bit, URL-safe and unique', () => {
    const tokens = new Set(Array.from({ length: 100 }, generateOpaqueToken));
    expect(tokens.size).toBe(100);
    for (const token of tokens) expect(token).toMatch(OPAQUE_TOKEN_PATTERN);
  });

  it('hash deterministically to SHA-256 hex', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('access tokens', () => {
  const claims = { userId: 'u1', role: 'user', sessionId: 's1' };

  it('round-trip and expire after 15 minutes', () => {
    const token = signAccessToken(claims, SECRET);
    expect(verifyAccessToken(token, SECRET)).toEqual(claims);
    const { exp, iat } = jwt.decode(token);
    expect(exp - iat).toBe(15 * 60);
  });

  it('reject missing, foreign, unsigned and malformed tokens', () => {
    expect(verifyAccessToken(undefined, SECRET)).toBeNull();
    expect(verifyAccessToken('not.a.jwt', SECRET)).toBeNull();
    expect(verifyAccessToken(signAccessToken(claims, 'x'.repeat(40)), SECRET)).toBeNull();
    const unsigned = jwt.sign({ sid: 's1', role: 'user' }, '', {
      algorithm: 'none',
      subject: 'u1',
      issuer: 'finscope',
      audience: 'finscope-api',
    });
    expect(verifyAccessToken(unsigned, SECRET)).toBeNull();
    const noSession = jwt.sign({ role: 'user' }, SECRET, {
      subject: 'u1',
      issuer: 'finscope',
      audience: 'finscope-api',
    });
    expect(verifyAccessToken(noSession, SECRET)).toBeNull();
  });
});

describe('password service', () => {
  const passwords = createPasswordService({ cost: 4 });

  it('hashes with bcrypt at the configured cost and verifies', async () => {
    const hash = await passwords.hash('secret-pass-1');
    expect(hash).toMatch(/^\$2b\$04\$/);
    expect(await passwords.verify('secret-pass-1', hash)).toBe(true);
    expect(await passwords.verify('secret-pass-2', hash)).toBe(false);
  });

  it('verifyAgainstNothing always fails but still does the bcrypt work', async () => {
    expect(await passwords.verifyAgainstNothing('anything-1')).toBe(false);
  });
});

import { loadConfig } from '../../src/config/env.js';

const base = {
  MONGODB_URI: 'mongodb://localhost:27017/finscope',
  CORS_ORIGINS: 'http://localhost:5173',
  APP_URL: 'http://localhost:5173',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  MAIL_FROM: 'FinScope <no-reply@finscope.test>',
  SMTP_HOST: 'smtp.finscope.test',
};

describe('loadConfig', () => {
  it('applies safe defaults', () => {
    const config = loadConfig(base);
    expect(config).toMatchObject({
      env: 'development',
      isProduction: false,
      port: 5000,
      trustProxy: 0,
      logLevel: 'info',
      db: { maxRetries: 5, retryBaseMs: 1000 },
      rateLimit: { windowMs: 900000, max: 300 },
      cookies: { secure: true, sameSite: 'lax' },
      appUrl: 'http://localhost:5173',
      auth: { bcryptCost: 12 },
      mail: { transport: 'smtp', smtp: { host: 'smtp.finscope.test', port: 587, secure: false } },
    });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it.each([
    [{ JWT_ACCESS_SECRET: 'short' }, 'JWT_ACCESS_SECRET must be at least 32 characters'],
    [{ APP_URL: 'http://localhost:5173/app' }, 'APP_URL must be an origin'],
    [{ BCRYPT_COST: '10' }, 'BCRYPT_COST must be at least 12 outside tests'],
    [{ SMTP_HOST: undefined }, 'SMTP_HOST is required when MAIL_TRANSPORT=smtp'],
    [
      { NODE_ENV: 'production', MAIL_TRANSPORT: 'console' },
      'MAIL_TRANSPORT=console is not allowed in production',
    ],
  ])('enforces auth and mail rules (%o)', (overrides, message) => {
    expect(() => loadConfig({ ...base, ...overrides })).toThrow(message);
  });

  it('allows a low bcrypt cost only in tests, and console mail outside production', () => {
    expect(loadConfig({ ...base, NODE_ENV: 'test', BCRYPT_COST: '4' }).auth.bcryptCost).toBe(4);
    expect(
      loadConfig({ ...base, SMTP_HOST: undefined, MAIL_TRANSPORT: 'console' }).mail.transport,
    ).toBe('console');
  });

  it('parses a comma-separated origin allowlist', () => {
    const config = loadConfig({
      ...base,
      CORS_ORIGINS: 'https://finscope.example, https://www.finscope.example',
    });
    expect(config.corsOrigins).toEqual([
      'https://finscope.example',
      'https://www.finscope.example',
    ]);
  });

  it('coerces numbers and booleans', () => {
    const config = loadConfig({ ...base, PORT: '8080', TRUST_PROXY: '1', COOKIE_SECURE: 'false' });
    expect(config.port).toBe(8080);
    expect(config.trustProxy).toBe(1);
    expect(config.cookies.secure).toBe(false);
  });

  it.each([
    [{ MONGODB_URI: undefined }, 'MONGODB_URI'],
    [{ MONGODB_URI: 'postgres://db' }, 'MONGODB_URI'],
    [{ CORS_ORIGINS: '' }, 'CORS_ORIGINS'],
    [{ CORS_ORIGINS: 'not-a-url' }, 'CORS_ORIGINS'],
    [{ CORS_ORIGINS: 'https://app.example/' }, 'CORS_ORIGINS'],
    [{ PORT: '70000' }, 'PORT'],
    [{ NODE_ENV: 'staging' }, 'NODE_ENV'],
    [{ COOKIE_SECURE: 'yes' }, 'COOKIE_SECURE'],
  ])('rejects invalid settings (%o)', (overrides, field) => {
    expect(() => loadConfig({ ...base, ...overrides })).toThrow(field);
  });

  it('requires secure cookies in production and with SameSite=None', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' })).toThrow(
      'COOKIE_SECURE must be true in production',
    );
    expect(() => loadConfig({ ...base, COOKIE_SAMESITE: 'none', COOKIE_SECURE: 'false' })).toThrow(
      'SameSite=None cookies require COOKIE_SECURE=true',
    );
  });
});

import request from 'supertest';
import { loadConfig } from '../../src/config/env.js';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/utils/logger.js';
import { connectTestDb, createMemoryMailer, disconnectTestDb, TEST_ENV } from '../helpers/app.js';
import { createUser, PASSWORD } from '../helpers/auth.js';
import { seedAdmin } from '../../src/seeds/admin.seed.js';

describe('Module 16: Production Deployment, Cross-Site Cookies & CORS Verification', () => {
  const PROD_ORIGINS = 'https://finscope-web.vercel.app';

  const buildProdOverrides = (extra = {}) => ({
    NODE_ENV: 'production',
    CORS_ORIGINS: PROD_ORIGINS,
    APP_URL: PROD_ORIGINS,
    TRUST_PROXY: '1',
    COOKIE_SECURE: 'true',
    COOKIE_SAMESITE: 'none',
    BCRYPT_COST: '12',
    MAIL_TRANSPORT: 'smtp',
    MAIL_FROM: 'FinScope <no-reply@finscope.example.com>',
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    JWT_ACCESS_SECRET: TEST_ENV.JWT_ACCESS_SECRET,
    MONGODB_URI: process.env.TEST_MONGODB_URI,
    LOG_LEVEL: 'silent',
    ...extra,
  });

  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);

  test('1. Production environment validation enforces HTTPS cookies, bcrypt>=12, and SMTP mail', () => {
    expect(() => loadConfig(buildProdOverrides({ COOKIE_SECURE: 'false' }))).toThrow(
      /COOKIE_SECURE must be true in production/,
    );
    expect(() => loadConfig(buildProdOverrides({ MAIL_TRANSPORT: 'console' }))).toThrow(
      /MAIL_TRANSPORT=console is not allowed in production/,
    );
    expect(() => loadConfig(buildProdOverrides({ BCRYPT_COST: '10' }))).toThrow(
      /BCRYPT_COST must be at least 12/,
    );
    expect(() =>
      loadConfig(buildProdOverrides({ NODE_ENV: 'development', COOKIE_SECURE: 'false' })),
    ).toThrow(/SameSite=None cookies require COOKIE_SECURE=true/);
  });

  test('2. Cross-site production mode sets Secure; HttpOnly; SameSite=None cookies behind proxy', async () => {
    const config = loadConfig(buildProdOverrides({ BCRYPT_COST: '12' }));
    const app = createApp(config, {
      logger: createLogger({ level: 'silent' }),
      mailer: createMemoryMailer(),
    });

    const user = await createUser({
      email: 'prod.cookie.test@finscope.test',
      password: PASSWORD,
    });

    // Simulate HTTPS behind Render reverse proxy (`X-Forwarded-Proto: https`)
    const csrfRes = await request(app)
      .get('/api/csrf-token')
      .set('Origin', PROD_ORIGINS)
      .set('X-Forwarded-Proto', 'https');

    expect(csrfRes.status).toBe(200);
    expect(csrfRes.headers['access-control-allow-origin']).toBe(PROD_ORIGINS);
    expect(csrfRes.headers['access-control-allow-credentials']).toBe('true');

    const csrfSetCookie = csrfRes.headers['set-cookie'].find((c) => c.startsWith('fs_csrf='));
    expect(csrfSetCookie).toContain('HttpOnly');
    expect(csrfSetCookie).toContain('Secure');
    expect(csrfSetCookie).toContain('SameSite=None');

    const csrfToken = csrfRes.body.data.csrfToken;
    const csrfCookiePair = csrfSetCookie.split(';')[0];

    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('Origin', PROD_ORIGINS)
      .set('X-Forwarded-Proto', 'https')
      .set('Cookie', csrfCookiePair)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: user.email, password: PASSWORD });

    expect(loginRes.status).toBe(200);
    const setCookies = loginRes.headers['set-cookie'];
    const atCookie = setCookies.find((c) => c.startsWith('fs_at='));
    const rtCookie = setCookies.find((c) => c.startsWith('fs_rt='));

    for (const cookie of [atCookie, rtCookie]) {
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=None');
    }
  });

  test('3. Production CORS policy permits configured Vercel origin and rejects unknown origins', async () => {
    const config = loadConfig(buildProdOverrides());
    const app = createApp(config, {
      logger: createLogger({ level: 'silent' }),
      mailer: createMemoryMailer(),
    });

    const allowedPreflight = await request(app)
      .options('/api/transactions')
      .set('Origin', PROD_ORIGINS)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, X-CSRF-Token, Idempotency-Key');

    expect(allowedPreflight.status).toBe(204);
    expect(allowedPreflight.headers['access-control-allow-origin']).toBe(PROD_ORIGINS);
    expect(allowedPreflight.headers['access-control-allow-credentials']).toBe('true');
    expect(allowedPreflight.headers['access-control-allow-headers']).toContain('Idempotency-Key');

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted-site.example.com');

    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CORS_FORBIDDEN');
  });

  test('4. Admin seed refuses missing credentials in production', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevEmail = process.env.ADMIN_EMAIL;
    const prevPass = process.env.ADMIN_PASSWORD;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_PASSWORD;

      await expect(seedAdmin()).rejects.toThrow(/ADMIN_EMAIL and ADMIN_PASSWORD must be provided/);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevEmail !== undefined) process.env.ADMIN_EMAIL = prevEmail;
      if (prevPass !== undefined) process.env.ADMIN_PASSWORD = prevPass;
    }
  });
});

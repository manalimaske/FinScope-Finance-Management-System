import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import { createLogger } from '../../src/utils/logger.js';

export const ALLOWED_ORIGIN = 'http://localhost:5173';

export const TEST_ENV = Object.freeze({
  NODE_ENV: 'test',
  CORS_ORIGINS: ALLOWED_ORIGIN,
  LOG_LEVEL: 'silent',
  COOKIE_SECURE: 'false',
  APP_URL: ALLOWED_ORIGIN,
  JWT_ACCESS_SECRET: 'test-secret-that-is-at-least-32-characters-long',
  BCRYPT_COST: '4',
  MAIL_TRANSPORT: 'console',
  MAIL_FROM: 'FinScope <no-reply@finscope.test>',
});

export function buildTestConfig(overrides = {}) {
  return loadConfig({ MONGODB_URI: process.env.TEST_MONGODB_URI, ...TEST_ENV, ...overrides });
}

/** Captures outgoing email instead of sending it. */
export function createMemoryMailer() {
  const sent = [];
  return {
    sent,
    async send(message) {
      sent.push(message);
    },
    clear() {
      sent.length = 0;
    },
    lastTo(address) {
      return [...sent].reverse().find((message) => message.to === address);
    },
  };
}

export function buildTestApp(overrides = {}, { mailer = createMemoryMailer() } = {}) {
  const config = buildTestConfig(overrides);
  return createApp(config, { logger: createLogger({ level: 'silent' }), mailer });
}

/** URI of a database unique to this test file, so parallel test files never share data. */
export function uniqueTestDbUri() {
  const url = new URL(process.env.TEST_MONGODB_URI);
  url.pathname = `/test_${process.pid}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  return url.toString();
}

export async function connectTestDb() {
  await mongoose.connect(uniqueTestDbUri());
  // Build indexes (unique email etc.) before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes()));
}

export async function disconnectTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

/** Fetches a CSRF token and returns the header + cookie needed for a state-changing request. */
export async function getCsrf(agent) {
  const res = await agent.get('/api/csrf-token');
  const cookie = res.headers['set-cookie'].find((value) => value.startsWith('fs_csrf='));
  return { token: res.body.data.csrfToken, cookie: cookie.split(';')[0] };
}

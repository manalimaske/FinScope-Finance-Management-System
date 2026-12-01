import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { createRequireAuth, requireRole } from '../../src/middleware/auth.js';
import { createErrorHandler } from '../../src/middleware/errorHandler.js';
import '../../src/models/index.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { EmailToken } from '../../src/models/EmailToken.js';
import { RefreshToken } from '../../src/models/RefreshToken.js';
import { Session } from '../../src/models/Session.js';
import { User } from '../../src/models/User.js';
import { USER_OWNED_MODELS } from '../../src/models/userDataRegistry.js';
import { createSessionService } from '../../src/services/session.service.js';
import { createLogger } from '../../src/utils/logger.js';
import { sendSuccess } from '../../src/utils/response.js';
import { TEST_ENV, buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { PASSWORD, TestClient, createUser } from '../helpers/auth.js';

let app;

beforeAll(async () => {
  await connectTestDb();
  app = buildTestApp();
});

afterAll(disconnectTestDb);

async function signedIn(user) {
  const client = new TestClient(app);
  expect((await client.login(user.email)).status).toBe(200);
  return client;
}

async function countUserData(userId) {
  const counts = {};
  for (const Model of USER_OWNED_MODELS) {
    counts[Model.modelName] = await Model.countDocuments({ userId });
  }
  counts.User = await User.countDocuments({ _id: userId });
  return counts;
}

describe('requireRole', () => {
  // A small app reusing the real auth middleware with a role-protected route.
  const roleApp = express();
  roleApp.use((req, _res, next) => {
    req.cookies = Object.fromEntries(
      (req.headers.cookie ?? '')
        .split(';')
        .filter(Boolean)
        .map((c) => c.trim().split('=')),
    );
    next();
  });
  roleApp.get(
    '/admin-only',
    createRequireAuth({
      jwtSecret: TEST_ENV.JWT_ACCESS_SECRET,
      sessions: createSessionService({ jwtSecret: TEST_ENV.JWT_ACCESS_SECRET }),
    }),
    requireRole('admin'),
    (_req, res) => sendSuccess(res, { ok: true }),
  );
  roleApp.use(createErrorHandler({ logger: createLogger({ level: 'silent' }) }));

  const accessCookie = async (user) => {
    const client = await signedIn(user);
    const cookie = client.agent.jar.getCookie('fs_at', {
      domain: '127.0.0.1',
      path: '/api',
      secure: false,
      script: false,
    });
    return `fs_at=${cookie.value}`;
  };

  it('returns 401 without a session, 403 for users and 200 for admins', async () => {
    expect((await request(roleApp).get('/admin-only')).status).toBe(401);

    const user = await createUser();
    const forbidden = await request(roleApp)
      .get('/admin-only')
      .set('Cookie', await accessCookie(user));
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    const admin = await createUser({ role: 'admin' });
    const allowed = await request(roleApp)
      .get('/admin-only')
      .set('Cookie', await accessCookie(admin));
    expect(allowed.status).toBe(200);
  });
});

describe('POST /api/auth/deactivate', () => {
  it('requires a session', async () => {
    const res = await new TestClient(app).post('/api/auth/deactivate', { password: PASSWORD });
    expect(res.status).toBe(401);
  });

  it('requires the correct password', async () => {
    const user = await createUser();
    const client = await signedIn(user);
    const res = await client.post('/api/auth/deactivate', { password: 'wrong-pass-1' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PASSWORD');
    expect((await User.findById(user._id)).status).toBe('active');
  });

  it('rejects invalid input', async () => {
    const client = await signedIn(await createUser());
    for (const body of [{}, { password: PASSWORD, reason: 'x' }]) {
      expect((await client.post('/api/auth/deactivate', body)).status).toBe(400);
    }
  });

  it('deactivates, signs out everywhere, and can be reversed by signing in again', async () => {
    const user = await createUser();
    const laptop = await signedIn(user);
    const phone = await signedIn(user);

    const res = await laptop.post('/api/auth/deactivate', { password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.deactivated).toBe(true);
    expect(await User.findById(user._id)).toMatchObject({
      status: 'deactivated',
      deactivatedBy: 'self',
    });
    expect((await laptop.get('/api/auth/me')).status).toBe(401);
    expect((await phone.get('/api/auth/me')).status).toBe(401);

    const ask = await new TestClient(app).login(user.email);
    expect(ask.body.error.code).toBe('REACTIVATION_REQUIRED');
    const back = await new TestClient(app).login(user.email, PASSWORD, { reactivate: true });
    expect(back.status).toBe(200);
  });
});

describe('DELETE /api/auth/account', () => {
  it('requires a session', async () => {
    const res = await new TestClient(app).delete('/api/auth/account', {
      password: PASSWORD,
      confirmation: 'DELETE',
    });
    expect(res.status).toBe(401);
  });

  it.each([
    [{ password: PASSWORD }],
    [{ password: PASSWORD, confirmation: 'delete' }],
    [{ confirmation: 'DELETE' }],
    [{ password: PASSWORD, confirmation: 'DELETE', userId: 'someone-else' }],
  ])('rejects invalid input %#', async (body) => {
    const user = await createUser();
    const client = await signedIn(user);
    const res = await client.delete('/api/auth/account', body);
    expect(res.status).toBe(400);
    expect(await User.countDocuments({ _id: user._id })).toBe(1);
  });

  it('requires the correct password', async () => {
    const user = await createUser();
    const client = await signedIn(user);
    const res = await client.delete('/api/auth/account', {
      password: 'wrong-pass-1',
      confirmation: 'DELETE',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PASSWORD');
  });

  it("removes all of the user's data and nobody else's", async () => {
    const user = await createUser();
    const other = await createUser();
    const client = await signedIn(user);
    await signedIn(user);
    await signedIn(other);
    await new TestClient(app).post('/api/auth/forgot-password', { email: user.email });
    await new TestClient(app).post('/api/auth/forgot-password', { email: other.email });

    const before = await countUserData(user._id);
    expect(before.Session).toBe(2);
    expect(before.RefreshToken).toBe(2);
    expect(before.EmailToken).toBe(1);
    expect(before.ActivityLog).toBeGreaterThan(0);
    const otherBefore = await countUserData(other._id);

    const res = await client.delete('/api/auth/account', {
      password: PASSWORD,
      confirmation: 'DELETE',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);

    const after = await countUserData(user._id);
    expect(Object.values(after).every((count) => count === 0)).toBe(true);
    expect(await countUserData(other._id)).toEqual(otherBefore);

    const deletionLog = await ActivityLog.findOne({ event: 'account_deleted' })
      .sort({ createdAt: -1 })
      .lean();
    expect(deletionLog.userId).toBeNull();
    expect(JSON.stringify(deletionLog)).not.toContain(user.email);

    expect((await client.get('/api/auth/me')).status).toBe(401);
    expect((await new TestClient(app).login(user.email)).status).toBe(401);
  });

  it('rolls back completely if a step fails', async () => {
    const user = await createUser();
    const client = await signedIn(user);
    const before = await countUserData(user._id);
    const original = EmailToken.deleteMany;
    EmailToken.deleteMany = function failingDeleteMany() {
      throw new Error('simulated database failure');
    };
    try {
      const res = await client.delete('/api/auth/account', {
        password: PASSWORD,
        confirmation: 'DELETE',
      });
      expect(res.status).toBe(500);
    } finally {
      EmailToken.deleteMany = original;
    }
    expect(await countUserData(user._id)).toEqual(before);
    expect((await client.get('/api/auth/me')).status).toBe(200);
  });
});

describe('user data registry', () => {
  it('lists every model that stores a userId, so account deletion cannot miss data', () => {
    const registered = new Set(USER_OWNED_MODELS.map((Model) => Model.modelName));
    const withUserId = mongoose
      .modelNames()
      .filter((name) => mongoose.model(name).schema.path('userId'));
    expect(withUserId.length).toBeGreaterThanOrEqual(4);
    for (const name of withUserId) {
      expect(registered.has(name)).toBe(true);
    }
  });

  it('includes the auth collections', () => {
    expect(USER_OWNED_MODELS).toEqual(
      expect.arrayContaining([Session, RefreshToken, EmailToken, ActivityLog]),
    );
  });
});

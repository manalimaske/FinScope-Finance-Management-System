import jwt from 'jsonwebtoken';
import request from 'supertest';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { RefreshToken } from '../../src/models/RefreshToken.js';
import { Session } from '../../src/models/Session.js';
import { User } from '../../src/models/User.js';
import { hashToken } from '../../src/services/token.service.js';
import {
  TEST_ENV,
  buildTestApp,
  connectTestDb,
  disconnectTestDb,
  getCsrf,
} from '../helpers/app.js';
import { PASSWORD, TestClient, createUser, getSetCookie, uniqueEmail } from '../helpers/auth.js';

let app;

beforeAll(async () => {
  await connectTestDb();
  app = buildTestApp();
});

afterAll(disconnectTestDb);

/** POST /refresh with an explicit refresh token (no cookie jar), like a second tab or an attacker. */
async function refreshWith(refreshToken) {
  const csrf = await getCsrf(request(app));
  return request(app)
    .post('/api/auth/refresh')
    .set('Cookie', `fs_rt=${refreshToken}; ${csrf.cookie}`)
    .set('X-CSRF-Token', csrf.token);
}

async function signedIn(user) {
  const client = new TestClient(app);
  const res = await client.login(user.email);
  expect(res.status).toBe(200);
  return { client, res };
}

describe('POST /api/auth/login', () => {
  it('signs in, sets httpOnly cookies scoped to the API, and returns the public user', async () => {
    const user = await createUser({ name: 'Meera' });
    const { client, res } = await signedIn(user);

    expect(res.body.data.user).toMatchObject({
      id: String(user._id),
      name: 'Meera',
      email: user.email,
      role: 'user',
      emailVerified: true,
      createdAt: expect.any(String),
      lastLoginAt: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2b\$/);

    const access = getSetCookie(res, 'fs_at');
    const refresh = getSetCookie(res, 'fs_rt');
    expect(access.attributes).toEqual(
      expect.arrayContaining(['httponly', 'path=/api', 'samesite=lax']),
    );
    expect(refresh.attributes).toEqual(
      expect.arrayContaining(['httponly', 'path=/api/auth', 'samesite=lax']),
    );
    expect(await RefreshToken.findOne({ tokenHash: refresh.value })).toBeNull();
    expect(await RefreshToken.findOne({ tokenHash: hashToken(refresh.value) })).not.toBeNull();

    const csrf = getSetCookie(res, 'fs_csrf');
    expect(res.body.data.csrfToken).toBe(csrf.value);

    const me = await client.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(user.email);

    const session = await Session.findOne({ userId: user._id });
    expect(session.userAgent).toBe('jest-client');
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'login' })).toBe(1);
  });

  it('accepts the email in any case', async () => {
    const user = await createUser();
    const res = await new TestClient(app).login(`  ${user.email.toUpperCase()} `);
    expect(res.status).toBe(200);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    const user = await createUser();
    const wrongPassword = await new TestClient(app).login(user.email, 'wrong-pass-1');
    const unknown = await new TestClient(app).login(uniqueEmail('nobody'), PASSWORD);
    for (const res of [wrongPassword, unknown]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
      expect(getSetCookie(res, 'fs_at')).toBeNull();
    }
    const logs = await ActivityLog.find({ event: 'failed_login' }).lean();
    expect(logs.some((log) => String(log.userId) === String(user._id))).toBe(true);
    expect(logs.some((log) => log.userId === null)).toBe(true);
    expect(JSON.stringify(logs)).not.toMatch(/wrong-pass-1|@finscope\.test/);
  });

  it('blocks unverified users, but only after a correct password', async () => {
    const user = await createUser({ emailVerifiedAt: null });
    const wrong = await new TestClient(app).login(user.email, 'wrong-pass-1');
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    const right = await new TestClient(app).login(user.email);
    expect(right.status).toBe(403);
    expect(right.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(await Session.countDocuments({ userId: user._id })).toBe(0);
  });

  it('blocks accounts deactivated by an admin, even with reactivate: true', async () => {
    const user = await createUser({
      status: 'deactivated',
      deactivatedBy: 'admin',
      deactivatedAt: new Date(),
    });
    for (const extra of [{}, { reactivate: true }]) {
      const res = await new TestClient(app).login(user.email, PASSWORD, extra);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DEACTIVATED');
    }
    expect(await Session.countDocuments({ userId: user._id })).toBe(0);
  });

  it('asks self-deactivated users to confirm, then reactivates them', async () => {
    const user = await createUser({
      status: 'deactivated',
      deactivatedBy: 'self',
      deactivatedAt: new Date(),
    });
    const ask = await new TestClient(app).login(user.email);
    expect(ask.status).toBe(409);
    expect(ask.body.error.code).toBe('REACTIVATION_REQUIRED');

    const confirm = await new TestClient(app).login(user.email, PASSWORD, { reactivate: true });
    expect(confirm.status).toBe(200);
    const fresh = await User.findById(user._id);
    expect(fresh).toMatchObject({ status: 'active', deactivatedBy: null, deactivatedAt: null });
    expect(
      await ActivityLog.countDocuments({ userId: user._id, event: 'account_reactivated' }),
    ).toBe(1);
  });

  it.each([
    [{ email: 'x@y.co' }, 'body.password'],
    [{ password: PASSWORD }, 'body.email'],
    [{ email: 'x@y.co', password: PASSWORD, reactivate: 'yes' }, 'body.reactivate'],
    [{ email: 'x@y.co', password: PASSWORD, userId: '1' }, 'userId'],
    [{ email: { $ne: null }, password: PASSWORD }, 'body.email'],
  ])('rejects invalid input %#', async (body, field) => {
    const res = await new TestClient(app).post('/api/auth/login', body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain(field);
  });

  it('locks out after 5 failed attempts per IP and email, without counting successes', async () => {
    const limitedApp = buildTestApp();
    const user = await createUser();
    const client = new TestClient(limitedApp);

    for (let i = 0; i < 3; i += 1) {
      expect((await client.login(user.email)).status).toBe(200);
    }
    for (let i = 0; i < 5; i += 1) {
      expect((await client.login(user.email, 'wrong-pass-1')).status).toBe(401);
    }
    const blocked = await client.login(user.email);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    const otherUser = await createUser();
    expect((await client.login(otherUser.email)).status).toBe(200);
  });
});

describe('GET /api/auth/me and requireAuth', () => {
  it('returns 401 without a session', async () => {
    const res = await new TestClient(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects tampered, forged and expired access tokens', async () => {
    const user = await createUser();
    const { res } = await signedIn(user);
    const valid = getSetCookie(res, 'fs_at').value;
    const session = await Session.findOne({ userId: user._id });
    const claims = { role: 'admin', sid: String(session._id) };
    const options = { subject: String(user._id), issuer: 'finscope', audience: 'finscope-api' };

    const forged = [
      `${valid.slice(0, -2)}xx`,
      jwt.sign(claims, 'some-other-secret-that-is-long-enough!!', options),
      jwt.sign(
        { ...claims, exp: Math.floor(Date.now() / 1000) - 10 },
        TEST_ENV.JWT_ACCESS_SECRET,
        options,
      ),
      jwt.sign(claims, TEST_ENV.JWT_ACCESS_SECRET, { ...options, audience: 'other' }),
      jwt.sign(claims, '', { ...options, algorithm: 'none' }),
    ];
    for (const token of forged) {
      const me = await request(app).get('/api/auth/me').set('Cookie', `fs_at=${token}`);
      expect(me.status).toBe(401);
    }
  });

  it('takes the role from the database, not from the token', async () => {
    const user = await createUser();
    const session = await (async () => {
      await signedIn(user);
      return Session.findOne({ userId: user._id });
    })();
    const token = jwt.sign(
      { role: 'admin', sid: String(session._id) },
      TEST_ENV.JWT_ACCESS_SECRET,
      {
        subject: String(user._id),
        issuer: 'finscope',
        audience: 'finscope-api',
        expiresIn: 60,
      },
    );
    const me = await request(app).get('/api/auth/me').set('Cookie', `fs_at=${token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.role).toBe('user');
  });

  it('rejects a valid token whose session belongs to another user', async () => {
    const alice = await createUser();
    const bob = await createUser();
    await signedIn(bob);
    const bobSession = await Session.findOne({ userId: bob._id });
    const token = jwt.sign(
      { role: 'user', sid: String(bobSession._id) },
      TEST_ENV.JWT_ACCESS_SECRET,
      {
        subject: String(alice._id),
        issuer: 'finscope',
        audience: 'finscope-api',
        expiresIn: 60,
      },
    );
    const me = await request(app).get('/api/auth/me').set('Cookie', `fs_at=${token}`);
    expect(me.status).toBe(401);
  });

  it('stops working as soon as the session is revoked or the user deactivated', async () => {
    const user = await createUser();
    const { client } = await signedIn(user);
    await User.updateOne({ _id: user._id }, { status: 'deactivated', deactivatedBy: 'admin' });
    expect((await client.get('/api/auth/me')).status).toBe(401);
  });
});

describe('POST /api/auth/refresh', () => {
  it('rotates the refresh token and issues new cookies', async () => {
    const user = await createUser();
    const { client, res } = await signedIn(user);
    const firstRefresh = getSetCookie(res, 'fs_rt').value;

    const refreshed = await client.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    const secondRefresh = getSetCookie(refreshed, 'fs_rt').value;
    expect(secondRefresh).not.toBe(firstRefresh);
    expect(getSetCookie(refreshed, 'fs_at')).not.toBeNull();

    const old = await RefreshToken.findOne({ tokenHash: hashToken(firstRefresh) });
    expect(old.rotatedAt).toBeInstanceOf(Date);
    expect((await client.get('/api/auth/me')).status).toBe(200);
  });

  it('treats reuse within 10 seconds as a second tab: access token only, nothing revoked', async () => {
    const user = await createUser();
    const { client, res } = await signedIn(user);
    const oldRefresh = getSetCookie(res, 'fs_rt').value;
    await client.post('/api/auth/refresh');

    const grace = await refreshWith(oldRefresh);
    expect(grace.status).toBe(200);
    expect(getSetCookie(grace, 'fs_at')).not.toBeNull();
    expect(getSetCookie(grace, 'fs_rt')).toBeNull();
    expect(await Session.countDocuments({ userId: user._id, revokedAt: null })).toBe(1);
  });

  it('revokes every session of the user when an old token is reused later', async () => {
    const user = await createUser();
    const laptop = await signedIn(user);
    const phone = await signedIn(user);
    const stolen = getSetCookie(laptop.res, 'fs_rt').value;
    await laptop.client.post('/api/auth/refresh');
    await RefreshToken.updateOne(
      { tokenHash: hashToken(stolen) },
      { rotatedAt: new Date(Date.now() - 60_000) },
    );

    const res = await refreshWith(stolen);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
    expect(await Session.countDocuments({ userId: user._id, revokedAt: null })).toBe(0);
    expect((await laptop.client.get('/api/auth/me')).status).toBe(401);
    expect((await phone.client.get('/api/auth/me')).status).toBe(401);
    expect(
      await ActivityLog.countDocuments({ userId: user._id, event: 'refresh_reuse_detected' }),
    ).toBe(1);
  });

  it('issues exactly one new token when the same token is refreshed concurrently', async () => {
    const user = await createUser();
    const { res } = await signedIn(user);
    const token = getSetCookie(res, 'fs_rt').value;

    const results = await Promise.all([refreshWith(token), refreshWith(token), refreshWith(token)]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    const session = await Session.findOne({ userId: user._id });
    expect(await RefreshToken.countDocuments({ sessionId: session._id, rotatedAt: null })).toBe(1);
    expect(await Session.countDocuments({ userId: user._id, revokedAt: null })).toBe(1);
  });

  it('extends the session by 7 days but never past the 30-day cap', async () => {
    const user = await createUser();
    const { client } = await signedIn(user);
    const absolute = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await Session.updateOne({ userId: user._id }, { absoluteExpiresAt: absolute });
    await client.post('/api/auth/refresh');
    const session = await Session.findOne({ userId: user._id });
    expect(session.expiresAt.getTime()).toBe(absolute.getTime());
  });

  it.each([
    ['idle expiry passed', { expiresAt: new Date(Date.now() - 1000) }],
    ['30-day cap passed', { absoluteExpiresAt: new Date(Date.now() - 1000) }],
    ['session revoked', { revokedAt: new Date() }],
  ])('rejects refresh when the %s', async (_label, update) => {
    const user = await createUser();
    const { client } = await signedIn(user);
    await Session.updateOne({ userId: user._id }, update);
    const res = await client.post('/api/auth/refresh');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(getSetCookie(res, 'fs_rt').attributes).toContain(
      'expires=thu, 01 jan 1970 00:00:00 gmt',
    );
  });

  it('rejects refresh for a deactivated user and without a cookie', async () => {
    const user = await createUser();
    const { client } = await signedIn(user);
    await User.updateOne({ _id: user._id }, { status: 'deactivated', deactivatedBy: 'admin' });
    expect((await client.post('/api/auth/refresh')).status).toBe(401);
    expect((await new TestClient(app).post('/api/auth/refresh')).status).toBe(401);
  });

  it('rejects a request body', async () => {
    const res = await new TestClient(app).post('/api/auth/refresh', { token: 'x' });
    expect(res.status).toBe(400);
  });
});

describe('logout', () => {
  it('signs out only this device', async () => {
    const user = await createUser();
    const laptop = await signedIn(user);
    const phone = await signedIn(user);

    const res = await laptop.client.post('/api/auth/logout');
    expect(res.status).toBe(200);
    expect(res.body.data.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(getSetCookie(res, 'fs_at').attributes).toContain(
      'expires=thu, 01 jan 1970 00:00:00 gmt',
    );

    expect((await laptop.client.get('/api/auth/me')).status).toBe(401);
    expect((await laptop.client.post('/api/auth/refresh')).status).toBe(401);
    expect((await phone.client.get('/api/auth/me')).status).toBe(200);
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'logout' })).toBe(1);
  });

  it('is safe to call when not signed in', async () => {
    const res = await new TestClient(app).post('/api/auth/logout');
    expect(res.status).toBe(200);
  });

  it('logout-all signs out every device of this user and nobody else', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const aliceLaptop = await signedIn(alice);
    const alicePhone = await signedIn(alice);
    const bobLaptop = await signedIn(bob);

    const res = await alicePhone.client.post('/api/auth/logout-all');
    expect(res.status).toBe(200);
    expect((await aliceLaptop.client.get('/api/auth/me')).status).toBe(401);
    expect((await alicePhone.client.get('/api/auth/me')).status).toBe(401);
    expect((await bobLaptop.client.get('/api/auth/me')).status).toBe(200);
    expect(await ActivityLog.countDocuments({ userId: alice._id, event: 'logout_all' })).toBe(1);
  });

  it('logout-all requires a session', async () => {
    const res = await new TestClient(app).post('/api/auth/logout-all');
    expect(res.status).toBe(401);
  });
});

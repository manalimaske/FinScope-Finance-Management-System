import { ActivityLog } from '../../src/models/ActivityLog.js';
import { EmailToken } from '../../src/models/EmailToken.js';
import { Session } from '../../src/models/Session.js';
import { User } from '../../src/models/User.js';
import {
  buildTestApp,
  connectTestDb,
  createMemoryMailer,
  disconnectTestDb,
} from '../helpers/app.js';
import { PASSWORD, TestClient, createUser, tokenFromEmail, uniqueEmail } from '../helpers/auth.js';

const NEW_PASSWORD = 'brand-new-pass-7';
let app;
let mailer;

beforeAll(async () => {
  await connectTestDb();
  mailer = createMemoryMailer();
  app = buildTestApp({}, { mailer });
});

afterAll(disconnectTestDb);

beforeEach(() => mailer.clear());

async function signedIn(user, password = PASSWORD) {
  const client = new TestClient(app);
  expect((await client.login(user.email, password)).status).toBe(200);
  return client;
}

async function requestReset(email) {
  await new TestClient(app).post('/api/auth/forgot-password', { email });
  return tokenFromEmail(mailer.lastTo(email));
}

describe('POST /api/auth/forgot-password', () => {
  it('answers identically for known and unknown emails, emailing only real users', async () => {
    const user = await createUser();
    const known = await new TestClient(app).post('/api/auth/forgot-password', {
      email: user.email.toUpperCase(),
    });
    const unknown = await new TestClient(app).post('/api/auth/forgot-password', {
      email: uniqueEmail('ghost'),
    });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe(user.email);
    expect(mailer.sent[0].text).toContain('/reset-password#token=');
  });

  it('sends nothing to accounts deactivated by an admin', async () => {
    const user = await createUser({ status: 'deactivated', deactivatedBy: 'admin' });
    const res = await new TestClient(app).post('/api/auth/forgot-password', { email: user.email });
    expect(res.status).toBe(200);
    expect(mailer.sent).toHaveLength(0);
  });

  it('rejects invalid input', async () => {
    for (const body of [{}, { email: 'nope' }, { email: 'a@b.co', extra: 1 }]) {
      const res = await new TestClient(app).post('/api/auth/forgot-password', body);
      expect(res.status).toBe(400);
    }
  });

  it('is limited to 3 per hour per IP and email', async () => {
    const limitedApp = buildTestApp({}, { mailer: createMemoryMailer() });
    const client = new TestClient(limitedApp);
    const email = uniqueEmail('reset-spam');
    for (let i = 0; i < 3; i += 1) {
      expect((await client.post('/api/auth/forgot-password', { email })).status).toBe(200);
    }
    const blocked = await client.post('/api/auth/forgot-password', { email });
    expect(blocked.status).toBe(429);
  });
});

describe('POST /api/auth/reset-password', () => {
  it('sets the new password, signs out every device and works only once', async () => {
    const user = await createUser();
    const laptop = await signedIn(user);
    const token = await requestReset(user.email);

    const res = await new TestClient(app).post('/api/auth/reset-password', {
      token,
      password: NEW_PASSWORD,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ reset: true });

    expect((await laptop.get('/api/auth/me')).status).toBe(401);
    expect(await Session.countDocuments({ userId: user._id, revokedAt: null })).toBe(0);
    expect((await new TestClient(app).login(user.email, PASSWORD)).status).toBe(401);
    expect((await new TestClient(app).login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'password_reset' })).toBe(1);

    const reuse = await new TestClient(app).post('/api/auth/reset-password', {
      token,
      password: 'yet-another-pass-3',
    });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.code).toBe('TOKEN_INVALID');
  });

  it('invalidates older reset links when a new one is requested', async () => {
    const user = await createUser();
    const first = await requestReset(user.email);
    const second = await requestReset(user.email);
    const client = new TestClient(app);
    expect(
      (await client.post('/api/auth/reset-password', { token: first, password: NEW_PASSWORD }))
        .status,
    ).toBe(400);
    expect(
      (await client.post('/api/auth/reset-password', { token: second, password: NEW_PASSWORD }))
        .status,
    ).toBe(200);
  });

  it('rejects an expired link (older than 1 hour)', async () => {
    const user = await createUser();
    const requestedAt = Date.now();
    const token = await requestReset(user.email);
    const stored = await EmailToken.findOne({ userId: user._id, type: 'reset_password' });
    const lifetime = stored.expiresAt.getTime() - requestedAt;
    expect(lifetime).toBeGreaterThanOrEqual(60 * 60 * 1000);
    expect(lifetime).toBeLessThan(60 * 60 * 1000 + 5000);
    await EmailToken.updateOne({ _id: stored._id }, { expiresAt: new Date(Date.now() - 1) });

    const res = await new TestClient(app).post('/api/auth/reset-password', {
      token,
      password: NEW_PASSWORD,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('verifies the email of a user who never clicked the verification link', async () => {
    const user = await createUser({ emailVerifiedAt: null });
    const token = await requestReset(user.email);
    await new TestClient(app).post('/api/auth/reset-password', { token, password: NEW_PASSWORD });
    expect((await User.findById(user._id)).emailVerifiedAt).toBeInstanceOf(Date);
  });

  it('enforces the password policy and leaves the token usable', async () => {
    const user = await createUser();
    const token = await requestReset(user.email);
    const weak = await new TestClient(app).post('/api/auth/reset-password', {
      token,
      password: 'weak',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
    const ok = await new TestClient(app).post('/api/auth/reset-password', {
      token,
      password: NEW_PASSWORD,
    });
    expect(ok.status).toBe(200);
  });
});

describe('POST /api/auth/change-password', () => {
  it('requires a session', async () => {
    const res = await new TestClient(app).post('/api/auth/change-password', {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(401);
  });

  it('changes the password and signs out other devices, keeping this one', async () => {
    const user = await createUser();
    const laptop = await signedIn(user);
    const phone = await signedIn(user);

    const res = await laptop.post('/api/auth/change-password', {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(200);
    expect((await laptop.get('/api/auth/me')).status).toBe(200);
    expect((await phone.get('/api/auth/me')).status).toBe(401);
    expect((await new TestClient(app).login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect((await User.findById(user._id)).passwordChangedAt).toBeInstanceOf(Date);
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'password_change' })).toBe(
      1,
    );
  });

  it('rejects a wrong current password', async () => {
    const user = await createUser();
    const client = await signedIn(user);
    const res = await client.post('/api/auth/change-password', {
      currentPassword: 'wrong-pass-1',
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PASSWORD');
  });

  it('rejects reusing the current password', async () => {
    const user = await createUser();
    const client = await signedIn(user);
    const res = await client.post('/api/auth/change-password', {
      currentPassword: PASSWORD,
      newPassword: PASSWORD,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PASSWORD_UNCHANGED');
  });

  it.each([
    [{ currentPassword: PASSWORD, newPassword: 'short1' }],
    [{ currentPassword: PASSWORD }],
    [{ currentPassword: PASSWORD, newPassword: NEW_PASSWORD, userId: 'x' }],
  ])('rejects invalid input %#', async (body) => {
    const client = await signedIn(await createUser());
    const res = await client.post('/api/auth/change-password', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('locks out after 10 wrong current passwords', async () => {
    const limitedApp = buildTestApp();
    const user = await createUser();
    const client = new TestClient(limitedApp);
    await client.login(user.email);
    for (let i = 0; i < 10; i += 1) {
      const res = await client.post('/api/auth/change-password', {
        currentPassword: 'wrong-pass-1',
        newPassword: NEW_PASSWORD,
      });
      expect(res.status).toBe(400);
    }
    const blocked = await client.post('/api/auth/change-password', {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(blocked.status).toBe(429);
  });
});

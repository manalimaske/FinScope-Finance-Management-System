import { ActivityLog } from '../../src/models/ActivityLog.js';
import { EmailToken } from '../../src/models/EmailToken.js';
import { User } from '../../src/models/User.js';
import {
  ALLOWED_ORIGIN,
  buildTestApp,
  connectTestDb,
  createMemoryMailer,
  disconnectTestDb,
} from '../helpers/app.js';
import { PASSWORD, TestClient, createUser, tokenFromEmail, uniqueEmail } from '../helpers/auth.js';

let app;
let mailer;

beforeAll(connectTestDb);

afterAll(disconnectTestDb);

// A fresh app per test: every request here comes from one IP, so a shared app would hit
// the (real) 10-per-hour sign-up limit partway through the file.
beforeEach(() => {
  mailer = createMemoryMailer();
  app = buildTestApp({}, { mailer });
});

const GENERIC = {
  message:
    'If the details are valid, we have sent an email with the next step. Please check your inbox.',
};

describe('POST /api/auth/register', () => {
  it('creates an unverified user and emails a verification link', async () => {
    const email = uniqueEmail('new');
    const res = await new TestClient(app).post('/api/auth/register', {
      name: '  Asha Rao ',
      email: `  ${email.toUpperCase()} `,
      password: PASSWORD,
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ success: true, data: GENERIC });

    const user = await User.findOne({ email }).select('+passwordHash');
    expect(user).toMatchObject({ name: 'Asha Rao', role: 'user', status: 'active' });
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.passwordHash).toMatch(/^\$2b\$04\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);

    const message = mailer.lastTo(email);
    expect(message.subject).toBe('Verify your FinScope email');
    expect(message.text).toContain(`${ALLOWED_ORIGIN}/verify-email#token=`);
    const stored = await EmailToken.findOne({ userId: user._id, type: 'verify_email' });
    expect(stored.tokenHash).not.toBe(tokenFromEmail(message));
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'registered' })).toBe(1);
  });

  it('gives the same answer for an existing email and tells the owner instead', async () => {
    const existing = await createUser();
    const res = await new TestClient(app).post('/api/auth/register', {
      name: 'Someone Else',
      email: existing.email.toUpperCase(),
      password: 'another-pass-1',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual(GENERIC);
    expect(await User.countDocuments({ email: existing.email })).toBe(1);
    expect(mailer.lastTo(existing.email).subject).toBe('You already have a FinScope account');
  });

  it('re-sends verification when the existing account is not verified yet', async () => {
    const existing = await createUser({ emailVerifiedAt: null });
    await new TestClient(app).post('/api/auth/register', {
      name: 'Again',
      email: existing.email,
      password: PASSWORD,
    });
    expect(mailer.lastTo(existing.email).subject).toBe('Verify your FinScope email');
  });

  it('never creates two users for one email, even when requests race', async () => {
    const email = uniqueEmail('race');
    const body = { name: 'Racer', email, password: PASSWORD };
    const results = await Promise.all([
      new TestClient(app).post('/api/auth/register', body),
      new TestClient(app).post('/api/auth/register', body),
      new TestClient(app).post('/api/auth/register', body),
    ]);
    expect(results.map((res) => res.status)).toEqual([201, 201, 201]);
    expect(await User.countDocuments({ email })).toBe(1);
  });

  it.each([
    [{ name: '', email: 'a@b.co', password: PASSWORD }, 'body.name'],
    [{ name: 'A', email: 'not-an-email', password: PASSWORD }, 'body.email'],
    [{ name: 'A', email: 'a@b.co', password: 'short1' }, 'Use at least 8 characters'],
    [{ name: 'A', email: 'a@b.co', password: 'onlyletters' }, 'Include at least one number'],
    [{ name: 'A', email: 'a@b.co', password: '1234567890' }, 'Include at least one letter'],
    [{ name: 'A', email: 'a@b.co', password: 'a1'.repeat(37) }, 'Use at most 72 bytes'],
    [{ name: 'A', email: 'a@b.co', password: PASSWORD, role: 'admin' }, 'role'],
    [{ email: 'a@b.co', password: PASSWORD }, 'body.name'],
  ])('rejects invalid input %#', async (body, expected) => {
    const res = await new TestClient(app).post('/api/auth/register', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain(expected);
    expect(await User.countDocuments({ email: 'a@b.co' })).toBe(0);
  });

  it('cannot be used to create an admin', async () => {
    const email = uniqueEmail('wannabe');
    await new TestClient(app).post('/api/auth/register', {
      name: 'Wannabe',
      email,
      password: PASSWORD,
    });
    expect((await User.findOne({ email })).role).toBe('user');
  });

  it('requires a CSRF token', async () => {
    const res = await new TestClient(app).agent
      .post('/api/auth/register')
      .send({ name: 'A', email: uniqueEmail(), password: PASSWORD });
    expect(res.status).toBe(403);
  });

  it('limits sign-ups to 10 per hour per IP', async () => {
    const limitedApp = buildTestApp({}, { mailer: createMemoryMailer() });
    const client = new TestClient(limitedApp);
    for (let i = 0; i < 10; i += 1) {
      const res = await client.post('/api/auth/register', {
        name: 'Bulk',
        email: uniqueEmail('bulk'),
        password: PASSWORD,
      });
      expect(res.status).toBe(201);
    }
    const blocked = await client.post('/api/auth/register', {
      name: 'Bulk',
      email: uniqueEmail('bulk'),
      password: PASSWORD,
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('POST /api/auth/verify-email', () => {
  async function registerAndGetToken() {
    const email = uniqueEmail('verify');
    await new TestClient(app).post('/api/auth/register', { name: 'V', email, password: PASSWORD });
    return { email, token: tokenFromEmail(mailer.lastTo(email)) };
  }

  it('verifies the email once', async () => {
    const { email, token } = await registerAndGetToken();
    const client = new TestClient(app);
    const res = await client.post('/api/auth/verify-email', { token });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ verified: true });
    const user = await User.findOne({ email });
    expect(user.emailVerifiedAt).toBeInstanceOf(Date);
    expect(await ActivityLog.countDocuments({ userId: user._id, event: 'email_verified' })).toBe(1);

    const again = await client.post('/api/auth/verify-email', { token });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects an expired link', async () => {
    const { token } = await registerAndGetToken();
    await EmailToken.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    const res = await new TestClient(app).post('/api/auth/verify-email', { token });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects a reset token used as a verification token', async () => {
    const user = await createUser();
    await new TestClient(app).post('/api/auth/forgot-password', { email: user.email });
    const resetToken = tokenFromEmail(mailer.lastTo(user.email));
    const res = await new TestClient(app).post('/api/auth/verify-email', { token: resetToken });
    expect(res.status).toBe(400);
  });

  it.each([{ token: 'short' }, {}, { token: 'a'.repeat(43), extra: true }])(
    'rejects malformed input %o',
    async (body) => {
      const res = await new TestClient(app).post('/api/auth/verify-email', body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('rejects an unknown token', async () => {
    const res = await new TestClient(app).post('/api/auth/verify-email', { token: 'A'.repeat(43) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });
});

describe('POST /api/auth/resend-verification', () => {
  it('replaces the old link with a new one for unverified users', async () => {
    const email = uniqueEmail('resend');
    await new TestClient(app).post('/api/auth/register', { name: 'R', email, password: PASSWORD });
    const firstToken = tokenFromEmail(mailer.lastTo(email));

    const res = await new TestClient(app).post('/api/auth/resend-verification', { email });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(GENERIC);
    const secondToken = tokenFromEmail(mailer.lastTo(email));
    expect(secondToken).not.toBe(firstToken);

    const client = new TestClient(app);
    expect((await client.post('/api/auth/verify-email', { token: firstToken })).status).toBe(400);
    expect((await client.post('/api/auth/verify-email', { token: secondToken })).status).toBe(200);
  });

  it('answers the same for unknown and verified emails without sending anything', async () => {
    const verified = await createUser();
    for (const email of [verified.email, uniqueEmail('ghost')]) {
      const res = await new TestClient(app).post('/api/auth/resend-verification', { email });
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual(GENERIC);
    }
    expect(mailer.sent).toHaveLength(0);
  });

  it('is limited to 3 per hour per IP and email', async () => {
    const limitedApp = buildTestApp({}, { mailer: createMemoryMailer() });
    const client = new TestClient(limitedApp);
    const email = uniqueEmail('spam');
    for (let i = 0; i < 3; i += 1) {
      expect((await client.post('/api/auth/resend-verification', { email })).status).toBe(200);
    }
    expect((await client.post('/api/auth/resend-verification', { email })).status).toBe(429);
  });
});

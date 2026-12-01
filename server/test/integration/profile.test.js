import mongoose from 'mongoose';
import {
  buildTestApp,
  connectTestDb,
  disconnectTestDb,
  createMemoryMailer,
} from '../helpers/app.js';
import { createUser, TestClient, tokenFromEmail, PASSWORD } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Profile and preferences endpoints', () => {
  let app;
  let mailer;

  beforeAll(async () => {
    await connectTestDb();
    mailer = createMemoryMailer();
    app = buildTestApp({}, { mailer });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(() => {
    mailer.clear();
  });

  test('requires authentication', async () => {
    const client = new TestClient(app);
    const getRes = await client.get('/api/profile');
    expect(getRes.status).toBe(401);

    const patchRes = await client.patch('/api/profile', { name: 'New Name' });
    expect(patchRes.status).toBe(401);
  });

  test('gets user profile with preferences and defaults', async () => {
    const user = await createUser({ name: 'Alice Smith' });
    const client = new TestClient(app);
    await client.login(user.email);

    const res = await client.get('/api/profile');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.name).toBe('Alice Smith');
    expect(res.body.data.user.preferences.currency).toBe('INR');
    expect(res.body.data.user.preferences.timezone).toBe('Asia/Kolkata');
    expect(res.body.data.user.setupCompleted).toBe(false);
  });

  test('updates profile name and preferences', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    const res = await client.patch('/api/profile', {
      name: 'Alice Updated',
      preferences: {
        currency: 'USD',
        timezone: 'America/New_York',
        monthlyIncome: 8000000,
        budgetStartDay: 5,
        reportingPeriod: 'custom_period',
        theme: 'dark',
        notifications: {
          budgetAlerts: false,
          weeklySummary: true,
        },
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Alice Updated');
    expect(res.body.data.user.preferences.currency).toBe('USD');
    expect(res.body.data.user.preferences.timezone).toBe('America/New_York');
    expect(res.body.data.user.preferences.monthlyIncome).toBe(8000000);
    expect(res.body.data.user.preferences.budgetStartDay).toBe(5);
    expect(res.body.data.user.preferences.notifications.budgetAlerts).toBe(false);
    expect(res.body.data.user.preferences.notifications.weeklySummary).toBe(true);
  });

  test('prevents currency change once transactions exist', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    // Insert a dummy transaction document for this user in the raw collection
    await mongoose.connection.collection('transactions').insertOne({
      userId: user._id,
      amount: 10000,
      description: 'Coffee',
      createdAt: new Date(),
    });

    const res = await client.patch('/api/profile', {
      preferences: { currency: 'EUR' },
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CURRENCY_LOCKED');
  });

  test('avatar upload, streaming, and deletion', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);
    await client.ensureCsrf();

    // 1. Reject fake text disguised as png
    const badUpload = await client.agent
      .post('/api/profile/avatar')
      .set('X-CSRF-Token', client.csrf)
      .attach('avatar', Buffer.from('not an image at all'), 'fake.png');
    expect(badUpload.status).toBe(400);
    expect(badUpload.body.error.code).toBe('INVALID_FILE_TYPE');

    // 2. Accept genuine tiny png
    const goodUpload = await client.agent
      .post('/api/profile/avatar')
      .set('X-CSRF-Token', client.csrf)
      .attach('avatar', TINY_PNG, 'avatar.png');
    expect(goodUpload.status).toBe(200);
    const avatarUrl = goodUpload.body.data.user.avatar;
    expect(avatarUrl).toMatch(/\/api\/profile\/avatar\/[a-f0-9]{32}\.png/);

    // 3. Stream avatar image
    const streamRes = await client.get(avatarUrl);
    expect(streamRes.status).toBe(200);
    expect(streamRes.headers['content-type']).toBe('image/png');

    // 4. Delete avatar
    const deleteRes = await client.delete('/api/profile/avatar');
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.user.avatar).toBeNull();
  });

  test('email change lifecycle', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    // 1. Invalid current password
    const badPass = await client.post('/api/profile/change-email', {
      newEmail: 'newemail@test.com',
      password: 'wrong-password',
    });
    expect(badPass.status).toBe(400);
    expect(badPass.body.error.code).toBe('INVALID_PASSWORD');

    // 2. Request change to valid new email
    const requestRes = await client.post('/api/profile/change-email', {
      newEmail: 'newemail@test.com',
      password: PASSWORD,
    });
    expect(requestRes.status).toBe(200);
    const emailMsg = mailer.lastTo('newemail@test.com');
    expect(emailMsg).toBeDefined();
    const token = tokenFromEmail(emailMsg);

    // 3. Confirm email change with token
    const confirmRes = await client.post('/api/profile/confirm-email', { token });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.user.email).toBe('newemail@test.com');
  });

  test('exports complete user data as JSON', async () => {
    const user = await createUser();
    const client = new TestClient(app);
    await client.login(user.email);

    await Account.create({
      userId: user._id,
      name: 'Salary Bank',
      type: 'Bank',
      openingBalance: 500000,
    });

    await Category.create({
      userId: user._id,
      name: 'Groceries',
      type: 'expense',
      icon: 'shopping-cart',
      color: '#10B981',
    });

    const res = await client.get('/api/profile/export');
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.accounts).toHaveLength(1);
    expect(res.body.accounts[0].name).toBe('Salary Bank');
    expect(res.body.categories).toHaveLength(1);
    expect(res.body.categories[0].name).toBe('Groceries');
  });
});

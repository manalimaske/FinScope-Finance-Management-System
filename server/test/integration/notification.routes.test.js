import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { Notification } from '../../src/models/Notification.js';

describe('Notification Integration Routes', () => {
  let app;
  let user1;
  let user2;
  let client1;
  let client2;
  let unauthClient;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    user1 = await createUser({
      email: 'notif_integ_u1@example.com',
      preferences: { timezone: 'UTC' },
    });
    user2 = await createUser({
      email: 'notif_integ_u2@example.com',
      preferences: { timezone: 'UTC' },
    });

    client1 = new TestClient(app);
    client2 = new TestClient(app);
    unauthClient = new TestClient(app);

    await client1.login(user1.email);
    await client2.login(user2.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await Notification.deleteMany({});
  });

  it('requires authentication on all notification endpoints', async () => {
    const listRes = await unauthClient.get('/api/notifications');
    expect(listRes.status).toBe(401);

    const countRes = await unauthClient.get('/api/notifications/unread-count');
    expect(countRes.status).toBe(401);

    const prefRes = await unauthClient.get('/api/notifications/preferences');
    expect(prefRes.status).toBe(401);
  });

  it('lists notifications and gets unread count', async () => {
    await Notification.create({
      userId: user1._id,
      type: 'budget_threshold',
      title: 'Budget Alert',
      message: '80% reached',
      read: false,
    });
    await Notification.create({
      userId: user1._id,
      type: 'announcement',
      title: 'Welcome',
      message: 'Welcome to FinScope',
      read: true,
      readAt: new Date(),
    });

    // Other user's notification
    await Notification.create({
      userId: user2._id,
      type: 'announcement',
      title: 'Other User',
      message: 'Private',
      read: false,
    });

    const res = await client1.get('/api/notifications');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.notifications.length).toBe(2);
    expect(res.body.data.unreadCount).toBe(1);

    // Filter by read=false
    const unreadRes = await client1.get('/api/notifications?read=false');
    expect(unreadRes.status).toBe(200);
    expect(unreadRes.body.data.notifications.length).toBe(1);
    expect(unreadRes.body.data.notifications[0].title).toBe('Budget Alert');

    // Unread count endpoint
    const countRes = await client1.get('/api/notifications/unread-count');
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBe(1);
  });

  it('marks a notification as read and marks all read in bulk', async () => {
    const n1 = await Notification.create({
      userId: user1._id,
      type: 'budget_threshold',
      title: 'Alert 1',
      message: 'M1',
      read: false,
    });
    const n2 = await Notification.create({
      userId: user1._id,
      type: 'budget_threshold',
      title: 'Alert 2',
      message: 'M2',
      read: false,
    });

    // Mark n1 as read
    const readRes = await client1.patch(`/api/notifications/${n1._id}/read`, {});
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.notification.read).toBe(true);
    expect(readRes.body.data.notification.readAt).toBeDefined();

    const countAfterOne = await client1.get('/api/notifications/unread-count');
    expect(countAfterOne.body.data.unreadCount).toBe(1);

    // User2 cannot mark User1's notification
    const crossRes = await client2.patch(`/api/notifications/${n2._id}/read`, {});
    expect(crossRes.status).toBe(404);

    // Mark all read for User1
    const allRes = await client1.post('/api/notifications/read-all', {});
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.markedCount).toBe(1);

    const countAfterAll = await client1.get('/api/notifications/unread-count');
    expect(countAfterAll.body.data.unreadCount).toBe(0);
  });

  it('deletes single notification and deletes all read notifications', async () => {
    await Notification.create({
      userId: user1._id,
      type: 'announcement',
      title: 'Read Msg',
      message: 'M1',
      read: true,
      readAt: new Date(),
    });
    const n2 = await Notification.create({
      userId: user1._id,
      type: 'announcement',
      title: 'Unread Msg',
      message: 'M2',
      read: false,
    });

    // Delete single n2
    const delRes = await client1.delete(`/api/notifications/${n2._id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);

    // Delete all read
    const delReadRes = await client1.delete('/api/notifications/read');
    expect(delReadRes.status).toBe(200);
    expect(delReadRes.body.data.deletedCount).toBe(1);

    const remaining = await client1.get('/api/notifications');
    expect(remaining.body.data.notifications.length).toBe(0);
  });

  it('gets and updates notification preferences', async () => {
    const getRes = await client1.get('/api/notifications/preferences');
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.preferences).toBeDefined();
    expect(getRes.body.data.preferences.budget_exceeded.email).toBe(true);

    // Update preferences
    const updateRes = await client1.put('/api/notifications/preferences', {
      budget_exceeded: { inApp: true, email: false },
      announcement: { inApp: false, email: false },
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.preferences.budget_exceeded.email).toBe(false);
    expect(updateRes.body.data.preferences.announcement.inApp).toBe(false);

    // Verify persisted
    const verifyRes = await client1.get('/api/notifications/preferences');
    expect(verifyRes.body.data.preferences.budget_exceeded.email).toBe(false);
  });
});

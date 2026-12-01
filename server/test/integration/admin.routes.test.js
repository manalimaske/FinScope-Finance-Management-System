import { buildTestApp, connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser, TestClient } from '../helpers/auth.js';
import { DefaultCategory } from '../../src/models/DefaultCategory.js';
import { Announcement } from '../../src/models/Announcement.js';
import { SupportTicket } from '../../src/models/SupportTicket.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';

describe('Admin Integration Routes', () => {
  let app;
  let adminUser;
  let regularUser;
  let adminClient;
  let regularClient;
  let unauthClient;

  beforeAll(async () => {
    await connectTestDb();
    app = buildTestApp();

    adminUser = await createUser({
      name: 'System Admin',
      email: 'admin_integ@finscope.test',
      role: 'admin',
    });

    regularUser = await createUser({
      name: 'Bob Builder',
      email: 'bob_integ@finscope.test',
      role: 'user',
    });

    adminClient = new TestClient(app);
    regularClient = new TestClient(app);
    unauthClient = new TestClient(app);

    await adminClient.login(adminUser.email);
    await regularClient.login(regularUser.email);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await DefaultCategory.deleteMany({});
    await Announcement.deleteMany({});
    await SupportTicket.deleteMany({});
    await ActivityLog.deleteMany({});
  });

  describe('Authentication and Authorization Guards', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await unauthClient.get('/api/admin/dashboard');
      expect(res.status).toBe(401);
    });

    it('rejects regular users with 403 Forbidden', async () => {
      const res = await regularClient.get('/api/admin/dashboard');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows admin users access to dashboard and enforces financial privacy', async () => {
      const res = await adminClient.get('/api/admin/dashboard');
      expect(res.status).toBe(200);
      expect(res.body.data.users).toBeDefined();
      expect(res.body.data.tickets).toBeDefined();

      // Ensure no financial models/data are returned
      expect(res.body.data).not.toHaveProperty('accounts');
      expect(res.body.data).not.toHaveProperty('transactions');
      expect(res.body.data).not.toHaveProperty('budgets');
      expect(res.body.data).not.toHaveProperty('savingsGoals');
    });
  });

  describe('User Management Endpoints', () => {
    it('lists users and prevents self-deactivation', async () => {
      const listRes = await adminClient.get('/api/admin/users');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.users.length).toBeGreaterThanOrEqual(1);

      // Attempt self-deactivation
      const selfDeact = await adminClient.post(`/api/admin/users/${adminUser._id}/deactivate`, {
        reason: 'Attempting to deactivate self',
      });
      expect(selfDeact.status).toBe(400);
      expect(selfDeact.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');
    });

    it('deactivates a user and immediately blocks their session', async () => {
      const deactRes = await adminClient.post(`/api/admin/users/${regularUser._id}/deactivate`, {
        reason: 'Suspicious activity report',
      });
      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.user.status).toBe('deactivated');

      // Regular client's subsequent request should now fail immediately
      const probeRes = await regularClient.get('/api/auth/me');
      expect(probeRes.status).toBe(401);

      // Reactivate user
      const reactRes = await adminClient.post(`/api/admin/users/${regularUser._id}/reactivate`, {});
      expect(reactRes.status).toBe(200);
      expect(reactRes.body.data.user.status).toBe('active');
    });
  });

  describe('Default Categories Endpoints', () => {
    it('creates, lists, and archives default categories', async () => {
      const createRes = await adminClient.post('/api/admin/categories', {
        name: 'Office Supplies',
        type: 'expense',
        icon: 'briefcase',
        color: '#6366F1',
      });
      expect(createRes.status).toBe(201);
      const categoryId = createRes.body.data.category.id;

      const listRes = await adminClient.get('/api/admin/categories');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.categories).toHaveLength(1);

      const archiveRes = await adminClient.patch(`/api/admin/categories/${categoryId}/archive`, {
        archive: true,
      });
      expect(archiveRes.status).toBe(200);
      expect(archiveRes.body.data.category.isArchived).toBe(true);
    });
  });

  describe('Announcements Endpoints', () => {
    it('creates, publishes, and exposes active announcements to public/in-app', async () => {
      const createRes = await adminClient.post('/api/admin/announcements', {
        title: 'Platform Maintenance Notice',
        message: 'System upgrade scheduled for this weekend.',
        type: 'info',
        targetAudience: 'all',
      });
      expect(createRes.status).toBe(201);
      const annId = createRes.body.data.announcement.id;

      // Before publish, active announcements is empty
      const beforePub = await unauthClient.get('/api/announcements/active');
      expect(beforePub.status).toBe(200);
      expect(beforePub.body.data.announcements).toHaveLength(0);

      // Publish announcement
      const pubRes = await adminClient.post(`/api/admin/announcements/${annId}/publish`, {});
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.announcement.isPublished).toBe(true);

      // Public and in-app users now see the active announcement
      const afterPub = await unauthClient.get('/api/announcements/active');
      expect(afterPub.status).toBe(200);
      expect(afterPub.body.data.announcements).toHaveLength(1);
      expect(afterPub.body.data.announcements[0].title).toBe('Platform Maintenance Notice');
    });
  });

  describe('Support Tickets Endpoints', () => {
    it('allows public contact form ticket creation and admin reply workflow', async () => {
      const createRes = await unauthClient.post('/api/tickets', {
        name: 'Visitor Charlie',
        email: 'charlie@example.com',
        subject: 'Inquiry regarding export formats',
        category: 'general',
        priority: 'normal',
        message: 'Does FinScope support exporting to CSV and PDF?',
      });
      expect(createRes.status).toBe(201);
      const ticketId = createRes.body.data.ticket.id;

      // Admin lists tickets
      const listRes = await adminClient.get('/api/admin/tickets');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.tickets).toHaveLength(1);

      // Admin replies to ticket
      const replyRes = await adminClient.post(`/api/admin/tickets/${ticketId}/reply`, {
        message: 'Yes, both CSV and PDF statement formats are fully supported.',
        status: 'in_progress',
      });
      expect(replyRes.status).toBe(200);
      expect(replyRes.body.data.ticket.status).toBe('in_progress');

      // Admin closes ticket
      const closeRes = await adminClient.patch(`/api/admin/tickets/${ticketId}/status`, {
        status: 'closed',
      });
      expect(closeRes.status).toBe(200);
      expect(closeRes.body.data.ticket.status).toBe('closed');
    });
  });

  describe('System Health and Audit Logs', () => {
    it('returns system health status and execution metrics', async () => {
      const healthRes = await adminClient.get('/api/admin/system/health');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body.data.status).toBe('ok');
      expect(healthRes.body.data.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(healthRes.body.data.database.connected).toBe(true);
    });

    it('logs administrative actions in activity log', async () => {
      await adminClient.post('/api/admin/categories', {
        name: 'Books',
        type: 'expense',
        icon: 'book',
        color: '#10B981',
      });

      const logsRes = await adminClient.get('/api/admin/logs?event=admin_category_created');
      expect(logsRes.status).toBe(200);
      expect(logsRes.body.data.logs).toHaveLength(1);
      expect(logsRes.body.data.logs[0].event).toBe('admin_category_created');
    });
  });
});

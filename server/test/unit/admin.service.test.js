import { jest } from '@jest/globals';
import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createAdminService } from '../../src/services/admin.service.js';
import { User } from '../../src/models/User.js';
import { DefaultCategory } from '../../src/models/DefaultCategory.js';
import { Announcement } from '../../src/models/Announcement.js';
import { SupportTicket } from '../../src/models/SupportTicket.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';

describe('AdminService Unit Tests', () => {
  let adminService;
  let adminId;
  let standardUserId;
  let mockSessions;
  let mockNotifications;
  let mockMailer;

  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await DefaultCategory.deleteMany({});
    await Announcement.deleteMany({});
    await SupportTicket.deleteMany({});
    await ActivityLog.deleteMany({});

    mockSessions = {
      revokeUser: jest.fn().mockResolvedValue(true),
    };
    mockNotifications = {
      notifyUser: jest.fn().mockResolvedValue(true),
    };
    mockMailer = {
      sendMail: jest.fn().mockResolvedValue(true),
    };

    adminService = createAdminService({
      sessions: mockSessions,
      notifications: mockNotifications,
      mailer: mockMailer,
    });

    const admin = await User.create({
      name: 'Super Admin',
      email: 'admin@finscope.local',
      passwordHash: 'dummyhash',
      role: 'admin',
      status: 'active',
    });
    adminId = admin._id;

    const user = await User.create({
      name: 'Regular Alice',
      email: 'alice@example.com',
      passwordHash: 'dummyhash',
      role: 'user',
      status: 'active',
    });
    standardUserId = user._id;
  });

  describe('Dashboard Metrics & Financial Privacy', () => {
    it('returns user registration velocity and ticket metrics without financial data', async () => {
      const metrics = await adminService.getDashboardMetrics();
      expect(metrics.users.total).toBe(1);
      expect(metrics.users.active).toBe(1);
      expect(metrics.users.deactivated).toBe(0);
      expect(metrics.users.registrations.today).toBe(1);
      expect(metrics.tickets.open).toBe(0);
      expect(metrics.announcements.published).toBe(0);

      // Verify no financial keys leaked
      expect(metrics).not.toHaveProperty('transactions');
      expect(metrics).not.toHaveProperty('balances');
      expect(metrics).not.toHaveProperty('accounts');
      expect(metrics).not.toHaveProperty('budgets');
    });
  });

  describe('User Management', () => {
    it('lists users with pagination and search', async () => {
      const res = await adminService.listUsers({
        search: 'alice',
        status: 'all',
        page: 1,
        limit: 10,
      });
      expect(res.users).toHaveLength(1);
      expect(res.users[0].name).toBe('Regular Alice');
      expect(res.users[0]).not.toHaveProperty('passwordHash');
      expect(res.users[0]).not.toHaveProperty('balance');
    });

    it('prevents an administrator from deactivating themselves', async () => {
      await expect(
        adminService.deactivateUser(adminId, adminId, 'Self deactivation test'),
      ).rejects.toThrow('Administrators cannot deactivate their own account.');
    });

    it('deactivates a user, revokes sessions, and records audit log', async () => {
      const deactivated = await adminService.deactivateUser(
        adminId,
        standardUserId,
        'Violation of terms',
      );
      expect(deactivated.status).toBe('deactivated');
      expect(deactivated.deactivationReason).toBe('Violation of terms');
      expect(mockSessions.revokeUser).toHaveBeenCalledWith(standardUserId);

      const log = await ActivityLog.findOne({ event: 'admin_user_deactivated' });
      expect(log).not.toBeNull();
      expect(String(log.userId)).toBe(String(adminId));
    });

    it('reactivates a deactivated user and records audit log', async () => {
      await adminService.deactivateUser(adminId, standardUserId, 'Violation of terms');
      const reactivated = await adminService.reactivateUser(adminId, standardUserId);
      expect(reactivated.status).toBe('active');

      const log = await ActivityLog.findOne({ event: 'admin_user_reactivated' });
      expect(log).not.toBeNull();
    });
  });

  describe('Default Categories', () => {
    it('creates, lists, updates, and archives default categories', async () => {
      const cat = await adminService.createDefaultCategory(adminId, {
        name: 'Dining Out',
        type: 'expense',
        icon: 'utensils',
        color: '#F97316',
      });
      expect(cat.name).toBe('Dining Out');

      // Duplicate detection
      await expect(
        adminService.createDefaultCategory(adminId, {
          name: 'dining out',
          type: 'expense',
          icon: 'utensils',
          color: '#F97316',
        }),
      ).rejects.toThrow('A default category with this name already exists');

      // Update
      const updated = await adminService.updateDefaultCategory(adminId, cat.id, {
        name: 'Fine Dining',
      });
      expect(updated.name).toBe('Fine Dining');

      // Archive
      const archived = await adminService.archiveDefaultCategory(adminId, cat.id, true);
      expect(archived.isArchived).toBe(true);

      const list = await adminService.listDefaultCategories();
      expect(list).toHaveLength(1);
    });
  });

  describe('Announcements', () => {
    it('creates, updates, publishes, unpublishes, and deletes announcements', async () => {
      const ann = await adminService.createAnnouncement(adminId, {
        title: 'Scheduled Maintenance',
        message: 'System will be updated at midnight UTC.',
        type: 'warning',
        targetAudience: 'all',
      });
      expect(ann.isPublished).toBe(false);

      // Publish dispatches notifications
      const pub = await adminService.publishAnnouncement(adminId, ann.id);
      expect(pub.isPublished).toBe(true);
      expect(mockNotifications.notifyUser).toHaveBeenCalled();

      // Active announcements
      const active = await adminService.getActiveAnnouncements();
      expect(active).toHaveLength(1);

      // Unpublish
      await adminService.unpublishAnnouncement(adminId, ann.id);
      const afterUnpub = await adminService.getActiveAnnouncements();
      expect(afterUnpub).toHaveLength(0);

      // Delete
      const del = await adminService.deleteAnnouncement(adminId, ann.id);
      expect(del.success).toBe(true);
    });
  });

  describe('Support Tickets', () => {
    it('creates ticket, lists tickets, replies, and updates status', async () => {
      const ticketRes = await adminService.createTicket({
        userId: standardUserId,
        name: 'Regular Alice',
        email: 'alice@example.com',
        subject: 'Cannot link account',
        category: 'bug',
        priority: 'high',
        message: 'Getting an error when adding wallet.',
      });
      expect(ticketRes.ticketNumber).toMatch(/^TCK-/);

      const list = await adminService.listTickets({ status: 'open' });
      expect(list.tickets).toHaveLength(1);

      // Reply
      const reply = await adminService.replyTicket(adminId, ticketRes.id, {
        message: 'We are investigating this issue for you.',
        status: 'in_progress',
      });
      expect(reply.status).toBe('in_progress');
      expect(reply.messages).toHaveLength(2);
      expect(mockMailer.sendMail).toHaveBeenCalled();

      // Status change
      const closed = await adminService.updateTicketStatus(adminId, ticketRes.id, 'closed');
      expect(closed.status).toBe('closed');
    });
  });

  describe('System Health & Logs', () => {
    it('returns system health info', async () => {
      const health = await adminService.getSystemHealth();
      expect(health.status).toBe('ok');
      expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
      expect(health.database.status).toBeDefined();
      expect(health.memory).toHaveProperty('rssMb');
      expect(health.crons).toBeDefined();
    });

    it('queries activity logs with filters', async () => {
      await adminService.deactivateUser(adminId, standardUserId, 'Audit test');
      const logs = await adminService.getLogs({ event: 'admin_user_deactivated' });
      expect(logs.logs).toHaveLength(1);
      expect(logs.logs[0].event).toBe('admin_user_deactivated');
    });
  });
});

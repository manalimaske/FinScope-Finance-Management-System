import { connectTestDb, disconnectTestDb } from '../helpers/app.js';
import { createUser } from '../helpers/auth.js';
import { Account } from '../../src/models/Account.js';
import { Category } from '../../src/models/Category.js';
import { Transaction } from '../../src/models/Transaction.js';
import { RecurringRule } from '../../src/models/RecurringRule.js';
import { Notification } from '../../src/models/Notification.js';
import { ActivityLog } from '../../src/models/ActivityLog.js';
import { createNotificationService } from '../../src/services/notification.service.js';

describe('Notification Service Unit Tests', () => {
  let notificationService;
  let sentEmails = [];
  let user1;
  let diningCategory;

  beforeAll(async () => {
    await connectTestDb();

    const mockMailer = {
      async send(msg) {
        sentEmails.push(msg);
      },
    };

    notificationService = createNotificationService({
      mailService: mockMailer,
      config: { appUrl: 'http://localhost:5173' },
    });

    user1 = await createUser({
      email: 'notif_u1@example.com',
      preferences: { timezone: 'UTC', currency: 'INR' },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    sentEmails = [];
    await Notification.deleteMany({});
    await Transaction.deleteMany({});
    await RecurringRule.deleteMany({});
    await Category.deleteMany({});
    await Account.deleteMany({});
    await ActivityLog.deleteMany({});

    diningCategory = await Category.create({
      userId: user1._id,
      name: 'Dining',
      type: 'expense',
      icon: 'utensils',
      color: '#EF4444',
    });

    // Reset preferences to default
    await notificationService.updatePreferences(user1._id, {
      budget_threshold: { inApp: true, email: false },
      budget_exceeded: { inApp: true, email: true },
      upcoming_income: { inApp: true, email: false },
      upcoming_expense: { inApp: true, email: true },
      goal_completed: { inApp: true, email: true },
      unusual_spending: { inApp: true, email: true },
      monthly_summary: { inApp: true, email: true },
      announcement: { inApp: true, email: false },
    });
  });

  it('notifies user with in-app notification and email according to preferences', async () => {
    const res = await notificationService.notifyUser({
      userId: user1._id,
      type: 'budget_exceeded',
      title: 'Budget Exceeded!',
      message: 'Your overall budget has been exceeded.',
      data: { threshold: 100 },
    });

    expect(res).toBeDefined();
    expect(res.title).toBe('Budget Exceeded!');
    expect(res.read).toBe(false);

    // Verify saved to database
    const inDb = await Notification.findById(res.id);
    expect(inDb).not.toBeNull();
    expect(inDb.read).toBe(false);
    expect(inDb.emailSent).toBe(true);

    // Verify email was sent (budget_exceeded has email: true by default)
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('notif_u1@example.com');
    expect(sentEmails[0].subject).toContain('Budget Exceeded!');
  });

  it('respects inApp: false preference to suppress in-app document creation', async () => {
    // Disable inApp for announcement
    await notificationService.updatePreferences(user1._id, {
      announcement: { inApp: false, email: false },
    });

    const res = await notificationService.notifyUser({
      userId: user1._id,
      type: 'announcement',
      title: 'System Maintenance',
      message: 'Maintenance scheduled tonight.',
    });

    expect(res.delivered).toBe(true);
    const count = await Notification.countDocuments({ userId: user1._id });
    expect(count).toBe(0);
  });

  it('lists notifications with pagination and unreadCount', async () => {
    for (let i = 1; i <= 5; i += 1) {
      await notificationService.notifyUser({
        userId: user1._id,
        type: 'announcement',
        title: `Announcement ${i}`,
        message: `Message ${i}`,
      });
    }

    const result = await notificationService.listNotifications(user1._id, { limit: 3 });
    expect(result.notifications.length).toBe(3);
    expect(result.hasMore).toBe(true);
    expect(result.unreadCount).toBe(5);
    expect(result.nextCursor).toBeDefined();

    // Fetch next page
    const page2 = await notificationService.listNotifications(user1._id, {
      limit: 3,
      cursor: result.nextCursor,
    });
    expect(page2.notifications.length).toBe(2);
    expect(page2.hasMore).toBe(false);
  });

  it('marks single notification as read and logs activity', async () => {
    const notif = await notificationService.notifyUser({
      userId: user1._id,
      type: 'goal_completed',
      title: 'Goal Completed',
      message: 'Congrats on your goal!',
    });

    const read = await notificationService.markAsRead(user1._id, notif.id);
    expect(read.read).toBe(true);
    expect(read.readAt).toBeDefined();

    const unread = await notificationService.getUnreadCount(user1._id);
    expect(unread.unreadCount).toBe(0);

    const log = await ActivityLog.findOne({
      userId: user1._id,
      event: 'notification_marked_read',
    });
    expect(log).not.toBeNull();
  });

  it('marks all notifications as read in bulk', async () => {
    await notificationService.notifyUser({
      userId: user1._id,
      type: 'announcement',
      title: 'A1',
      message: 'M1',
    });
    await notificationService.notifyUser({
      userId: user1._id,
      type: 'announcement',
      title: 'A2',
      message: 'M2',
    });

    const bulk = await notificationService.markAllAsRead(user1._id);
    expect(bulk.markedCount).toBe(2);

    const unread = await notificationService.getUnreadCount(user1._id);
    expect(unread.unreadCount).toBe(0);
  });

  it('deletes single and all read notifications', async () => {
    const n1 = await notificationService.notifyUser({
      userId: user1._id,
      type: 'announcement',
      title: 'A1',
      message: 'M1',
    });
    const n2 = await notificationService.notifyUser({
      userId: user1._id,
      type: 'announcement',
      title: 'A2',
      message: 'M2',
    });

    await notificationService.markAsRead(user1._id, n1.id);

    // Delete single n2
    await notificationService.deleteNotification(user1._id, n2.id);
    expect(await Notification.findById(n2.id)).toBeNull();

    // Delete all read (removes n1)
    const delRead = await notificationService.deleteAllRead(user1._id);
    expect(delRead.deletedCount).toBe(1);
    expect(await Notification.findById(n1.id)).toBeNull();
  });

  it('detects and notifies unusual spending (>2x 90-day average with >= 5 prior expenses)', async () => {
    const account = await Account.create({
      userId: user1._id,
      name: 'Checking',
      type: 'Bank',
      openingBalance: 10000000,
    });

    const now = new Date();
    // Create 5 prior expenses of ₹1,000 (100,000 paise) in dining category within last 90 days
    for (let i = 1; i <= 5; i += 1) {
      const priorDate = new Date(now.getTime() - i * 5 * 24 * 60 * 60 * 1000);
      await Transaction.create({
        userId: user1._id,
        accountId: account._id,
        categoryId: diningCategory._id,
        type: 'expense',
        amount: 100000, // ₹1,000
        date: priorDate,
        description: `Dinner ${i}`,
      });
    }

    // 1. Normal expense: ₹1,500 (150,000 paise <= 2 * 1,000) -> Not unusual
    const normal = await notificationService.checkUnusualSpending({
      userId: user1._id,
      categoryId: diningCategory._id,
      amount: 150000,
      date: now,
      description: 'Business Lunch',
    });
    expect(normal).toBeNull();

    // 2. Unusual expense: ₹2,500 (250,000 paise > 2 * 1,000) -> Unusual!
    const unusual = await notificationService.checkUnusualSpending({
      userId: user1._id,
      categoryId: diningCategory._id,
      amount: 250000,
      date: now,
      description: 'Luxury Steak Dinner',
    });

    expect(unusual).not.toBeNull();
    expect(unusual.type).toBe('unusual_spending');
    expect(unusual.title).toBe('Unusual Spending Detected');
    expect(unusual.message).toContain('Luxury Steak Dinner');

    const notifInDb = await Notification.findById(unusual.id);
    expect(notifInDb).not.toBeNull();
    expect(notifInDb.data.average).toBe(100000);
    expect(notifInDb.data.priorCount).toBe(5);
  });

  it('checks and sends upcoming recurring reminders 1 day before occurrence', async () => {
    const account = await Account.create({
      userId: user1._id,
      name: 'Checking',
      type: 'Bank',
      openingBalance: 10000000,
    });

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(12, 0, 0, 0);

    await RecurringRule.create({
      userId: user1._id,
      accountId: account._id,
      categoryId: diningCategory._id,
      type: 'expense',
      amount: 50000,
      description: 'Gym Membership',
      frequency: 'monthly',
      startDate: new Date(),
      nextOccurrenceDate: tomorrow,
      status: 'active',
      originalStartDay: tomorrow.getDate(),
      timezone: 'UTC',
    });

    const result = await notificationService.checkUpcomingRecurringReminders();
    expect(result.remindersSent).toBe(1);

    const notif = await Notification.findOne({
      userId: user1._id,
      type: 'upcoming_expense',
    });
    expect(notif).not.toBeNull();
    expect(notif.title).toBe('Upcoming Bill Reminder');
    expect(notif.message).toContain('Gym Membership');

    // Run again: Idempotent check prevents duplicate reminder
    const rerun = await notificationService.checkUpcomingRecurringReminders();
    expect(rerun.remindersSent).toBe(0);
  });

  it('generates monthly summary notification with income and expense totals', async () => {
    const account = await Account.create({
      userId: user1._id,
      name: 'Checking',
      type: 'Bank',
      openingBalance: 10000000,
    });

    // Add an income and expense in target month (October 2026)
    await Transaction.create({
      userId: user1._id,
      accountId: account._id,
      type: 'income',
      amount: 5000000, // ₹50,000
      date: new Date(2026, 9, 15),
      description: 'Salary October',
    });

    await Transaction.create({
      userId: user1._id,
      accountId: account._id,
      categoryId: diningCategory._id,
      type: 'expense',
      amount: 2000000, // ₹20,000
      date: new Date(2026, 9, 20),
      description: 'Groceries October',
    });

    const summary = await notificationService.generateMonthlySummaryForUser(user1._id, {
      year: 2026,
      month: 9, // October
    });

    expect(summary).not.toBeNull();
    expect(summary.type).toBe('monthly_summary');
    expect(summary.title).toContain('October 2026');
    expect(summary.data.totalIncome).toBe(5000000);
    expect(summary.data.totalExpense).toBe(2000000);
    expect(summary.data.netSavings).toBe(3000000);
  });
});

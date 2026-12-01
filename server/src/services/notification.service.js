import mongoose from 'mongoose';
import {
  NOTIFICATION_TYPES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  isUnusualSpending,
} from '@finscope/shared/notifications';
import { formatPaise } from '@finscope/shared/money';
import { Notification, toPublicNotification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { Transaction } from '../models/Transaction.js';
import { RecurringRule } from '../models/RecurringRule.js';
import { Category } from '../models/Category.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { notificationEmail } from './emailTemplates.js';
import { AppError } from '../utils/AppError.js';

export function createNotificationService({ mailService, config = {}, logger = console } = {}) {
  const appUrl = config.appUrl || 'http://localhost:5173';

  async function logActivity({ userId, event, context = {}, details = {} }) {
    try {
      await ActivityLog.create({
        userId,
        event,
        ip: context.ip || null,
        userAgent: context.userAgent || null,
        details,
      });
    } catch (err) {
      logger.warn('Failed to record notification activity log', { error: err.message, event });
    }
  }

  return {
    /**
     * Dispatches a notification to a user via in-app and/or email based on their preferences.
     */
    async notifyUser({
      userId,
      type,
      title,
      message,
      data = null,
      forceEmail = false,
      actionUrl = null,
      actionLabel = null,
      context = {},
    }) {
      if (!NOTIFICATION_TYPES.includes(type)) {
        throw new AppError(400, 'INVALID_NOTIFICATION_TYPE', `Unknown notification type: ${type}`);
      }

      const user = await User.findById(userId).select('name email preferences');
      if (!user) return null;

      const userPrefs = user.preferences?.notificationPreferences?.[type] ||
        DEFAULT_NOTIFICATION_PREFERENCES[type] || { inApp: true, email: false };

      let notificationDoc = null;

      // 1. In-App Notification (default true unless explicitly disabled)
      if (userPrefs.inApp !== false) {
        notificationDoc = await Notification.create({
          userId,
          type,
          title,
          message,
          data,
          read: false,
        });

        await logActivity({
          userId,
          event: 'notification_created',
          context,
          details: { notificationId: notificationDoc._id, type },
        });
      }

      // 2. Email Notification
      const shouldEmail = (userPrefs.email === true || forceEmail === true) && mailService;
      if (shouldEmail && user.email) {
        try {
          const emailMessage = notificationEmail({
            name: user.name,
            title,
            message,
            appUrl,
            actionUrl,
            actionLabel,
          });

          await mailService.send({
            to: user.email,
            subject: emailMessage.subject,
            text: emailMessage.text,
            html: emailMessage.html,
          });

          if (notificationDoc) {
            notificationDoc.emailSent = true;
            notificationDoc.emailSentAt = new Date();
            await notificationDoc.save();
          }
        } catch (err) {
          logger.warn('Failed to send notification email', {
            userId,
            email: user.email,
            type,
            error: err.message,
          });
        }
      }

      return notificationDoc ? toPublicNotification(notificationDoc) : { delivered: true };
    },

    /**
     * Lists notifications for a user with optional filtering by read state or type.
     */
    async listNotifications(userId, { read, type, limit = 50, cursor = null } = {}) {
      const filter = { userId };

      if (read !== undefined) {
        filter.read = read === 'true' || read === true;
      }

      if (type && NOTIFICATION_TYPES.includes(type)) {
        filter.type = type;
      }

      if (cursor) {
        filter.createdAt = mongoose.trusted({ $lt: new Date(cursor) });
      }

      const parsedLimit = Math.min(Math.max(1, Number(limit) || 50), 100);

      const docs = await Notification.find(filter)
        .sort({ createdAt: -1 })
        .limit(parsedLimit + 1);

      const hasMore = docs.length > parsedLimit;
      const returnedDocs = hasMore ? docs.slice(0, parsedLimit) : docs;
      const nextCursor =
        hasMore && returnedDocs.length > 0
          ? returnedDocs[returnedDocs.length - 1].createdAt.toISOString()
          : null;

      const unreadCount = await Notification.countDocuments({ userId, read: false });

      return {
        notifications: returnedDocs.map(toPublicNotification),
        hasMore,
        nextCursor,
        unreadCount,
      };
    },

    /**
     * Returns total unread notifications count for badge display.
     */
    async getUnreadCount(userId) {
      const unreadCount = await Notification.countDocuments({ userId, read: false });
      return { unreadCount };
    },

    /**
     * Marks a single notification as read.
     */
    async markAsRead(userId, notificationId, context = {}) {
      if (!mongoose.Types.ObjectId.isValid(notificationId)) {
        throw new AppError(400, 'INVALID_NOTIFICATION_ID', 'Invalid notification id');
      }

      const doc = await Notification.findOneAndUpdate(
        { _id: notificationId, userId },
        { read: true, readAt: new Date() },
        { new: true },
      );

      if (!doc) {
        throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      }

      await logActivity({
        userId,
        event: 'notification_marked_read',
        context,
        details: { notificationId },
      });

      return toPublicNotification(doc);
    },

    /**
     * Marks all notifications as read for a user.
     */
    async markAllAsRead(userId, context = {}) {
      const result = await Notification.updateMany(
        { userId, read: false },
        { read: true, readAt: new Date() },
      );

      await logActivity({
        userId,
        event: 'notification_marked_read',
        context,
        details: { markAll: true, count: result.modifiedCount },
      });

      return { markedCount: result.modifiedCount };
    },

    /**
     * Deletes a single notification.
     */
    async deleteNotification(userId, notificationId, context = {}) {
      if (!mongoose.Types.ObjectId.isValid(notificationId)) {
        throw new AppError(400, 'INVALID_NOTIFICATION_ID', 'Invalid notification id');
      }

      const doc = await Notification.findOneAndDelete({ _id: notificationId, userId });
      if (!doc) {
        throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      }

      await logActivity({
        userId,
        event: 'notification_deleted',
        context,
        details: { notificationId },
      });

      return { deleted: true, id: notificationId };
    },

    /**
     * Deletes all read notifications for a user.
     */
    async deleteAllRead(userId, context = {}) {
      const result = await Notification.deleteMany({ userId, read: true });

      await logActivity({
        userId,
        event: 'notification_deleted',
        context,
        details: { deleteAllRead: true, count: result.deletedCount },
      });

      return { deletedCount: result.deletedCount };
    },

    /**
     * Gets user notification preferences.
     */
    async getPreferences(userId) {
      const user = await User.findById(userId).select('preferences.notificationPreferences');
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      const current = user.preferences?.notificationPreferences || {};
      const merged = { ...DEFAULT_NOTIFICATION_PREFERENCES };

      for (const t of NOTIFICATION_TYPES) {
        if (current[t]) {
          merged[t] = {
            inApp: Boolean(current[t].inApp),
            email: Boolean(current[t].email),
          };
        }
      }

      return { preferences: merged };
    },

    /**
     * Updates user notification preferences.
     */
    async updatePreferences(userId, updatedPreferences, context = {}) {
      const user = await User.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      }

      if (!user.preferences) {
        user.preferences = {};
      }

      const merged = {
        ...(user.preferences.notificationPreferences || DEFAULT_NOTIFICATION_PREFERENCES),
      };

      for (const [key, val] of Object.entries(updatedPreferences || {})) {
        if (NOTIFICATION_TYPES.includes(key) && typeof val === 'object' && val !== null) {
          merged[key] = {
            inApp: val.inApp !== undefined ? Boolean(val.inApp) : (merged[key]?.inApp ?? true),
            email: val.email !== undefined ? Boolean(val.email) : (merged[key]?.email ?? false),
          };
        }
      }

      user.preferences.notificationPreferences = merged;
      user.markModified('preferences');
      await user.save();

      await logActivity({
        userId,
        event: 'notification_preferences_updated',
        context,
        details: { updatedKeys: Object.keys(updatedPreferences) },
      });

      return { preferences: merged };
    },

    /**
     * SPEC Invariant: Checks for unusual spending on expense creation.
     * Criteria: expense > 2x the user's 90-day average in that category,
     * with at least 5 prior expenses there.
     */
    async checkUnusualSpending({ userId, categoryId, amount, date = new Date(), description }) {
      if (!categoryId || !amount || amount <= 0) return null;

      const targetDate = new Date(date);
      const ninetyDaysAgo = new Date(targetDate.getTime() - 90 * 24 * 60 * 60 * 1000);

      const priorExpenses = await Transaction.find({
        userId,
        categoryId,
        type: 'expense',
        date: mongoose.trusted({ $gte: ninetyDaysAgo, $lt: targetDate }),
      }).select('amount');

      const priorAmounts = priorExpenses.map((t) => t.amount);
      const evaluation = isUnusualSpending({
        amount,
        priorExpenseAmounts: priorAmounts,
        minCount: 5,
        multiplier: 2,
      });

      if (!evaluation.isUnusual) return null;

      const category = await Category.findById(categoryId).select('name');
      const categoryName = category ? category.name : 'Unknown Category';

      const user = await User.findById(userId).select('preferences.currency');
      const currency = user?.preferences?.currency || 'INR';

      const formattedAmount = formatPaise(amount, currency);
      const formattedAvg = formatPaise(evaluation.average, currency);

      return this.notifyUser({
        userId,
        type: 'unusual_spending',
        title: 'Unusual Spending Detected',
        message: `An expense of ${formattedAmount} for "${description || categoryName}" is more than double your 90-day average (${formattedAvg}) in ${categoryName}.`,
        data: {
          categoryId,
          categoryName,
          amount,
          average: evaluation.average,
          priorCount: evaluation.priorCount,
        },
        actionUrl: '/app/transactions',
        actionLabel: 'View Transactions',
      });
    },

    /**
     * Checks active recurring rules for occurrences due tomorrow (1 day before occurrence).
     * Dispatches upcoming_income or upcoming_expense reminder.
     */
    async checkUpcomingRecurringReminders() {
      const now = new Date();
      const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const tomorrowEnd = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        23,
        59,
        59,
        999,
      );

      const dueRules = await RecurringRule.find({
        status: 'active',
        nextOccurrenceDate: mongoose.trusted({
          $gte: tomorrowStart,
          $lte: tomorrowEnd,
        }),
      });

      let remindersSent = 0;

      for (const rule of dueRules) {
        const type = rule.type === 'income' ? 'upcoming_income' : 'upcoming_expense';
        const occurrenceDateStr = rule.nextOccurrenceDate.toISOString().split('T')[0];

        // Idempotency check: don't send duplicate reminders for the same rule & date
        const existing = await Notification.findOne({
          userId: rule.userId,
          type,
          'data.ruleId': rule._id,
          'data.occurrenceDate': occurrenceDateStr,
        });

        if (existing) continue;

        const user = await User.findById(rule.userId).select('preferences.currency');
        const currency = user?.preferences?.currency || 'INR';
        const formattedAmount = formatPaise(rule.amount, currency);

        const title =
          type === 'upcoming_income' ? 'Upcoming Income Reminder' : 'Upcoming Bill Reminder';
        const message = `Reminder: "${rule.description}" for ${formattedAmount} is scheduled for tomorrow (${occurrenceDateStr}).`;

        await this.notifyUser({
          userId: rule.userId,
          type,
          title,
          message,
          data: {
            ruleId: rule._id,
            occurrenceDate: occurrenceDateStr,
            amount: rule.amount,
            type: rule.type,
          },
          actionUrl: '/app/recurring',
          actionLabel: 'View Recurring Rules',
        });

        remindersSent += 1;
      }

      return { remindersSent };
    },

    /**
     * Generates a monthly summary notification for a user.
     * Evaluates prior month transactions and budget performance.
     */
    async generateMonthlySummaryForUser(userId, { year, month } = {}) {
      const now = new Date();
      let targetYear = year;
      let targetMonth = month;

      if (!targetYear || targetMonth === undefined) {
        // Default: previous month
        targetYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
        targetMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      }

      const periodStart = new Date(targetYear, targetMonth, 1);
      const periodEnd = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);
      const periodKey = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;

      // Check if already sent
      const existing = await Notification.findOne({
        userId,
        type: 'monthly_summary',
        'data.periodKey': periodKey,
      });

      if (existing) return null;

      // Aggregate transactions for the period
      const [incomeResult, expenseResult] = await Promise.all([
        Transaction.aggregate([
          {
            $match: {
              userId: new mongoose.Types.ObjectId(userId),
              type: 'income',
              date: { $gte: periodStart, $lte: periodEnd },
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
        Transaction.aggregate([
          {
            $match: {
              userId: new mongoose.Types.ObjectId(userId),
              type: 'expense',
              date: { $gte: periodStart, $lte: periodEnd },
            },
          },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ]),
      ]);

      const totalIncome = incomeResult[0]?.total || 0;
      const totalExpense = expenseResult[0]?.total || 0;
      const netSavings = totalIncome - totalExpense;

      const user = await User.findById(userId).select('preferences.currency');
      const currency = user?.preferences?.currency || 'INR';

      const monthName = periodStart.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      const formattedIncome = formatPaise(totalIncome, currency);
      const formattedExpense = formatPaise(totalExpense, currency);
      const formattedNet = formatPaise(Math.abs(netSavings), currency);
      const savingsSign = netSavings >= 0 ? 'Saved' : 'Overspent by';

      const title = `Monthly Financial Summary: ${monthName}`;
      const message = `In ${monthName}, you received ${formattedIncome} in income and spent ${formattedExpense}. ${savingsSign} ${formattedNet}.`;

      return this.notifyUser({
        userId,
        type: 'monthly_summary',
        title,
        message,
        data: {
          periodKey,
          totalIncome,
          totalExpense,
          netSavings,
        },
        actionUrl: '/app/dashboard',
        actionLabel: 'View Dashboard',
      });
    },

    /**
     * Batch job: runs on day 1 of month for all active users.
     */
    async generateMonthlySummaries() {
      const users = await User.find({ status: 'active' }).select('_id');
      let count = 0;

      for (const u of users) {
        try {
          const res = await this.generateMonthlySummaryForUser(u._id);
          if (res) count += 1;
        } catch (err) {
          logger.warn('Failed monthly summary for user', { userId: u._id, error: err.message });
        }
      }

      return { summariesGenerated: count };
    },
  };
}

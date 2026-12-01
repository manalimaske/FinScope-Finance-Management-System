import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createNotificationController({ notificationService }) {
  return {
    async list(req, res) {
      const data = await notificationService.listNotifications(req.auth.userId, req.query);
      sendSuccess(res, data);
    },

    async getUnreadCount(req, res) {
      const data = await notificationService.getUnreadCount(req.auth.userId);
      sendSuccess(res, data);
    },

    async markAsRead(req, res) {
      const notification = await notificationService.markAsRead(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, { notification });
    },

    async markAllAsRead(req, res) {
      const data = await notificationService.markAllAsRead(req.auth.userId, requestContext(req));
      sendSuccess(res, data);
    },

    async delete(req, res) {
      const data = await notificationService.deleteNotification(
        req.auth.userId,
        req.params.id,
        requestContext(req),
      );
      sendSuccess(res, data);
    },

    async deleteAllRead(req, res) {
      const data = await notificationService.deleteAllRead(req.auth.userId, requestContext(req));
      sendSuccess(res, data);
    },

    async getPreferences(req, res) {
      const data = await notificationService.getPreferences(req.auth.userId);
      sendSuccess(res, data);
    },

    async updatePreferences(req, res) {
      const data = await notificationService.updatePreferences(
        req.auth.userId,
        req.body,
        requestContext(req),
      );
      sendSuccess(res, data);
    },

    async testReminders(req, res) {
      const data = await notificationService.checkUpcomingRecurringReminders();
      sendSuccess(res, data);
    },

    async testMonthlySummary(req, res) {
      const data = await notificationService.generateMonthlySummaryForUser(
        req.auth.userId,
        req.body,
      );
      sendSuccess(res, { summary: data });
    },
  };
}

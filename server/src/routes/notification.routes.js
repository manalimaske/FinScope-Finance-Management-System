import { Router } from 'express';
import { z } from 'zod';
import { createNotificationController } from '../controllers/notification.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { validate } from '../middleware/validate.js';
import {
  objectIdSchema,
  notificationQuerySchema,
  updateNotificationPreferencesSchema,
} from '../validators/notification.js';

export function createNotificationRouter({ notificationService, requireAuth }) {
  const router = Router();
  const controller = createNotificationController({ notificationService });
  const handle = (name) => asyncHandler(controller[name]);

  router.use(requireAuth);

  // Unread count
  router.get('/unread-count', handle('getUnreadCount'));

  // Notification preferences
  router.get('/preferences', handle('getPreferences'));
  router.put(
    '/preferences',
    validate({ body: updateNotificationPreferencesSchema }),
    handle('updatePreferences'),
  );

  // Bulk actions
  router.post('/read-all', handle('markAllAsRead'));
  router.delete('/read', handle('deleteAllRead'));

  // Testing / on-demand triggers
  router.post('/test-reminders', handle('testReminders'));
  router.post('/test-monthly-summary', handle('testMonthlySummary'));

  // List notifications
  router.get('/', validate({ query: notificationQuerySchema }), handle('list'));

  // Single notification actions
  router.patch(
    '/:id/read',
    validate({ params: z.object({ id: objectIdSchema }) }),
    handle('markAsRead'),
  );
  router.delete('/:id', validate({ params: z.object({ id: objectIdSchema }) }), handle('delete'));

  return router;
}

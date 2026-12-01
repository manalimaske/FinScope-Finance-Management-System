import { Router } from 'express';
import { createAdminController } from '../controllers/admin.controller.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminLogsQuerySchema,
  adminTicketsQuerySchema,
  adminUsersQuerySchema,
  announcementSchema,
  createTicketSchema,
  deactivateUserSchema,
  defaultCategorySchema,
  replyTicketSchema,
  updateAnnouncementSchema,
  updateDefaultCategorySchema,
  updateTicketStatusSchema,
} from '../validators/admin.js';

export function createAdminRouter({ adminService, requireAuth }) {
  const router = Router();
  const controller = createAdminController({ adminService });
  const handle = (name) => asyncHandler(controller[name]);

  // All /api/admin routes require a logged-in admin
  router.use(requireAuth);
  router.use(requireRole('admin'));

  // Dashboard
  router.get('/dashboard', handle('getDashboardMetrics'));

  // Users
  router.get('/users', validate({ query: adminUsersQuerySchema }), handle('listUsers'));
  router.post(
    '/users/:id/deactivate',
    validate({ body: deactivateUserSchema }),
    handle('deactivateUser'),
  );
  router.post('/users/:id/reactivate', handle('reactivateUser'));

  // Default Categories
  router.get('/categories', handle('listDefaultCategories'));
  router.post(
    '/categories',
    validate({ body: defaultCategorySchema }),
    handle('createDefaultCategory'),
  );
  router.put(
    '/categories/:id',
    validate({ body: updateDefaultCategorySchema }),
    handle('updateDefaultCategory'),
  );
  router.patch('/categories/:id/archive', handle('archiveDefaultCategory'));

  // Announcements
  router.get('/announcements', handle('listAnnouncements'));
  router.post(
    '/announcements',
    validate({ body: announcementSchema }),
    handle('createAnnouncement'),
  );
  router.put(
    '/announcements/:id',
    validate({ body: updateAnnouncementSchema }),
    handle('updateAnnouncement'),
  );
  router.post('/announcements/:id/publish', handle('publishAnnouncement'));
  router.post('/announcements/:id/unpublish', handle('unpublishAnnouncement'));
  router.delete('/announcements/:id', handle('deleteAnnouncement'));

  // Support Tickets
  router.get('/tickets', validate({ query: adminTicketsQuerySchema }), handle('listTickets'));
  router.get('/tickets/:id', handle('getTicket'));
  router.post('/tickets/:id/reply', validate({ body: replyTicketSchema }), handle('replyTicket'));
  router.patch(
    '/tickets/:id/status',
    validate({ body: updateTicketStatusSchema }),
    handle('updateTicketStatus'),
  );

  // Logs
  router.get('/logs', validate({ query: adminLogsQuerySchema }), handle('getLogs'));

  // System Health
  router.get('/system/health', handle('getSystemHealth'));

  return router;
}

/**
 * Public and authenticated announcements routes (e.g. GET /api/announcements/active).
 */
export function createAnnouncementRouter({ adminService }) {
  const router = Router();
  const controller = createAdminController({ adminService });
  const handle = (name) => asyncHandler(controller[name]);

  router.get('/active', handle('getActiveAnnouncements'));

  return router;
}

/**
 * Public and authenticated tickets routes (e.g. POST /api/tickets for contact form).
 */
export function createTicketRouter({ adminService, optionalAuth, ticketRateLimit } = {}) {
  const router = Router();
  const controller = createAdminController({ adminService });
  const handle = (name) => asyncHandler(controller[name]);

  if (optionalAuth) router.use(optionalAuth);
  if (ticketRateLimit) router.use(ticketRateLimit);

  router.post('/', validate({ body: createTicketSchema }), handle('createTicket'));

  return router;
}

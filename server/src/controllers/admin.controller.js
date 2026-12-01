import { requestContext } from '../utils/requestContext.js';
import { sendSuccess } from '../utils/response.js';

export function createAdminController({ adminService }) {
  return {
    async getDashboardMetrics(_req, res) {
      const data = await adminService.getDashboardMetrics();
      sendSuccess(res, data);
    },

    async listUsers(req, res) {
      const data = await adminService.listUsers(req.validatedQuery || req.query);
      sendSuccess(res, data);
    },

    async deactivateUser(req, res) {
      const { id } = req.params;
      const { reason } = req.validatedBody || req.body;
      const user = await adminService.deactivateUser(
        req.auth.userId,
        id,
        reason,
        requestContext(req),
      );
      sendSuccess(res, { user });
    },

    async reactivateUser(req, res) {
      const { id } = req.params;
      const user = await adminService.reactivateUser(req.auth.userId, id, requestContext(req));
      sendSuccess(res, { user });
    },

    // Categories
    async listDefaultCategories(_req, res) {
      const categories = await adminService.listDefaultCategories();
      sendSuccess(res, { categories });
    },

    async createDefaultCategory(req, res) {
      const category = await adminService.createDefaultCategory(
        req.auth.userId,
        req.validatedBody || req.body,
        requestContext(req),
      );
      sendSuccess(res, { category }, 201);
    },

    async updateDefaultCategory(req, res) {
      const { id } = req.params;
      const category = await adminService.updateDefaultCategory(
        req.auth.userId,
        id,
        req.validatedBody || req.body,
        requestContext(req),
      );
      sendSuccess(res, { category });
    },

    async archiveDefaultCategory(req, res) {
      const { id } = req.params;
      const { archive = true } = req.body || {};
      const category = await adminService.archiveDefaultCategory(
        req.auth.userId,
        id,
        archive,
        requestContext(req),
      );
      sendSuccess(res, { category });
    },

    // Announcements
    async listAnnouncements(_req, res) {
      const announcements = await adminService.listAnnouncements();
      sendSuccess(res, { announcements });
    },

    async getActiveAnnouncements(_req, res) {
      const announcements = await adminService.getActiveAnnouncements();
      sendSuccess(res, { announcements });
    },

    async createAnnouncement(req, res) {
      const announcement = await adminService.createAnnouncement(
        req.auth.userId,
        req.validatedBody || req.body,
        requestContext(req),
      );
      sendSuccess(res, { announcement }, 201);
    },

    async updateAnnouncement(req, res) {
      const { id } = req.params;
      const announcement = await adminService.updateAnnouncement(
        req.auth.userId,
        id,
        req.validatedBody || req.body,
        requestContext(req),
      );
      sendSuccess(res, { announcement });
    },

    async publishAnnouncement(req, res) {
      const { id } = req.params;
      const announcement = await adminService.publishAnnouncement(
        req.auth.userId,
        id,
        requestContext(req),
      );
      sendSuccess(res, { announcement });
    },

    async unpublishAnnouncement(req, res) {
      const { id } = req.params;
      const announcement = await adminService.unpublishAnnouncement(
        req.auth.userId,
        id,
        requestContext(req),
      );
      sendSuccess(res, { announcement });
    },

    async deleteAnnouncement(req, res) {
      const { id } = req.params;
      const result = await adminService.deleteAnnouncement(
        req.auth.userId,
        id,
        requestContext(req),
      );
      sendSuccess(res, result);
    },

    // Tickets
    async createTicket(req, res) {
      const ticket = await adminService.createTicket({
        userId: req.auth?.userId || null,
        ...(req.validatedBody || req.body),
      });
      sendSuccess(res, { ticket }, 201);
    },

    async listTickets(req, res) {
      const data = await adminService.listTickets(req.validatedQuery || req.query);
      sendSuccess(res, data);
    },

    async getTicket(req, res) {
      const { id } = req.params;
      const ticket = await adminService.getTicketById(id);
      sendSuccess(res, { ticket });
    },

    async replyTicket(req, res) {
      const { id } = req.params;
      const ticket = await adminService.replyTicket(
        req.auth.userId,
        id,
        req.validatedBody || req.body,
        requestContext(req),
      );
      sendSuccess(res, { ticket });
    },

    async updateTicketStatus(req, res) {
      const { id } = req.params;
      const { status } = req.validatedBody || req.body;
      const ticket = await adminService.updateTicketStatus(
        req.auth.userId,
        id,
        status,
        requestContext(req),
      );
      sendSuccess(res, { ticket });
    },

    // Logs
    async getLogs(req, res) {
      const data = await adminService.getLogs(req.validatedQuery || req.query);
      sendSuccess(res, data);
    },

    // System Health
    async getSystemHealth(_req, res) {
      const health = await adminService.getSystemHealth();
      sendSuccess(res, health);
    },
  };
}

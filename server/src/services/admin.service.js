import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { DefaultCategory } from '../models/DefaultCategory.js';
import { Announcement } from '../models/Announcement.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from './activity.service.js';
import { cronTracker } from '../utils/cronTracker.js';
import { getDbStatus } from '../config/db.js';

export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createAdminService({ sessions, notifications, mailer } = {}) {
  return {
    /**
     * Dashboard KPI counts and registration stats.
     * STRICT FINANCIAL PRIVACY: Never touches Transaction, Account, Budget, or Goal models.
     */
    async getDashboardMetrics() {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const yearStart = new Date(now.getFullYear(), 0, 1);

      const [
        totalUsers,
        activeUsers,
        deactivatedUsers,
        regsToday,
        regsWeek,
        regsMonth,
        regsYear,
        openTickets,
        inProgressTickets,
        closedTickets,
        publishedAnnouncements,
      ] = await Promise.all([
        User.countDocuments({ role: 'user' }),
        User.countDocuments({ role: 'user', status: 'active' }),
        User.countDocuments({ role: 'user', status: 'deactivated' }),
        User.countDocuments({ role: 'user', createdAt: mongoose.trusted({ $gte: todayStart }) }),
        User.countDocuments({ role: 'user', createdAt: mongoose.trusted({ $gte: weekStart }) }),
        User.countDocuments({ role: 'user', createdAt: mongoose.trusted({ $gte: monthStart }) }),
        User.countDocuments({ role: 'user', createdAt: mongoose.trusted({ $gte: yearStart }) }),
        SupportTicket.countDocuments({ status: 'open' }),
        SupportTicket.countDocuments({ status: 'in_progress' }),
        SupportTicket.countDocuments({ status: 'closed' }),
        Announcement.countDocuments({ isPublished: true }),
      ]);

      return {
        users: {
          total: totalUsers,
          active: activeUsers,
          deactivated: deactivatedUsers,
          registrations: {
            today: regsToday,
            this_week: regsWeek,
            this_month: regsMonth,
            this_year: regsYear,
            all_time: totalUsers,
          },
        },
        tickets: {
          open: openTickets,
          in_progress: inProgressTickets,
          closed: closedTickets,
          total: openTickets + inProgressTickets + closedTickets,
        },
        announcements: {
          published: publishedAnnouncements,
        },
      };
    },

    /**
     * List users with search, status filtering, and pagination.
     * STRICT FINANCIAL PRIVACY: Only identity, role, and status fields returned.
     */
    async listUsers({ search = '', status = 'all', page = 1, limit = 20 }) {
      const query = { role: 'user' };

      if (status && status !== 'all') {
        query.status = status;
      }

      if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        query.$or = [{ name: regex }, { email: regex }];
      }

      const skip = (page - 1) * limit;
      const [users, total] = await Promise.all([
        User.find(query)
          .select(
            '_id name email role status deactivationReason deactivatedAt deactivatedBy createdAt lastLoginAt setupCompleted',
          )
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments(query),
      ]);

      return {
        users: users.map((u) => ({
          id: String(u._id),
          name: u.name,
          email: u.email,
          role: u.role,
          status: u.status,
          deactivationReason: u.deactivationReason,
          deactivatedAt: u.deactivatedAt,
          deactivatedBy: u.deactivatedBy,
          setupCompleted: Boolean(u.setupCompleted),
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      };
    },

    /**
     * Deactivate a user with a mandatory reason.
     * INVARIANT: Admin cannot deactivate self.
     * INVARIANT: Immediately revokes all active sessions for the user.
     */
    async deactivateUser(adminUserId, targetUserId, reason, meta = {}) {
      if (String(adminUserId) === String(targetUserId)) {
        throw new AppError(
          400,
          'CANNOT_DEACTIVATE_SELF',
          'Administrators cannot deactivate their own account.',
        );
      }

      if (!mongoose.isValidObjectId(targetUserId)) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const target = await User.findById(targetUserId);
      if (!target) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      target.status = 'deactivated';
      target.deactivatedBy = 'admin';
      target.deactivationReason = reason;
      target.deactivatedAt = new Date();
      await target.save();

      // Immediately invalidate all sessions and tokens
      if (sessions?.revokeUser) {
        await sessions.revokeUser(targetUserId);
      }

      await logActivity({
        userId: adminUserId,
        event: 'admin_user_deactivated',
        details: { targetUserId: String(targetUserId), targetEmail: target.email, reason },
        ...meta,
      });

      return {
        id: String(target._id),
        name: target.name,
        email: target.email,
        status: target.status,
        deactivationReason: target.deactivationReason,
        deactivatedAt: target.deactivatedAt,
      };
    },

    /**
     * Reactivate a deactivated user account.
     */
    async reactivateUser(adminUserId, targetUserId, meta = {}) {
      if (!mongoose.isValidObjectId(targetUserId)) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const target = await User.findById(targetUserId);
      if (!target) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      target.status = 'active';
      target.deactivatedBy = null;
      target.deactivationReason = null;
      target.deactivatedAt = null;
      await target.save();

      await logActivity({
        userId: adminUserId,
        event: 'admin_user_reactivated',
        details: { targetUserId: String(targetUserId), targetEmail: target.email },
        ...meta,
      });

      return {
        id: String(target._id),
        name: target.name,
        email: target.email,
        status: target.status,
      };
    },

    // ==========================================
    // DEFAULT CATEGORIES
    // ==========================================
    async listDefaultCategories() {
      const categories = await DefaultCategory.find().sort({ type: 1, name: 1 }).lean();
      return categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        type: c.type,
        icon: c.icon,
        color: c.color,
        isArchived: Boolean(c.isArchived),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));
    },

    async createDefaultCategory(adminUserId, { name, type, icon, color }, meta = {}) {
      const existing = await DefaultCategory.findOne({
        type,
        name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i'),
      });
      if (existing) {
        throw new AppError(
          409,
          'CATEGORY_ALREADY_EXISTS',
          'A default category with this name already exists for this type.',
        );
      }

      const created = await DefaultCategory.create({
        name: name.trim(),
        type,
        icon: icon.trim(),
        color: color.trim(),
        isArchived: false,
      });

      await logActivity({
        userId: adminUserId,
        event: 'admin_category_created',
        details: { categoryId: String(created._id), name: created.name, type: created.type },
        ...meta,
      });

      return {
        id: String(created._id),
        name: created.name,
        type: created.type,
        icon: created.icon,
        color: created.color,
        isArchived: created.isArchived,
      };
    },

    async updateDefaultCategory(adminUserId, id, updates, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Default category not found.');
      }

      const category = await DefaultCategory.findById(id);
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Default category not found.');
      }

      if (updates.name && updates.name.trim() !== category.name) {
        const existing = await DefaultCategory.findOne({
          _id: mongoose.trusted({ $ne: id }),
          type: updates.type || category.type,
          name: new RegExp(`^${escapeRegex(updates.name.trim())}$`, 'i'),
        });
        if (existing) {
          throw new AppError(
            409,
            'CATEGORY_ALREADY_EXISTS',
            'A default category with this name already exists for this type.',
          );
        }
        category.name = updates.name.trim();
      }

      if (updates.icon) category.icon = updates.icon.trim();
      if (updates.color) category.color = updates.color.trim();
      if (updates.type) category.type = updates.type;

      await category.save();

      await logActivity({
        userId: adminUserId,
        event: 'admin_category_updated',
        details: { categoryId: String(category._id), name: category.name },
        ...meta,
      });

      return {
        id: String(category._id),
        name: category.name,
        type: category.type,
        icon: category.icon,
        color: category.color,
        isArchived: category.isArchived,
      };
    },

    async archiveDefaultCategory(adminUserId, id, archive = true, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Default category not found.');
      }

      const category = await DefaultCategory.findById(id);
      if (!category) {
        throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Default category not found.');
      }

      category.isArchived = Boolean(archive);
      await category.save();

      await logActivity({
        userId: adminUserId,
        event: archive ? 'admin_category_archived' : 'admin_category_unarchived',
        details: { categoryId: String(category._id), name: category.name },
        ...meta,
      });

      return {
        id: String(category._id),
        name: category.name,
        isArchived: category.isArchived,
      };
    },

    // ==========================================
    // ANNOUNCEMENTS
    // ==========================================
    async listAnnouncements() {
      const announcements = await Announcement.find()
        .populate('adminId', 'name email')
        .sort({ createdAt: -1 })
        .lean();

      return announcements.map((a) => ({
        id: String(a._id),
        title: a.title,
        message: a.message,
        type: a.type,
        targetAudience: a.targetAudience,
        isPublished: Boolean(a.isPublished),
        publishedAt: a.publishedAt,
        expiresAt: a.expiresAt,
        createdBy: a.adminId ? { id: String(a.adminId._id), name: a.adminId.name } : null,
        createdAt: a.createdAt,
      }));
    },

    async getActiveAnnouncements() {
      const now = new Date();
      const announcements = await Announcement.find({
        isPublished: true,
        $or: [{ expiresAt: null }, { expiresAt: mongoose.trusted({ $gt: now }) }],
      })
        .sort({ publishedAt: -1 })
        .lean();

      return announcements.map((a) => ({
        id: String(a._id),
        title: a.title,
        message: a.message,
        type: a.type,
        publishedAt: a.publishedAt,
        expiresAt: a.expiresAt,
      }));
    },

    async createAnnouncement(
      adminUserId,
      { title, message, type = 'info', targetAudience = 'all', expiresAt = null },
      meta = {},
    ) {
      const announcement = await Announcement.create({
        title: title.trim(),
        message: message.trim(),
        type,
        targetAudience,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        adminId: adminUserId,
        isPublished: false,
      });

      await logActivity({
        userId: adminUserId,
        event: 'admin_announcement_created',
        details: { announcementId: String(announcement._id), title: announcement.title },
        ...meta,
      });

      return {
        id: String(announcement._id),
        title: announcement.title,
        message: announcement.message,
        type: announcement.type,
        targetAudience: announcement.targetAudience,
        isPublished: announcement.isPublished,
        expiresAt: announcement.expiresAt,
      };
    },

    async updateAnnouncement(adminUserId, id, updates, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      const announcement = await Announcement.findById(id);
      if (!announcement) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      if (updates.title) announcement.title = updates.title.trim();
      if (updates.message) announcement.message = updates.message.trim();
      if (updates.type) announcement.type = updates.type;
      if (updates.targetAudience) announcement.targetAudience = updates.targetAudience;
      if (updates.expiresAt !== undefined) {
        announcement.expiresAt = updates.expiresAt ? new Date(updates.expiresAt) : null;
      }

      await announcement.save();

      await logActivity({
        userId: adminUserId,
        event: 'admin_announcement_updated',
        details: { announcementId: String(announcement._id), title: announcement.title },
        ...meta,
      });

      return {
        id: String(announcement._id),
        title: announcement.title,
        message: announcement.message,
        type: announcement.type,
        targetAudience: announcement.targetAudience,
        isPublished: announcement.isPublished,
        expiresAt: announcement.expiresAt,
      };
    },

    async publishAnnouncement(adminUserId, id, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      const announcement = await Announcement.findById(id);
      if (!announcement) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      announcement.isPublished = true;
      announcement.publishedAt = new Date();
      await announcement.save();

      // Dispatch notifications to target users
      if (notifications?.notifyUser) {
        const userQuery = { role: 'user' };
        if (announcement.targetAudience === 'active') {
          userQuery.status = 'active';
        }
        const eligibleUsers = await User.find(userQuery).select('_id').lean();
        for (const u of eligibleUsers) {
          notifications
            .notifyUser(u._id, {
              type: 'announcement',
              title: announcement.title,
              message: announcement.message,
              data: { announcementId: String(announcement._id), type: announcement.type },
            })
            .catch(() => {});
        }
      }

      await logActivity({
        userId: adminUserId,
        event: 'admin_announcement_published',
        details: { announcementId: String(announcement._id), title: announcement.title },
        ...meta,
      });

      return {
        id: String(announcement._id),
        isPublished: true,
        publishedAt: announcement.publishedAt,
      };
    },

    async unpublishAnnouncement(adminUserId, id, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      const announcement = await Announcement.findById(id);
      if (!announcement) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      announcement.isPublished = false;
      await announcement.save();

      await logActivity({
        userId: adminUserId,
        event: 'admin_announcement_unpublished',
        details: { announcementId: String(announcement._id), title: announcement.title },
        ...meta,
      });

      return {
        id: String(announcement._id),
        isPublished: false,
      };
    },

    async deleteAnnouncement(adminUserId, id, meta = {}) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      const announcement = await Announcement.findById(id);
      if (!announcement) {
        throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
      }

      await announcement.deleteOne();

      await logActivity({
        userId: adminUserId,
        event: 'admin_announcement_deleted',
        details: { announcementId: String(id), title: announcement.title },
        ...meta,
      });

      return { success: true };
    },

    // ==========================================
    // SUPPORT TICKETS
    // ==========================================
    async createTicket({
      userId = null,
      name,
      email,
      subject,
      category = 'general',
      priority = 'normal',
      message,
    }) {
      const ticketNumber = `TCK-${Date.now().toString().slice(-6)}-${Math.floor(
        Math.random() * 900 + 100,
      )}`;

      const ticket = await SupportTicket.create({
        ticketNumber,
        userId:
          userId && mongoose.isValidObjectId(userId) ? new mongoose.Types.ObjectId(userId) : null,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        subject: subject.trim(),
        category,
        priority,
        status: 'open',
        messages: [
          {
            senderRole: 'user',
            senderId:
              userId && mongoose.isValidObjectId(userId)
                ? new mongoose.Types.ObjectId(userId)
                : null,
            senderName: name.trim(),
            message: message.trim(),
            createdAt: new Date(),
          },
        ],
      });

      return {
        id: String(ticket._id),
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        status: ticket.status,
        createdAt: ticket.createdAt,
      };
    },

    async listTickets({
      status = 'all',
      priority = 'all',
      category = 'all',
      search = '',
      page = 1,
      limit = 20,
    }) {
      const query = {};

      if (status && status !== 'all') query.status = status;
      if (priority && priority !== 'all') query.priority = priority;
      if (category && category !== 'all') query.category = category;

      if (search && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        query.$or = [
          { ticketNumber: regex },
          { subject: regex },
          { name: regex },
          { email: regex },
        ];
      }

      const skip = (page - 1) * limit;
      const [tickets, total] = await Promise.all([
        SupportTicket.find(query)
          .populate('assignedTo', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        SupportTicket.countDocuments(query),
      ]);

      return {
        tickets: tickets.map((t) => ({
          id: String(t._id),
          ticketNumber: t.ticketNumber,
          name: t.name,
          email: t.email,
          subject: t.subject,
          category: t.category,
          priority: t.priority,
          status: t.status,
          messageCount: t.messages?.length || 0,
          assignedTo: t.assignedTo
            ? { id: String(t.assignedTo._id), name: t.assignedTo.name }
            : null,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      };
    },

    async getTicketById(id) {
      if (!mongoose.isValidObjectId(id)) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      const ticket = await SupportTicket.findById(id)
        .populate('assignedTo', 'name email')
        .populate('userId', 'name email')
        .lean();

      if (!ticket) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      return {
        id: String(ticket._id),
        ticketNumber: ticket.ticketNumber,
        name: ticket.name,
        email: ticket.email,
        subject: ticket.subject,
        category: ticket.category,
        priority: ticket.priority,
        status: ticket.status,
        user: ticket.userId ? { id: String(ticket.userId._id), name: ticket.userId.name } : null,
        assignedTo: ticket.assignedTo
          ? { id: String(ticket.assignedTo._id), name: ticket.assignedTo.name }
          : null,
        messages: (ticket.messages || []).map((m) => ({
          id: String(m._id),
          senderRole: m.senderRole,
          senderName: m.senderName,
          senderId: m.senderId ? String(m.senderId) : null,
          message: m.message,
          createdAt: m.createdAt,
        })),
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
      };
    },

    async replyTicket(adminUserId, ticketId, { message, status }, meta = {}) {
      if (!mongoose.isValidObjectId(ticketId)) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      const ticket = await SupportTicket.findById(ticketId);
      if (!ticket) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      const adminUser = await User.findById(adminUserId).select('name');
      const senderName = adminUser ? adminUser.name : 'Support Agent';

      ticket.messages.push({
        senderRole: 'admin',
        senderId: adminUserId,
        senderName,
        message: message.trim(),
        createdAt: new Date(),
      });

      if (status) {
        ticket.status = status;
      } else if (ticket.status === 'open') {
        ticket.status = 'in_progress';
      }

      await ticket.save();

      // Optionally send email notification to ticket submitter
      if (mailer?.sendMail) {
        mailer
          .sendMail({
            to: ticket.email,
            subject: `Update on ticket [${ticket.ticketNumber}]: ${ticket.subject}`,
            text: `Hello ${ticket.name},\n\nAn update was posted to your ticket [${ticket.ticketNumber}]:\n\n${message.trim()}\n\nStatus: ${ticket.status}\n\nFinScope Support Team`,
          })
          .catch(() => {});
      }

      await logActivity({
        userId: adminUserId,
        event: 'admin_ticket_replied',
        details: {
          ticketId: String(ticket._id),
          ticketNumber: ticket.ticketNumber,
          status: ticket.status,
        },
        ...meta,
      });

      return {
        id: String(ticket._id),
        status: ticket.status,
        messages: ticket.messages,
      };
    },

    async updateTicketStatus(adminUserId, ticketId, status, meta = {}) {
      if (!mongoose.isValidObjectId(ticketId)) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      const ticket = await SupportTicket.findById(ticketId);
      if (!ticket) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Support ticket not found.');
      }

      ticket.status = status;
      await ticket.save();

      await logActivity({
        userId: adminUserId,
        event: 'admin_ticket_status_changed',
        details: { ticketId: String(ticket._id), ticketNumber: ticket.ticketNumber, status },
        ...meta,
      });

      return {
        id: String(ticket._id),
        status: ticket.status,
      };
    },

    // ==========================================
    // ACTIVITY & ERROR LOGS
    // ==========================================
    async getLogs({ startDate, endDate, event, userId, page = 1, limit = 50 }) {
      const query = {};

      if (startDate || endDate) {
        const dateFilter = {};
        if (startDate) dateFilter.$gte = new Date(startDate);
        if (endDate) dateFilter.$lte = new Date(endDate);
        query.createdAt = mongoose.trusted(dateFilter);
      }

      if (event && event !== 'all') {
        query.event = event;
      }

      if (userId) {
        if (mongoose.isValidObjectId(userId)) {
          query.userId = new mongoose.Types.ObjectId(userId);
        }
      }

      const skip = (page - 1) * limit;
      const [logs, total] = await Promise.all([
        ActivityLog.find(query)
          .populate('userId', 'name email')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        ActivityLog.countDocuments(query),
      ]);

      return {
        logs: logs.map((l) => ({
          id: String(l._id),
          event: l.event,
          user: l.userId
            ? { id: String(l.userId._id), name: l.userId.name, email: l.userId.email }
            : null,
          ip: l.ip,
          userAgent: l.userAgent,
          details: l.details,
          createdAt: l.createdAt,
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      };
    },

    // ==========================================
    // SYSTEM HEALTH
    // ==========================================
    async getSystemHealth() {
      const uptime = Math.floor(process.uptime());
      const dbStatus = getDbStatus();
      const memory = process.memoryUsage();
      const crons = cronTracker.getStats();

      // Check DB round-trip latency
      let dbLatencyMs = null;
      try {
        const start = Date.now();
        if (mongoose.connection?.db) {
          await mongoose.connection.db.command({ ping: 1 });
          dbLatencyMs = Date.now() - start;
        }
      } catch {
        dbLatencyMs = null;
      }

      return {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptimeSeconds: uptime,
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'development',
        database: {
          status: dbStatus,
          connected: dbStatus === 'connected',
          latencyMs: dbLatencyMs,
          host: mongoose.connection.host || 'local',
          name: mongoose.connection.name || 'finscope',
        },
        memory: {
          rssMb: Math.round(memory.rss / (1024 * 1024)),
          heapTotalMb: Math.round(memory.heapTotal / (1024 * 1024)),
          heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
        },
        crons,
      };
    },
  };
}

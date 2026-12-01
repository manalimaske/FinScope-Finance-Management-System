import { z } from 'zod';
import {
  ANNOUNCEMENT_TARGETS,
  ANNOUNCEMENT_TYPES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '@finscope/shared/admin';
import { CATEGORY_TYPES } from '@finscope/shared/categories';

export const deactivateUserSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Deactivation reason must be at least 3 characters.')
    .max(500, 'Deactivation reason must not exceed 500 characters.'),
});

export const defaultCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required.')
    .max(50, 'Category name must not exceed 50 characters.'),
  type: z.enum(CATEGORY_TYPES, {
    errorMap: () => ({ message: `Type must be one of: ${CATEGORY_TYPES.join(', ')}` }),
  }),
  icon: z.string().trim().min(1, 'Icon is required.').max(50),
  color: z.string().trim().min(1, 'Color is required.').max(20),
});

export const updateDefaultCategorySchema = defaultCategorySchema.partial();

export const announcementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required.')
    .max(150, 'Title must not exceed 150 characters.'),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required.')
    .max(2000, 'Message must not exceed 2000 characters.'),
  type: z.enum(ANNOUNCEMENT_TYPES).default('info'),
  targetAudience: z.enum(ANNOUNCEMENT_TARGETS).default('all'),
  expiresAt: z.coerce.date().nullable().optional(),
});

export const updateAnnouncementSchema = announcementSchema.partial();

export const createTicketSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100),
  email: z.string().trim().email('Valid email is required.').max(254),
  subject: z.string().trim().min(1, 'Subject is required.').max(200),
  category: z.enum(TICKET_CATEGORIES).default('general'),
  priority: z.enum(TICKET_PRIORITIES).default('normal'),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required.')
    .max(5000, 'Message must not exceed 5000 characters.'),
});

export const replyTicketSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Reply message is required.')
    .max(5000, 'Reply message must not exceed 5000 characters.'),
  status: z.enum(TICKET_STATUSES).optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES),
});

export const adminUsersQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(['all', 'active', 'deactivated']).optional().default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminTicketsQuerySchema = z.object({
  status: z
    .enum(['all', ...TICKET_STATUSES])
    .optional()
    .default('all'),
  priority: z
    .enum(['all', ...TICKET_PRIORITIES])
    .optional()
    .default('all'),
  category: z
    .enum(['all', ...TICKET_CATEGORIES])
    .optional()
    .default('all'),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminLogsQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  event: z.string().optional(),
  userId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

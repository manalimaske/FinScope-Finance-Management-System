import { Router } from 'express';
import { createCsrfTokenHandler } from '../controllers/csrf.controller.js';
import { healthCheck } from '../controllers/health.controller.js';
import { createOptionalAuth, createRequireAuth } from '../middleware/auth.js';
import { apiRateLimit } from '../middleware/security.js';
import { createAuthRouter } from './auth.routes.js';
import { createAccountRouter } from './account.routes.js';
import { createBudgetRouter } from './budget.routes.js';
import { createCategoryRouter } from './category.routes.js';
import { createDashboardRouter } from './dashboard.routes.js';
import { createGoalRouter } from './goal.routes.js';
import { createNotificationRouter } from './notification.routes.js';
import { createProfileRouter } from './profile.routes.js';
import { createRecurringRouter } from './recurring.routes.js';
import { createReportRouter } from './report.routes.js';
import { createSetupRouter } from './setup.routes.js';
import { createTransactionRouter } from './transaction.routes.js';
import { createAdminRouter, createAnnouncementRouter, createTicketRouter } from './admin.routes.js';

export function createApiRouter(config, services) {
  const router = Router();
  const requireAuth = createRequireAuth({
    jwtSecret: config.auth.jwtSecret,
    sessions: services.sessions,
  });
  const optionalAuth = createOptionalAuth({
    jwtSecret: config.auth.jwtSecret,
    sessions: services.sessions,
  });
  const ticketRateLimit = apiRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
  });

  router.get('/health', healthCheck);
  router.get('/csrf-token', createCsrfTokenHandler(config));
  router.use(
    '/auth',
    createAuthRouter({
      authService: services.authService,
      accountService: services.accountService,
      requireAuth,
      cookies: config.cookies,
    }),
  );
  router.use(
    '/profile',
    createProfileRouter({
      profileService: services.profileService,
      requireAuth,
    }),
  );
  router.use(
    '/setup',
    createSetupRouter({
      setupService: services.setupService,
      requireAuth,
    }),
  );
  router.use(
    '/accounts',
    createAccountRouter({
      financialAccountService: services.financialAccountService,
      requireAuth,
    }),
  );
  router.use(
    '/categories',
    createCategoryRouter({
      categoryService: services.categoryService,
      requireAuth,
    }),
  );
  router.use(
    '/transactions',
    createTransactionRouter({
      transactionService: services.transactionService,
      attachmentService: services.attachmentService,
      requireAuth,
    }),
  );
  router.use(
    '/dashboard',
    createDashboardRouter({
      dashboardService: services.dashboardService,
      requireAuth,
    }),
  );
  router.use(
    '/budgets',
    createBudgetRouter({
      budgetService: services.budgetService,
      requireAuth,
    }),
  );
  router.use(
    '/goals',
    createGoalRouter({
      goalService: services.goalService,
      requireAuth,
    }),
  );
  router.use(
    '/recurring',
    createRecurringRouter({
      recurringService: services.recurringService,
      requireAuth,
    }),
  );
  router.use(
    '/notifications',
    createNotificationRouter({
      notificationService: services.notificationService,
      requireAuth,
    }),
  );
  router.use(
    '/reports',
    createReportRouter({
      reportService: services.reportService,
      accountService: services.accountService,
      requireAuth,
    }),
  );
  router.use(
    '/admin',
    createAdminRouter({
      adminService: services.adminService,
      requireAuth,
    }),
  );
  router.use(
    '/announcements',
    createAnnouncementRouter({
      adminService: services.adminService,
    }),
  );
  router.use(
    '/tickets',
    createTicketRouter({
      adminService: services.adminService,
      optionalAuth,
      ticketRateLimit,
    }),
  );
  return router;
}

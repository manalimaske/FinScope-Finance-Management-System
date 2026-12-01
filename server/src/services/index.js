import { createAccountService } from './account.service.js';
import { createAdminService } from './admin.service.js';
import { createAttachmentService } from './attachment.service.js';
import { createAuthService } from './auth.service.js';
import { createBudgetService } from './budget.service.js';
import { createCategoryService } from './category.service.js';
import { createDashboardService } from './dashboard.service.js';
import { createFinancialAccountService } from './financialAccount.service.js';
import { createGoalService } from './goal.service.js';
import { createMailer } from './mail.service.js';
import { createNotificationService } from './notification.service.js';
import { createPasswordService } from './password.service.js';
import { createProfileService } from './profile.service.js';
import { createRecurringService } from './recurring.service.js';
import { createReportService } from './report.service.js';
import { createSessionService } from './session.service.js';
import { createSetupService } from './setup.service.js';
import { createTransactionService } from './transaction.service.js';

/** Builds the service layer from config. `mailer` can be supplied (tests capture emails). */
export function createServices(config, { logger, mailer = createMailer(config.mail, logger) }) {
  const passwords = createPasswordService({ cost: config.auth.bcryptCost });
  const sessions = createSessionService({ jwtSecret: config.auth.jwtSecret });
  const profileService = createProfileService({
    appUrl: config.appUrl,
    passwords,
    mailer,
    logger,
  });
  const setupService = createSetupService();
  const financialAccountService = createFinancialAccountService();
  const categoryService = createCategoryService();
  const notificationService = createNotificationService({
    mailService: mailer,
    config: { appUrl: config.appUrl },
    logger,
  });
  const budgetService = createBudgetService({ notificationService });
  const goalService = createGoalService({ notificationService });

  const transactionService = createTransactionService({ budgetService, notificationService });
  const recurringService = createRecurringService({ transactionService });

  return {
    sessions,
    notificationService,
    authService: createAuthService({
      appUrl: config.appUrl,
      requireEmailVerification: config.auth.requireEmailVerification,
      passwords,
      sessions,
      mailer,
      logger,
    }),
    accountService: createAccountService({ passwords, sessions }),
    profileService,
    setupService,
    financialAccountService,
    categoryService,
    budgetService,
    goalService,
    recurringService,
    reportService: createReportService({ financialAccountService }),
    attachmentService: createAttachmentService({ uploadsDir: config.uploadsDir }),
    transactionService,
    dashboardService: createDashboardService({
      financialAccountService,
      categoryService,
    }),
    adminService: createAdminService({
      sessions,
      notifications: notificationService,
      mailer,
    }),
  };
}

import { createApp } from './app.js';
import { connectWithRetry, disconnectDb } from './config/db.js';
import { loadConfig } from './config/env.js';
import { createLogger } from './utils/logger.js';
import { cronTracker } from './utils/cronTracker.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const config = loadConfig();
const logger = createLogger({ level: config.logLevel, json: config.isProduction });
const app = createApp(config, { logger });

// Listen first so /api/health can report 503 while the database is still connecting.
const server = app.listen(config.port, () => {
  logger.info('API listening', { port: config.port, env: config.env });
});

let shuttingDown = false;

async function shutdown(reason, exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('Shutting down', { reason });

  const forceExit = setTimeout(() => {
    logger.error('Shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close(async (closeError) => {
    if (closeError) {
      logger.error('Error closing HTTP server', { reason: closeError.message });
    }
    try {
      await disconnectDb();
    } catch (error) {
      logger.error('Error closing MongoDB connection', { reason: error.message });
    }
    process.exit(exitCode);
  });
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled promise rejection', { reason: error?.message, stack: error?.stack });
  shutdown('unhandledRejection', 1);
});

connectWithRetry(config.mongoUri, { ...config.db, logger })
  .then(() => {
    // Hourly recurring transactions processing
    const runCron = () => {
      const recurringStart = Date.now();
      app.services.recurringService
        .processDueRecurringRules()
        .then((result) => {
          cronTracker.recordRun('recurring', {
            durationMs: Date.now() - recurringStart,
            details: result,
          });
          if (result.generatedTransactionsCount > 0) {
            logger.info('Recurring cron processed due rules', result);
          }
        })
        .catch((error) => {
          cronTracker.recordRun('recurring', {
            durationMs: Date.now() - recurringStart,
            error,
          });
          logger.error('Recurring cron error', { error: error?.message });
        });

      if (app.services.notificationService) {
        const remindersStart = Date.now();
        app.services.notificationService
          .checkUpcomingRecurringReminders()
          .then((res) => {
            cronTracker.recordRun('recurringReminders', {
              durationMs: Date.now() - remindersStart,
              details: res,
            });
            if (res.remindersSent > 0) {
              logger.info('Recurring reminders sent', res);
            }
          })
          .catch((error) => {
            cronTracker.recordRun('recurringReminders', {
              durationMs: Date.now() - remindersStart,
              error,
            });
            logger.error('Recurring reminders error', { error: error?.message });
          });

        if (new Date().getDate() === 1) {
          const summariesStart = Date.now();
          app.services.notificationService
            .generateMonthlySummaries()
            .then((res) => {
              cronTracker.recordRun('monthlySummaries', {
                durationMs: Date.now() - summariesStart,
                details: res,
              });
              if (res.summariesGenerated > 0) {
                logger.info('Monthly summaries generated', res);
              }
            })
            .catch((error) => {
              cronTracker.recordRun('monthlySummaries', {
                durationMs: Date.now() - summariesStart,
                error,
              });
              logger.error('Monthly summaries error', { error: error?.message });
            });
        }
      }
    };
    runCron();
    const interval = setInterval(runCron, 60 * 60 * 1000);
    interval.unref();
  })
  .catch(() => shutdown('database unavailable', 1));

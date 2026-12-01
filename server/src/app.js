import cookieParser from 'cookie-parser';
import express from 'express';
import { csrfProtection } from './middleware/csrf.js';
import { createErrorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { apiRateLimit, corsPolicy, securityHeaders } from './middleware/security.js';
import { createApiRouter } from './routes/index.js';
import { createServices } from './services/index.js';

export const JSON_BODY_LIMIT = '1mb';

/**
 * Builds the Express app. Does not listen or connect, so tests can use it directly.
 * `mailer` is optional; by default it is created from config.mail.
 */
export function createApp(config, { logger, mailer }) {
  const app = express();
  const services = createServices(config, { logger, mailer });

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(securityHeaders());
  app.use(corsPolicy(config.corsOrigins));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  app.use(
    '/api',
    apiRateLimit(config.rateLimit),
    csrfProtection,
    createApiRouter(config, services),
  );

  app.use(notFound);
  app.use(createErrorHandler({ logger }));

  app.services = services;

  return app;
}

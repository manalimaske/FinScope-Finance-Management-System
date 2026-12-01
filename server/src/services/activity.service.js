import { ActivityLog } from '../models/ActivityLog.js';

/**
 * Records a security event. `context` carries the request's ip and user agent.
 * Callers must never put passwords, tokens, emails or money amounts in `details`.
 */
export async function logActivity({ userId = null, event, context = {}, details = null }, options) {
  await ActivityLog.create(
    [
      {
        userId,
        event,
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? null,
        details,
      },
    ],
    options,
  );
}

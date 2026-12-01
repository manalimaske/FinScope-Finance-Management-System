import { getHealth } from '../services/health.service.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/response.js';

export function healthCheck(_req, res) {
  const health = getHealth();
  if (health.db !== 'connected') {
    throw new AppError(503, 'DB_UNAVAILABLE', `Database is ${health.db}`);
  }
  res.set('Cache-Control', 'no-store');
  return sendSuccess(res, health);
}

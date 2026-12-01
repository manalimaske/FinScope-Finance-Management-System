import { getDbStatus } from '../config/db.js';

export function getHealth({ now = new Date(), uptimeSeconds = process.uptime() } = {}) {
  return {
    status: 'ok',
    db: getDbStatus(),
    uptimeSeconds: Math.floor(uptimeSeconds),
    timestamp: now.toISOString(),
  };
}

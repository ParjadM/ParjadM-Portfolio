import { AuditLog } from '../db/mongo.js';
import { currentEngine } from '../db/index.js';
import { getClientIp } from './clientIp.js';

export async function logAdminAction(req, action, details = {}) {
  if (currentEngine !== 'mongo') return;
  try {
    await AuditLog.create({
      username: req.user?.username || 'admin',
      action: String(action).slice(0, 120),
      details: typeof details === 'object' ? details : { note: String(details) },
      ip: getClientIp(req),
    });
  } catch {
    // non-blocking
  }
}

import { Request, Response, NextFunction } from 'express';
import { pool } from '../config/database';

const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

function deriveAction(method: string, path: string): string {
  const resource = path.split('/').filter(Boolean)[2] || 'resource';
  const resourceUpper = resource.toUpperCase().replace(/-/g, '_');
  const methodMap: Record<string, string> = {
    POST: 'CREATE',
    PUT: 'UPDATE',
    PATCH: 'UPDATE',
    DELETE: 'DELETE',
    GET: 'READ',
  };
  return `${methodMap[method] || method}_${resourceUpper}`;
}

export function auditLog(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.includes(req.method)) {
    next();
    return;
  }

  res.on('finish', () => {
    const userId = req.user?.id ?? null;
    const locationId = req.user?.locationId ?? null;
    const action = deriveAction(req.method, req.path);
    const resource = req.path.split('/').filter(Boolean)[2] || 'unknown';
    const resourceId = req.params.id || null;
    const status: 'SUCCESS' | 'FAILURE' = res.statusCode < 400 ? 'SUCCESS' : 'FAILURE';
    const ipAddress = req.ip || null;
    const userAgent = req.headers['user-agent'] || null;

    pool
      .execute(
        `INSERT INTO audit_logs (user_id, location_id, action, resource, resource_id, ip_address, user_agent, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, locationId, action, resource, resourceId, ipAddress, userAgent, status],
      )
      .catch((err) => console.error('[AuditLog] Failed to write audit log:', err));
  });

  next();
}

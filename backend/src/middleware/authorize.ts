import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../types/roles';
import { ApiError } from '../utils/ApiError';

/**
 * RBAC middleware factory.
 * Usage: router.get('/route', authenticate, authorize('Doctor', 'Nurse'), controller)
 * SuperAdmin always passes through.
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ApiError.unauthorized());
      return;
    }
    if (req.user.role === 'SuperAdmin') {
      next();
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(ApiError.forbidden());
      return;
    }
    next();
  };
}

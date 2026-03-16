import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { listAuditLogs } from './audit.service';

export const listAuditLogsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const q = req.query as Record<string, string>;
    const { rows, meta } = await listAuditLogs({
      page:        q.page,
      limit:       q.limit,
      action:      q.action,
      resource:    q.resource,
      user_id:     q.user_id,
      status:      q.status,
      from:        q.from,
      to:          q.to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit'].includes(req.user!.role),
    });
    sendSuccess({ res, data: rows, meta });
  },
);

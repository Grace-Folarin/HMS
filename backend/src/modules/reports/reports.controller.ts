import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { getOverviewReport, getRevenueReport, getAdmissionsReport, getLabReport, getMedicationsReport } from './reports.service';

function getDateRange(query: Record<string, string>) {
  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  return {
    from: query.from || thirtyDaysAgo,
    to:   query.to   || today,
  };
}

export const overviewReportController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { from, to } = getDateRange(req.query as Record<string, string>);
    const data = await getOverviewReport({
      from, to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit', 'HR'].includes(req.user!.role),
    });
    sendSuccess({ res, data });
  },
);

export const revenueReportController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { from, to } = getDateRange(req.query as Record<string, string>);
    const data = await getRevenueReport({
      from, to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit', 'HR'].includes(req.user!.role),
    });
    sendSuccess({ res, data });
  },
);

export const admissionsReportController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { from, to } = getDateRange(req.query as Record<string, string>);
    const data = await getAdmissionsReport({
      from, to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit', 'HR'].includes(req.user!.role),
    });
    sendSuccess({ res, data });
  },
);

export const labReportController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { from, to } = getDateRange(req.query as Record<string, string>);
    const data = await getLabReport({
      from, to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit', 'HR'].includes(req.user!.role),
    });
    sendSuccess({ res, data });
  },
);

export const medicationsReportController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { from, to } = getDateRange(req.query as Record<string, string>);
    const data = await getMedicationsReport({
      from, to,
      locationId:   req.user!.locationId,
      isSuperAdmin: ['SuperAdmin', 'Audit', 'HR'].includes(req.user!.role),
    });
    sendSuccess({ res, data });
  },
);

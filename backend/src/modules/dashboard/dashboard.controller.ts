import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { getDashboardByRole, getPatientDashboard } from './dashboard.service';

export const getDashboard = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const data = await getDashboardByRole(req.user!.role, req.user!.id, req.user!.locationId);
  sendSuccess({ res, data });
});

export const getPatientDashboardController = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const data = await getPatientDashboard(req.user!.id);
  sendSuccess({ res, data });
});

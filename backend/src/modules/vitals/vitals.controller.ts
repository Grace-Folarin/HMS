import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { createVitals, getVitalsByAdmission, getVitalById } from './vitals.service';

export const createVitalsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const vital = await createVitals(req.body, req.user!.id);
    sendSuccess({ res, statusCode: 201, message: 'Vitals recorded', data: vital });
  },
);

export const getVitalsByAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const vitals = await getVitalsByAdmission(
      parseInt(req.params.admissionId, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: vitals });
  },
);

export const getVitalController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const vital = await getVitalById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: vital });
  },
);

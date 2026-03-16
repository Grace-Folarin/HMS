import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listAdmissions,
  getAdmissionById,
  createAdmission,
  triageAdmission,
  updateAdmission,
  dischargeAdmission,
} from './admissions.service';

export const getAdmissions = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const { rows, meta } = await listAdmissions(
    req.query as { page?: string; limit?: string; status?: string },
    req.user!.role,
    req.user!.locationId,
  );
  sendSuccess({ res, data: rows, meta });
});

export const getAdmission = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const admission = await getAdmissionById(
    parseInt(req.params.id, 10),
    req.user!.role,
    req.user!.locationId,
  );
  sendSuccess({ res, data: admission });
});

export const createAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const admission = await createAdmission(req.body, req.user!.id, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Patient admitted successfully', data: admission });
  },
);

export const triageAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const admission = await triageAdmission(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.id,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Triage updated', data: admission });
  },
);

export const updateAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const admission = await updateAdmission(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Admission updated', data: admission });
  },
);

export const dischargeAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const admission = await dischargeAdmission(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Patient discharged', data: admission });
  },
);

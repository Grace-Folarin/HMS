import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  createDiagnosis,
  getDiagnosesByAdmission,
  getDiagnosisById,
  updateDiagnosis,
  confirmDiagnosis,
} from './diagnoses.service';

export const createDiagnosisController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const diagnosis = await createDiagnosis(req.body, req.user!.id);
    sendSuccess({ res, statusCode: 201, message: 'Diagnosis created', data: diagnosis });
  },
);

export const getDiagnosesByAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const diagnoses = await getDiagnosesByAdmission(
      parseInt(req.params.admissionId, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: diagnoses });
  },
);

export const getDiagnosisController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const diagnosis = await getDiagnosisById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: diagnosis });
  },
);

export const updateDiagnosisController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const diagnosis = await updateDiagnosis(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.id,
      req.user!.role,
    );
    sendSuccess({ res, message: 'Diagnosis updated', data: diagnosis });
  },
);

export const confirmDiagnosisController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const diagnosis = await confirmDiagnosis(parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, message: 'Diagnosis confirmed', data: diagnosis });
  },
);

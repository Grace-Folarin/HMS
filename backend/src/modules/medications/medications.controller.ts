import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { listMedications, getMedicationById, createMedication, updateMedication } from './medications.service';

export const getMedications = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const { rows, meta } = await listMedications(req.query as { page?: string; limit?: string; q?: string });
  sendSuccess({ res, data: rows, meta });
});

export const getMedication = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const med = await getMedicationById(parseInt(req.params.id, 10));
  sendSuccess({ res, data: med });
});

export const createMedicationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const med = await createMedication(req.body);
    sendSuccess({ res, statusCode: 201, message: 'Medication added', data: med });
  },
);

export const updateMedicationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const med = await updateMedication(parseInt(req.params.id, 10), req.body);
    sendSuccess({ res, message: 'Medication updated', data: med });
  },
);

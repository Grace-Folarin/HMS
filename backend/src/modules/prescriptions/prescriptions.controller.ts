import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  createPrescription,
  getPrescriptionsByAdmission,
  getPrescriptionsByAppointment,
  getPrescriptionById,
  getPendingPrescriptions,
  dispensePrescription,
  cancelPrescription,
} from './prescriptions.service';

export const createPrescriptionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rx = await createPrescription(req.body, req.user!.id);
    sendSuccess({ res, statusCode: 201, message: 'Prescription created', data: rx });
  },
);

export const getPrescriptionsByAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const prescriptions = await getPrescriptionsByAdmission(
      parseInt(req.params.admissionId, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: prescriptions });
  },
);

export const getPrescriptionsByAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const prescriptions = await getPrescriptionsByAppointment(
      parseInt(req.params.apptId, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: prescriptions });
  },
);

export const getPrescriptionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rx = await getPrescriptionById(parseInt(req.params.id, 10));
    sendSuccess({ res, data: rx });
  },
);

export const getPendingPrescriptionsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await getPendingPrescriptions(
      req.user!.locationId,
      req.user!.role,
      { page: req.query.page as string, limit: req.query.limit as string },
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const dispenseController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rx = await dispensePrescription(parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, message: 'Prescription dispensed', data: rx });
  },
);

export const cancelController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const rx = await cancelPrescription(parseInt(req.params.id, 10), req.user!.id);
    sendSuccess({ res, message: 'Prescription cancelled', data: rx });
  },
);

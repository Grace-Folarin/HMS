import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listPatients,
  getPatientById,
  createPatient,
  updatePatient,
  getPatientAdmissions,
  getPatientTimeline,
  createPatientPortalAccess,
  updatePatientPortalAccess,
} from './patients.service';
import { CreatePatientDto, UpdatePatientDto, PortalAccessDto, UpdatePortalAccessDto } from './patients.validation';

export const getPatients = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const { rows, meta } = await listPatients(
    req.query as { page?: string; limit?: string; q?: string },
    req.user!.role,
    req.user!.locationId,
  );
  sendSuccess({ res, data: rows, meta });
});

export const getPatient = asyncHandler(async (req: Request, res: Response, _next: NextFunction) => {
  const patient = await getPatientById(
    parseInt(req.params.id, 10),
    req.user!.role,
    req.user!.locationId,
    req.user!.id,
  );
  sendSuccess({ res, data: patient });
});

export const createPatientController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const patient = await createPatient(
      req.body as CreatePatientDto,
      req.user!.id,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Patient registered successfully', data: patient });
  },
);

export const updatePatientController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const patient = await updatePatient(
      parseInt(req.params.id, 10),
      req.body as UpdatePatientDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Patient updated successfully', data: patient });
  },
);

export const getPatientAdmissionsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const admissions = await getPatientAdmissions(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: admissions });
  },
);

export const getPatientTimelineController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const timeline = await getPatientTimeline(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: timeline });
  },
);

export const createPortalAccessController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const patient = await createPatientPortalAccess(
      parseInt(req.params.id, 10),
      req.body as PortalAccessDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Portal access created successfully', data: patient });
  },
);

export const updatePortalAccessController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const patient = await updatePatientPortalAccess(
      parseInt(req.params.id, 10),
      req.body as UpdatePortalAccessDto,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Portal access updated successfully', data: patient });
  },
);

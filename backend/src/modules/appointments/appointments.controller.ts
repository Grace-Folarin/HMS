import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  cancelAppointment,
  rescheduleAppointment,
  transferAppointment,
  getAppointmentVitals,
  recordAppointmentVitals,
  getAppointmentFindings,
  addAppointmentFindings,
  updateAppointmentFindings,
  getPatientAppointmentHistory,
} from './appointments.service';

export const listAppointmentsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listAppointments(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await getAppointmentById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: appt });
  },
);

export const createAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await createAppointment(req.body, req.user!.id, req.user!.locationId, req.user!.role);
    sendSuccess({ res, statusCode: 201, message: 'Appointment scheduled', data: appt });
  },
);

export const updateAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await updateAppointment(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Appointment updated', data: appt });
  },
);

export const cancelAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await cancelAppointment(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Appointment cancelled', data: appt });
  },
);

export const rescheduleAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await rescheduleAppointment(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Appointment rescheduled', data: appt });
  },
);

export const transferAppointmentController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appt = await transferAppointment(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Appointment transferred', data: appt });
  },
);

// ─── Vitals ───────────────────────────────────────────────────────────────────

export const getAppointmentVitalsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const vitals = await getAppointmentVitals(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: vitals });
  },
);

export const recordAppointmentVitalsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const vitals = await recordAppointmentVitals(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.id,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Vitals recorded', data: vitals });
  },
);

// ─── Findings ─────────────────────────────────────────────────────────────────

export const getAppointmentFindingsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const findings = await getAppointmentFindings(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: findings });
  },
);

export const addAppointmentFindingsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const findings = await addAppointmentFindings(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.id,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, statusCode: 201, message: 'Findings recorded', data: findings });
  },
);

export const updateAppointmentFindingsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const findings = await updateAppointmentFindings(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, message: 'Findings updated', data: findings });
  },
);

// ─── Patient appointment history ───────────────────────────────────────────────

export const getPatientHistoryController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const apptId = parseInt(req.params.id, 10);
    const appt   = await getAppointmentById(apptId, req.user!.role, req.user!.locationId, req.user!.id);
    const history = await getPatientAppointmentHistory(appt.patient_id, apptId, 5);
    sendSuccess({ res, data: history });
  },
);

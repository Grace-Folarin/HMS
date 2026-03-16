import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import {
  listCases,
  getCaseById,
  createCase,
  updateCase,
  closeCase,
  listCaseNotes,
  addCaseNote,
  listCaseConsultations,
  requestConsultation,
  respondToConsultation,
  getCaseAppointments,
} from './cases.service';

// ─── Cases ────────────────────────────────────────────────────────────────────

export const listCasesController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const { rows, meta } = await listCases(
      req.query as Record<string, string>,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: rows, meta });
  },
);

export const getCaseController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const c = await getCaseById(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: c });
  },
);

export const createCaseController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const c = await createCase(req.body, req.user!.id, req.user!.locationId);
    sendSuccess({ res, statusCode: 201, message: 'Case opened', data: c });
  },
);

export const updateCaseController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const c = await updateCase(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, message: 'Case updated', data: c });
  },
);

export const closeCaseController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const c = await closeCase(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, message: 'Case closed', data: c });
  },
);

// ─── Case Notes ───────────────────────────────────────────────────────────────

export const listCaseNotesController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const notes = await listCaseNotes(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: notes });
  },
);

export const addCaseNoteController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const note = await addCaseNote(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, statusCode: 201, message: 'Note added', data: note });
  },
);

// ─── Consultations ────────────────────────────────────────────────────────────

export const listConsultationsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const consultations = await listCaseConsultations(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: consultations });
  },
);

export const requestConsultationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const consult = await requestConsultation(
      parseInt(req.params.id, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, statusCode: 201, message: 'Consultation requested', data: consult });
  },
);

export const respondConsultationController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const consult = await respondToConsultation(
      parseInt(req.params.id, 10),
      parseInt(req.params.cid, 10),
      req.body,
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, message: 'Consultation updated', data: consult });
  },
);

// ─── Linked appointments ──────────────────────────────────────────────────────

export const getCaseAppointmentsController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const appointments = await getCaseAppointments(
      parseInt(req.params.id, 10),
      req.user!.role,
      req.user!.locationId,
      req.user!.id,
    );
    sendSuccess({ res, data: appointments });
  },
);

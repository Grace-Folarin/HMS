import { Request, Response, NextFunction } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/ApiResponse';
import { createNursingNote, getNursingNotesByAdmission } from './nursing.service';

export const createNursingNoteController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const note = await createNursingNote(req.body, req.user!.id);
    sendSuccess({ res, statusCode: 201, message: 'Note recorded', data: note });
  },
);

export const getNursingNotesByAdmissionController = asyncHandler(
  async (req: Request, res: Response, _next: NextFunction) => {
    const notes = await getNursingNotesByAdmission(
      parseInt(req.params.admissionId, 10),
      req.user!.role,
      req.user!.locationId,
    );
    sendSuccess({ res, data: notes });
  },
);

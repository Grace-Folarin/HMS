import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import {
  createCaseSchema,
  updateCaseSchema,
  createCaseNoteSchema,
  createConsultationSchema,
  respondConsultationSchema,
} from './cases.validation';
import {
  listCasesController,
  getCaseController,
  createCaseController,
  updateCaseController,
  closeCaseController,
  listCaseNotesController,
  addCaseNoteController,
  listConsultationsController,
  requestConsultationController,
  respondConsultationController,
  getCaseAppointmentsController,
} from './cases.controller';

const router = Router();
router.use(authenticate);

const CAN_VIEW   = ['Doctor', 'Nurse', 'LocationAdmin', 'SuperAdmin'] as const;
const CAN_MANAGE = ['Doctor', 'LocationAdmin', 'SuperAdmin'] as const;

// ── Cases ─────────────────────────────────────────────────────────────────────
router.get( '/',    authorize(...CAN_VIEW, 'Patient'),   listCasesController);
router.post('/',    authorize(...CAN_MANAGE), validate(createCaseSchema),  createCaseController);
router.get( '/:id', authorize(...CAN_VIEW, 'Patient'),   getCaseController);
router.patch('/:id', authorize(...CAN_MANAGE), validate(updateCaseSchema), updateCaseController);
router.patch('/:id/close', authorize(...CAN_MANAGE), closeCaseController);

// ── Case Notes ────────────────────────────────────────────────────────────────
router.get( '/:id/notes', authorize(...CAN_VIEW, 'Patient'),   listCaseNotesController);
router.post('/:id/notes', authorize(...CAN_VIEW),   validate(createCaseNoteSchema), addCaseNoteController);

// ── Consultations ─────────────────────────────────────────────────────────────
router.get( '/:id/consultations',      authorize(...CAN_VIEW, 'Patient'),   listConsultationsController);
router.post('/:id/consultations',      authorize('Doctor', 'SuperAdmin'), validate(createConsultationSchema), requestConsultationController);
router.patch('/:id/consultations/:cid', authorize('Doctor', 'SuperAdmin'), validate(respondConsultationSchema), respondConsultationController);

// ── Linked appointments ───────────────────────────────────────────────────────
router.get('/:id/appointments', authorize(...CAN_VIEW, 'Patient'), getCaseAppointmentsController);

export default router;

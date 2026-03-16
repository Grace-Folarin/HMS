import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  transferAppointmentSchema,
  appointmentVitalsSchema,
  appointmentFindingsSchema,
} from './appointments.validation';
import {
  listAppointmentsController,
  getAppointmentController,
  createAppointmentController,
  updateAppointmentController,
  cancelAppointmentController,
  rescheduleAppointmentController,
  transferAppointmentController,
  getAppointmentVitalsController,
  recordAppointmentVitalsController,
  getAppointmentFindingsController,
  addAppointmentFindingsController,
  updateAppointmentFindingsController,
  getPatientHistoryController,
} from './appointments.controller';

const router = Router();
router.use(authenticate);

const ALL_CLINICAL = ['Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist', 'LocationAdmin'] as const;
const CAN_MANAGE   = ['Receptionist', 'Doctor', 'LocationAdmin'] as const;

router.get( '/',    authorize(...ALL_CLINICAL, 'Patient'), listAppointmentsController);
router.post('/',    authorize(...CAN_MANAGE, 'Patient'), validate(createAppointmentSchema), createAppointmentController);
router.get( '/:id', authorize(...ALL_CLINICAL, 'Patient'), getAppointmentController);
router.patch('/:id', authorize(...CAN_MANAGE),  validate(updateAppointmentSchema), updateAppointmentController);

// ── Enhanced actions ──────────────────────────────────────────────────────────
router.patch('/:id/cancel',     authorize(...CAN_MANAGE), validate(cancelAppointmentSchema),     cancelAppointmentController);
router.patch('/:id/reschedule', authorize(...CAN_MANAGE), validate(rescheduleAppointmentSchema), rescheduleAppointmentController);
router.patch('/:id/transfer',   authorize('Doctor', 'LocationAdmin'), validate(transferAppointmentSchema), transferAppointmentController);

// ── Vitals ────────────────────────────────────────────────────────────────────
router.get( '/:id/vitals', authorize(...ALL_CLINICAL, 'Patient'),              getAppointmentVitalsController);
router.post('/:id/vitals', authorize('Receptionist', 'Nurse', 'LocationAdmin', 'SuperAdmin'), validate(appointmentVitalsSchema), recordAppointmentVitalsController);

// ── Findings ──────────────────────────────────────────────────────────────────
router.get(  '/:id/findings', authorize(...ALL_CLINICAL, 'Patient'), getAppointmentFindingsController);
router.post( '/:id/findings', authorize('Doctor', 'SuperAdmin'),     validate(appointmentFindingsSchema), addAppointmentFindingsController);
router.patch('/:id/findings', authorize('Doctor', 'SuperAdmin'),     validate(appointmentFindingsSchema), updateAppointmentFindingsController);

// ── Patient appointment history ────────────────────────────────────────────────
router.get('/:id/history', authorize(...ALL_CLINICAL, 'Patient'), getPatientHistoryController);

export default router;

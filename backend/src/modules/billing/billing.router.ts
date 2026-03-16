import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createInvoiceSchema, recordPaymentSchema } from './billing.validation';
import {
  createInvoiceController,
  getInvoiceController,
  getInvoiceByAdmissionController,
  listInvoicesController,
  recordPaymentController,
  listAllAppointmentBillsController,
  listMyAppointmentBillsController,
  listAppointmentBillsByApptController,
  getAppointmentBillController,
  recordAppointmentBillPaymentController,
} from './billing.controller';

const router = Router();
router.use(authenticate);

const BILLING_ROLES = ['Receptionist', 'LocationAdmin', 'HR', 'Audit'] as const;
const ALL_CLINICAL  = ['Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist', 'LocationAdmin'] as const;

// ── Inpatient invoices (existing) ─────────────────────────────────────────────
router.get('/', authorize(...BILLING_ROLES), listInvoicesController);
router.post('/', authorize(...BILLING_ROLES), validate(createInvoiceSchema), createInvoiceController);
router.get('/admission/:admissionId', authorize(...BILLING_ROLES, 'Patient'), getInvoiceByAdmissionController);

// ── Appointment bills (new) — must be before /:id to avoid shadowing ──────────
router.get('/appointment-bills',               authorize(...BILLING_ROLES, 'SuperAdmin'),            listAllAppointmentBillsController);
router.get('/appointment-bills/my',            authorize('Patient'),                                  listMyAppointmentBillsController);
router.get('/appointment/:apptId',             authorize(...ALL_CLINICAL, 'Patient', 'SuperAdmin'),   listAppointmentBillsByApptController);
router.get('/appointment-bills/:id',           authorize(...ALL_CLINICAL, 'Patient', 'SuperAdmin'),   getAppointmentBillController);
router.patch('/appointment-bills/:id/payment', authorize(...BILLING_ROLES, 'SuperAdmin'),             recordAppointmentBillPaymentController);

// ── Generic invoice routes (/:id) must be last to avoid shadowing ─────────────
router.get('/:id', authorize(...BILLING_ROLES, 'Patient'), getInvoiceController);
router.patch('/:id/payment', authorize(...BILLING_ROLES), validate(recordPaymentSchema), recordPaymentController);

export default router;

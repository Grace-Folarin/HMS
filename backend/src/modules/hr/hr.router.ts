import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import {
  listEntitlementsController,
  updateEntitlementsController,
  listPendingWaiversController,
  waiveVisitController,
  listAppointmentApprovalsController,
  approveAppointmentController,
  rejectAppointmentController,
  listCompanyStaffController,
  updateCompanyStaffCategoryController,
  listPaymentApprovalsController,
  approveHRPaymentController,
  rejectHRPaymentController,
} from './hr.controller';

const router = Router();
router.use(authenticate);

const HR_ACCESS = ['HR', 'LocationAdmin', 'SuperAdmin'] as const;

router.get('/entitlements',              authorize(...HR_ACCESS), listEntitlementsController);
router.patch('/entitlements/:userId',    authorize(...HR_ACCESS), updateEntitlementsController);
router.get('/waivers',                   authorize(...HR_ACCESS), listPendingWaiversController);
router.post('/waivers/:type/:id',        authorize(...HR_ACCESS), waiveVisitController);

// Appointment approval flow (lower-tier staff categories)
router.get('/appointment-approvals',               authorize(...HR_ACCESS), listAppointmentApprovalsController);
router.patch('/appointment-approvals/:id/approve', authorize(...HR_ACCESS), approveAppointmentController);
router.patch('/appointment-approvals/:id/reject',  authorize(...HR_ACCESS), rejectAppointmentController);

// Company staff (patients who are company employees) — view and manage staff categories
router.get('/company-staff',                       authorize(...HR_ACCESS), listCompanyStaffController);
router.patch('/company-staff/:patientId/category', authorize(...HR_ACCESS), updateCompanyStaffCategoryController);

// HMO and Salary Deduction payment approvals
router.get('/payment-approvals',                        authorize(...HR_ACCESS), listPaymentApprovalsController);
router.patch('/payment-approvals/:source/:id/approve',  authorize(...HR_ACCESS), approveHRPaymentController);
router.patch('/payment-approvals/:source/:id/reject',   authorize(...HR_ACCESS), rejectHRPaymentController);

export default router;


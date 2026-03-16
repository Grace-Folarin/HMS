import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createPrescriptionSchema } from './prescriptions.validation';
import {
  createPrescriptionController,
  getPrescriptionsByAdmissionController,
  getPrescriptionsByAppointmentController,
  getPrescriptionController,
  getPendingPrescriptionsController,
  dispenseController,
  cancelController,
} from './prescriptions.controller';

const router = Router();
router.use(authenticate);

router.post('/', authorize('Doctor', 'LocationAdmin'), validate(createPrescriptionSchema), createPrescriptionController);
router.get('/pending', authorize('Doctor', 'Nurse', 'Pharmacist', 'LocationAdmin'), getPendingPrescriptionsController);
router.get('/admission/:admissionId', authorize('Doctor', 'Pharmacist', 'Nurse', 'LocationAdmin'), getPrescriptionsByAdmissionController);
router.get('/appointment/:apptId', authorize('Doctor', 'Pharmacist', 'Nurse', 'LocationAdmin', 'SuperAdmin', 'Patient'), getPrescriptionsByAppointmentController);
router.get('/:id', authorize('Doctor', 'Pharmacist', 'Nurse', 'LocationAdmin', 'Patient'), getPrescriptionController);
router.patch('/:id/dispense', authorize('Pharmacist'), dispenseController);
router.patch('/:id/cancel', authorize('Doctor'), cancelController);

export default router;

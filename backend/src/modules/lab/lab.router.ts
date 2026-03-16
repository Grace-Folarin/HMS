import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createLabOrderSchema, addLabResultSchema } from './lab.validation';
import {
  listLabOrdersController,
  getLabOrderController,
  getLabOrdersByAppointmentController,
  createLabOrderController,
  addLabResultController,
  updateLabStatusController,
} from './lab.controller';

const router = Router();
router.use(authenticate);

const ALL_CLINICAL = ['Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist', 'LocationAdmin'] as const;

router.get(  '/',                   authorize(...ALL_CLINICAL), listLabOrdersController);
router.post( '/',                   authorize('Doctor', 'LocationAdmin'), validate(createLabOrderSchema), createLabOrderController);
router.get(  '/appointment/:apptId', authorize(...ALL_CLINICAL, 'Patient', 'SuperAdmin'), getLabOrdersByAppointmentController);
router.get(  '/:id',               authorize(...ALL_CLINICAL, 'Patient'), getLabOrderController);
router.post( '/:id/result',        authorize('LabTechnician', 'LocationAdmin'), validate(addLabResultSchema), addLabResultController);
router.patch('/:id/status',        authorize('Doctor', 'LabTechnician', 'LocationAdmin'), updateLabStatusController);

export default router;

import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createPatientSchema, updatePatientSchema, portalAccessSchema, updatePortalAccessSchema } from './patients.validation';
import {
  getPatients,
  getPatient,
  createPatientController,
  updatePatientController,
  getPatientAdmissionsController,
  getPatientTimelineController,
  createPortalAccessController,
  updatePortalAccessController,
} from './patients.controller';

const router = Router();
router.use(authenticate);

const CLINICAL = ['Receptionist', 'Nurse', 'Doctor', 'LocationAdmin'] as const;

router.get('/', authorize(...CLINICAL), getPatients);
router.post('/', authorize('Receptionist', 'LocationAdmin'), validate(createPatientSchema), createPatientController);
router.get('/:id', authorize(...CLINICAL, 'Patient'), getPatient);
router.put('/:id', authorize('Receptionist', 'LocationAdmin'), validate(updatePatientSchema), updatePatientController);
router.get('/:id/admissions', authorize(...CLINICAL, 'Patient'), getPatientAdmissionsController);
router.get('/:id/timeline', authorize(...CLINICAL, 'Patient'), getPatientTimelineController);
// Receptionist & LocationAdmin can manage patient portal credentials; SuperAdmin can also
router.post('/:id/portal-access', authorize('Receptionist', 'LocationAdmin', 'SuperAdmin'), validate(portalAccessSchema), createPortalAccessController);
router.patch('/:id/portal-access', authorize('Receptionist', 'LocationAdmin', 'SuperAdmin'), validate(updatePortalAccessSchema), updatePortalAccessController);

export default router;

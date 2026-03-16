import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createDiagnosisSchema, updateDiagnosisSchema } from './diagnoses.validation';
import {
  createDiagnosisController,
  getDiagnosesByAdmissionController,
  getDiagnosisController,
  updateDiagnosisController,
  confirmDiagnosisController,
} from './diagnoses.controller';

const router = Router();
router.use(authenticate);

router.post('/', authorize('Doctor'), validate(createDiagnosisSchema), createDiagnosisController);
router.get('/admission/:admissionId', authorize('Doctor', 'Nurse', 'LocationAdmin'), getDiagnosesByAdmissionController);
router.get('/:id', authorize('Doctor', 'Nurse', 'LocationAdmin'), getDiagnosisController);
router.put('/:id', authorize('Doctor'), validate(updateDiagnosisSchema), updateDiagnosisController);
router.patch('/:id/confirm', authorize('Doctor'), confirmDiagnosisController);

export default router;

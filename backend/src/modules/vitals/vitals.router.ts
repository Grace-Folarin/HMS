import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createVitalsSchema } from './vitals.validation';
import {
  createVitalsController,
  getVitalsByAdmissionController,
  getVitalController,
} from './vitals.controller';

const router = Router();
router.use(authenticate);

router.post('/', authorize('Nurse', 'LocationAdmin'), validate(createVitalsSchema), createVitalsController);
router.get('/admission/:admissionId', authorize('Nurse', 'Doctor', 'LocationAdmin'), getVitalsByAdmissionController);
router.get('/:id', authorize('Nurse', 'Doctor', 'LocationAdmin'), getVitalController);

export default router;

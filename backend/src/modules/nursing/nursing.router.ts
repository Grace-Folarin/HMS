import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createNursingNoteSchema } from './nursing.validation';
import {
  createNursingNoteController,
  getNursingNotesByAdmissionController,
} from './nursing.controller';

const router = Router();
router.use(authenticate);

router.post('/', authorize('Nurse', 'LocationAdmin'), validate(createNursingNoteSchema), createNursingNoteController);
router.get('/admission/:admissionId', authorize('Nurse', 'Doctor', 'LocationAdmin'), getNursingNotesByAdmissionController);

export default router;

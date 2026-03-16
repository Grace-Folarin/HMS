import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import {
  getMedications,
  getMedication,
  createMedicationController,
  updateMedicationController,
} from './medications.controller';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SuperAdmin', 'LocationAdmin', 'Doctor', 'Pharmacist', 'Nurse', 'Audit'), getMedications);
router.get('/:id', authorize('SuperAdmin', 'LocationAdmin', 'Doctor', 'Pharmacist', 'Nurse', 'Audit'), getMedication);
router.post('/', authorize('SuperAdmin', 'LocationAdmin'), createMedicationController);
router.put('/:id', authorize('SuperAdmin', 'LocationAdmin'), updateMedicationController);

export default router;

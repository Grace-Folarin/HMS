import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import {
  createAdmissionSchema,
  triageAdmissionSchema,
  updateAdmissionSchema,
  dischargeAdmissionSchema,
} from './admissions.validation';
import {
  getAdmissions,
  getAdmission,
  createAdmissionController,
  triageAdmissionController,
  updateAdmissionController,
  dischargeAdmissionController,
} from './admissions.controller';

const router = Router();
router.use(authenticate);

const ALL_CLINICAL = ['Receptionist', 'Nurse', 'Doctor', 'LabTechnician', 'Pharmacist', 'LocationAdmin'] as const;

router.get('/', authorize(...ALL_CLINICAL), getAdmissions);
router.post('/', authorize('Receptionist', 'LocationAdmin'), validate(createAdmissionSchema), createAdmissionController);
router.get('/:id', authorize(...ALL_CLINICAL), getAdmission);
router.put('/:id', authorize('Doctor', 'LocationAdmin'), validate(updateAdmissionSchema), updateAdmissionController);
router.patch('/:id/triage', authorize('Nurse', 'LocationAdmin'), validate(triageAdmissionSchema), triageAdmissionController);
router.patch('/:id/discharge', authorize('Doctor', 'LocationAdmin'), validate(dischargeAdmissionSchema), dischargeAdmissionController);

export default router;

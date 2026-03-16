import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import {
  createWardSchema, updateWardSchema, createBedSchema, updateBedStatusSchema, assignBedSchema,
} from './wards.validation';
import {
  listWardsController, getWardController, createWardController, updateWardController,
  deactivateWardController, activateWardController,
  listBedsController, createBedController, updateBedStatusController,
  assignBedController, releaseBedController,
} from './wards.controller';

const router = Router();
router.use(authenticate);

const ALL_CLINICAL = ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor'] as const;
const ADMIN        = ['SuperAdmin', 'LocationAdmin'] as const;
const CLINICAL_OPS = ['SuperAdmin', 'LocationAdmin', 'Receptionist', 'Nurse', 'Doctor'] as const;

// Ward routes
router.get('/',                  authorize(...ALL_CLINICAL),  listWardsController);
router.post('/',                 authorize(...ADMIN),          validate(createWardSchema), createWardController);
router.get('/:id',               authorize(...ALL_CLINICAL),  getWardController);
router.put('/:id',               authorize(...ADMIN),          validate(updateWardSchema), updateWardController);
router.patch('/:id/deactivate',  authorize(...ADMIN),          deactivateWardController);
router.patch('/:id/activate',    authorize(...ADMIN),          activateWardController);

// Bed routes (nested under ward)
router.get('/:id/beds',          authorize(...ALL_CLINICAL),  listBedsController);
router.post('/:id/beds',         authorize(...ADMIN),          validate(createBedSchema), createBedController);

export default router;

// ── Flat bed router (mounted at /beds) ────────────────────────────────────

export const bedRouter = Router();
bedRouter.use(authenticate);

bedRouter.patch('/:id/status',  authorize(...CLINICAL_OPS), validate(updateBedStatusSchema), updateBedStatusController);
bedRouter.patch('/:id/assign',  authorize(...CLINICAL_OPS), validate(assignBedSchema),       assignBedController);
bedRouter.patch('/:id/release', authorize(...CLINICAL_OPS), releaseBedController);

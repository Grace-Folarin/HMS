import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createLocationSchema, updateLocationSchema } from './locations.validation';
import {
  listLocationsController,
  getLocationController,
  createLocationController,
  updateLocationController,
  deactivateLocationController,
  activateLocationController,
} from './locations.controller';

const router = Router();
router.use(authenticate);

// All authenticated users can list/view locations (needed for dropdowns)
router.get('/',    listLocationsController);
router.get('/:id', getLocationController);

// Only SuperAdmin can create/modify
router.post(  '/',                  authorize('SuperAdmin'), validate(createLocationSchema), createLocationController);
router.put(   '/:id',               authorize('SuperAdmin'), validate(updateLocationSchema), updateLocationController);
router.patch( '/:id/deactivate',    authorize('SuperAdmin'), deactivateLocationController);
router.patch( '/:id/activate',      authorize('SuperAdmin'), activateLocationController);

export default router;

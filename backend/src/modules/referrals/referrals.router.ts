import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createReferralSchema, updateReferralStatusSchema } from './referrals.validation';
import {
  listReferralsController, getReferralController,
  createReferralController, updateReferralStatusController,
} from './referrals.controller';

const router = Router();
router.use(authenticate);

const VIEWERS  = ['SuperAdmin', 'LocationAdmin', 'Doctor', 'Nurse'] as const;
const CREATORS = ['SuperAdmin', 'LocationAdmin', 'Doctor'] as const;
const UPDATERS = ['SuperAdmin', 'LocationAdmin', 'Doctor'] as const;

router.get('/',          authorize(...VIEWERS),  listReferralsController);
router.post('/',         authorize(...CREATORS), validate(createReferralSchema), createReferralController);
router.get('/:id',       authorize(...VIEWERS),  getReferralController);
router.patch('/:id/status', authorize(...UPDATERS), validate(updateReferralStatusSchema), updateReferralStatusController);

export default router;

import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { getDashboard, getPatientDashboardController } from './dashboard.controller';

const router = Router();
router.use(authenticate);
router.get('/patient', authorize('Patient'), getPatientDashboardController);
router.get('/', getDashboard);

export default router;

import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import {
  overviewReportController,
  revenueReportController,
  admissionsReportController,
  labReportController,
  medicationsReportController,
} from './reports.controller';

const router = Router();

router.use(authenticate);
router.use(authorize('LocationAdmin', 'SuperAdmin', 'Audit', 'HR'));

router.get('/overview',    overviewReportController);
router.get('/revenue',     revenueReportController);
router.get('/admissions',  admissionsReportController);
router.get('/lab',         labReportController);
router.get('/medications', medicationsReportController);

export default router;

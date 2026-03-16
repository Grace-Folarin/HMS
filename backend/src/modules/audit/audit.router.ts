import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { listAuditLogsController } from './audit.controller';

const router = Router();

router.use(authenticate);
router.use(authorize('LocationAdmin', 'SuperAdmin', 'Audit'));

router.get('/', listAuditLogsController);

export default router;

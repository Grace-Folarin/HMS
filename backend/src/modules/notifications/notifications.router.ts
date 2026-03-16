import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import {
  listNotificationsController, getUnreadCountController,
  markAsReadController, markAllReadController,
} from './notifications.controller';

const router = Router();
router.use(authenticate);

// All authenticated users can manage their own notifications
router.get('/',                listNotificationsController);
router.get('/unread-count',    getUnreadCountController);
router.patch('/read-all',      markAllReadController);
router.patch('/:id/read',      markAsReadController);

export default router;

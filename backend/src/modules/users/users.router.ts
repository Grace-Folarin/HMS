import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createUserSchema, updateUserSchema } from './users.validation';
import {
  getUsers,
  getUser,
  createUserController,
  updateUserController,
  deactivateUserController,
  getUsersByRoleController,
} from './users.controller';

const router = Router();

router.use(authenticate);

router.get('/', authorize('SuperAdmin', 'LocationAdmin', 'HR'), getUsers);
router.post('/', authorize('SuperAdmin', 'LocationAdmin'), validate(createUserSchema), createUserController);
router.get('/role/:role', authorize('SuperAdmin', 'LocationAdmin', 'Receptionist', 'Doctor', 'Nurse', 'Patient', 'HR'), getUsersByRoleController);
router.get('/:id', authorize('SuperAdmin', 'LocationAdmin', 'HR'), getUser);
router.put('/:id', authorize('SuperAdmin', 'LocationAdmin'), validate(updateUserSchema), updateUserController);
router.patch('/:id/deactivate', authorize('SuperAdmin', 'LocationAdmin'), deactivateUserController);

export default router;

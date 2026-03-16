import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createItemSchema, updateItemSchema, transactionSchema } from './inventory.validation';
import {
  listItemsController, getItemController, createItemController, updateItemController,
  toggleItemController, addTransactionController, listTransactionsController,
} from './inventory.controller';

const router = Router();
router.use(authenticate);

const VIEWERS = ['SuperAdmin', 'LocationAdmin', 'Pharmacist', 'Nurse', 'Doctor', 'Audit'] as const;
const ADMINS  = ['SuperAdmin', 'LocationAdmin', 'Audit'] as const;
const TXN_OPS = ['SuperAdmin', 'LocationAdmin', 'Pharmacist', 'Nurse', 'Audit'] as const;

router.get('/',                        authorize(...VIEWERS),  listItemsController);
router.post('/',                       authorize(...ADMINS),   validate(createItemSchema), createItemController);
router.get('/:id',                     authorize(...VIEWERS),  getItemController);
router.put('/:id',                     authorize(...ADMINS),   validate(updateItemSchema), updateItemController);
router.patch('/:id/toggle',            authorize(...ADMINS),   toggleItemController);
router.get('/:id/transactions',        authorize(...VIEWERS),  listTransactionsController);
router.post('/:id/transactions',       authorize(...TXN_OPS),  validate(transactionSchema), addTransactionController);

export default router;

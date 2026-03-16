import { z } from 'zod';

export const createItemSchema = z.object({
  name:          z.string().min(2, 'Name required'),
  category:      z.string().min(1).max(100).default('General'),
  unit:          z.string().min(1).max(50).default('units'),
  current_stock: z.number().min(0).default(0),
  min_stock:     z.number().min(0).default(0),
  unit_cost:     z.number().min(0).default(0),
  supplier:      z.string().max(200).optional(),
});

export const updateItemSchema = z.object({
  name:      z.string().min(2).optional(),
  category:  z.string().min(1).max(100).optional(),
  unit:      z.string().min(1).max(50).optional(),
  min_stock: z.number().min(0).optional(),
  unit_cost: z.number().min(0).optional(),
  supplier:  z.string().max(200).optional(),
});

export const transactionSchema = z.object({
  transaction_type: z.enum(['Received','Dispensed','Adjusted','Expired','Returned']),
  quantity:         z.number().positive('Quantity must be positive'),
  reference:        z.string().max(200).optional(),
  notes:            z.string().optional(),
});

export type CreateItemDto    = z.infer<typeof createItemSchema>;
export type UpdateItemDto    = z.infer<typeof updateItemSchema>;
export type TransactionDto   = z.infer<typeof transactionSchema>;

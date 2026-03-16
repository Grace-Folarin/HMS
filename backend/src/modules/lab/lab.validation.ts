import { z } from 'zod';

export const createLabOrderSchema = z.object({
  admission_id:   z.number().int().positive().optional(),
  appointment_id: z.number().int().positive().optional(),
  test_name:      z.string().min(1, 'Test name is required'),
  test_code:      z.string().max(50).optional(),
  category:       z.string().max(100).optional(),
  priority:       z.enum(['Routine', 'Urgent', 'STAT']).default('Routine'),
  clinical_notes: z.string().optional(),
  price:          z.number().min(0).default(0),
}).refine(
  (d) => d.admission_id !== undefined || d.appointment_id !== undefined,
  { message: 'Either admission_id or appointment_id is required', path: ['admission_id'] },
);

export const addLabResultSchema = z.object({
  result_value:    z.string().min(1, 'Result value is required'),
  reference_range: z.string().max(200).optional(),
  unit:            z.string().max(50).optional(),
  interpretation:  z.enum(['Normal', 'Low', 'High', 'Critical']).optional(),
  notes:           z.string().optional(),
});

export type CreateLabOrderDto = z.infer<typeof createLabOrderSchema>;
export type AddLabResultDto  = z.infer<typeof addLabResultSchema>;

import { z } from 'zod';

export const createWardSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  code: z.string().min(1).max(20),
  type: z.enum(['General','ICU','Maternity','Paediatrics','Surgery','Emergency','Private','Other']).default('General'),
  total_beds: z.number().int().min(0).max(500).default(0),
});

export const updateWardSchema = z.object({
  name:       z.string().min(2).optional(),
  type:       z.enum(['General','ICU','Maternity','Paediatrics','Surgery','Emergency','Private','Other']).optional(),
  total_beds: z.number().int().min(0).max(500).optional(),
});

export const createBedSchema = z.object({
  bed_number: z.string().min(1).max(20),
  notes:      z.string().max(255).optional(),
});

export const updateBedStatusSchema = z.object({
  status: z.enum(['Available','Occupied','Maintenance','Reserved']),
  notes:  z.string().max(255).optional(),
});

export const assignBedSchema = z.object({
  admission_id: z.number().int().positive(),
});

export type CreateWardDto      = z.infer<typeof createWardSchema>;
export type UpdateWardDto      = z.infer<typeof updateWardSchema>;
export type CreateBedDto       = z.infer<typeof createBedSchema>;
export type UpdateBedStatusDto = z.infer<typeof updateBedStatusSchema>;
export type AssignBedDto       = z.infer<typeof assignBedSchema>;

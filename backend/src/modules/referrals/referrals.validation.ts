import { z } from 'zod';

export const createReferralSchema = z.object({
  patient_id:       z.number().int().positive(),
  admission_id:     z.number().int().positive().optional(),
  referral_type:    z.enum(['Internal', 'External']),
  to_doctor_id:     z.number().int().positive().optional(),
  to_location_id:   z.number().int().positive().optional(),
  to_facility_name: z.string().max(200).optional(),
  specialty:        z.string().max(100).optional(),
  reason:           z.string().min(5, 'Reason must be at least 5 characters'),
  urgency:          z.enum(['Routine', 'Urgent', 'Emergency']).default('Routine'),
  clinical_summary: z.string().optional(),
});

export const updateReferralStatusSchema = z.object({
  status:         z.enum(['Accepted', 'Rejected', 'Completed', 'Cancelled']),
  response_notes: z.string().optional(),
});

export type CreateReferralDto      = z.infer<typeof createReferralSchema>;
export type UpdateReferralStatusDto = z.infer<typeof updateReferralStatusSchema>;

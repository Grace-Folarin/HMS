import { z } from 'zod';

export const createAdmissionSchema = z.object({
  patient_id: z.number().int().positive(),
  chief_complaint: z.string().min(1, 'Chief complaint is required'),
  triage_level: z
    .enum(['Critical', 'Emergent', 'Urgent', 'Less Urgent', 'Non Urgent'])
    .default('Urgent'),
  ward: z.string().max(100).optional(),
  bed_number: z.string().max(20).optional(),
  attending_doctor_id: z.number().int().positive().optional(),
  triage_notes: z.string().optional(),
});

export const triageAdmissionSchema = z.object({
  triage_level: z.enum(['Critical', 'Emergent', 'Urgent', 'Less Urgent', 'Non Urgent']),
  triage_notes: z.string().optional(),
  ward: z.string().max(100).optional(),
  bed_number: z.string().max(20).optional(),
  attending_doctor_id: z.number().int().positive().optional(),
});

export const updateAdmissionSchema = z.object({
  ward: z.string().max(100).optional(),
  bed_number: z.string().max(20).optional(),
  attending_doctor_id: z.number().int().positive().optional(),
});

export const dischargeAdmissionSchema = z.object({
  discharge_summary: z.string().min(1, 'Discharge summary is required'),
});

export type CreateAdmissionDto = z.infer<typeof createAdmissionSchema>;
export type TriageAdmissionDto = z.infer<typeof triageAdmissionSchema>;
export type UpdateAdmissionDto = z.infer<typeof updateAdmissionSchema>;
export type DischargeAdmissionDto = z.infer<typeof dischargeAdmissionSchema>;

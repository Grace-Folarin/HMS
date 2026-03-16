import { z } from 'zod';

export const createPrescriptionSchema = z.object({
  admission_id:  z.number().int().positive().optional(),
  appointment_id: z.number().int().positive().optional(),
  medication_id: z.number().int().positive(),
  diagnosis_id:  z.number().int().positive().optional(),
  dosage:        z.string().min(1, 'Dosage is required'),
  frequency:     z.string().min(1, 'Frequency is required'),
  duration:      z.string().min(1, 'Duration is required'),
  route:         z.enum(['Oral', 'IV', 'IM', 'SC', 'Topical', 'Inhalation', 'Other']).default('Oral'),
  instructions:  z.string().optional(),
  special_notes: z.string().optional(),
  quantity:      z.number().int().min(1).default(1),
}).refine(
  (d) => d.admission_id !== undefined || d.appointment_id !== undefined,
  { message: 'Either admission_id or appointment_id is required', path: ['admission_id'] },
);

export type CreatePrescriptionDto = z.infer<typeof createPrescriptionSchema>;

import { z } from 'zod';

export const createDiagnosisSchema = z.object({
  admissionId: z.number().int().positive(),
  patientId: z.number().int().positive(),
  diagnosisName: z.string().min(1),
  type: z.enum(['Primary', 'Secondary', 'Tertiary', 'Differential']).default('Primary'),
  icd10Code: z.string().max(10).optional(),
  consultationNotes: z.string().optional(),
  plan: z.string().optional(),
});

export const updateDiagnosisSchema = createDiagnosisSchema.partial().omit({
  admissionId: true,
  patientId: true,
});

export type CreateDiagnosisDto = z.infer<typeof createDiagnosisSchema>;
export type UpdateDiagnosisDto = z.infer<typeof updateDiagnosisSchema>;

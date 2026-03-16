import { z } from 'zod';

export const createVitalsSchema = z.object({
  admissionId: z.number().int().positive(),
  patientId: z.number().int().positive(),
  temperatureC: z.number().min(30).max(45).optional(),
  pulseBpm: z.number().int().min(0).max(300).optional(),
  respirationRpm: z.number().int().min(0).max(100).optional(),
  bpSystolic: z.number().int().min(0).max(300).optional(),
  bpDiastolic: z.number().int().min(0).max(200).optional(),
  spo2Percent: z.number().min(0).max(100).optional(),
  weightKg: z.number().min(0).max(500).optional(),
  heightCm: z.number().min(0).max(300).optional(),
  painScore: z.number().int().min(0).max(10).optional(),
  notes: z.string().optional(),
  recordedAt: z.string().optional(),
});

export type CreateVitalsDto = z.infer<typeof createVitalsSchema>;

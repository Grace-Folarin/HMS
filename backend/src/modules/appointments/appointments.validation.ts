import { z } from 'zod';

// ─── Shared status enum ────────────────────────────────────────────────────────
export const appointmentStatusEnum = z.enum([
  'Pending',
  'Scheduled',
  'Confirmed',
  'In Progress',
  'Completed',
  'Cancelled',
  'No Show',
  'Rescheduled',
]);

export const appointmentSourceEnum = z.enum([
  'Receptionist',
  'Patient',
  'Doctor',
  'Walk-in',
]);

// ─── Create ───────────────────────────────────────────────────────────────────
export const createAppointmentSchema = z.object({
  patient_id:       z.number().int().positive().optional(), // omitted when Patient role books for themselves
  doctor_id:        z.number().int().positive(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  appointment_time: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM'),
  duration_minutes: z.number().int().min(5).max(480).default(30),
  type:             z.enum(['Consultation', 'Follow-up', 'Procedure', 'Lab Review', 'Other']).default('Consultation'),
  source:           appointmentSourceEnum.default('Receptionist'),
  case_id:          z.number().int().positive().optional(),
  reason:           z.string().optional(),
  notes:            z.string().optional(),
});

// ─── Update (general patch) ───────────────────────────────────────────────────
export const updateAppointmentSchema = z.object({
  status:           appointmentStatusEnum.optional(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  appointment_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  duration_minutes: z.number().int().min(5).max(480).optional(),
  notes:            z.string().optional(),
  case_id:          z.number().int().positive().nullable().optional(),
});

// ─── Cancel ───────────────────────────────────────────────────────────────────
export const cancelAppointmentSchema = z.object({
  cancellation_reason: z.string().min(3, 'Cancellation reason is required'),
});

// ─── Reschedule ───────────────────────────────────────────────────────────────
export const rescheduleAppointmentSchema = z.object({
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  appointment_time: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM'),
  reschedule_reason: z.string().optional(),
});

// ─── Transfer ─────────────────────────────────────────────────────────────────
export const transferAppointmentSchema = z.object({
  transferred_to_doctor_id: z.number().int().positive(),
  transfer_reason: z.string().optional(),
});

// ─── Appointment Vitals (Receptionist / Nurse) ────────────────────────────────
export const appointmentVitalsSchema = z.object({
  temperature:      z.number().min(30).max(45).optional(),
  pulse:            z.number().int().min(20).max(300).optional(),
  respiration_rate: z.number().int().min(5).max(60).optional(),
  systolic_bp:      z.number().int().min(50).max(300).optional(),
  diastolic_bp:     z.number().int().min(30).max(200).optional(),
  spo2:             z.number().int().min(50).max(100).optional(),
  weight:           z.number().min(1).max(500).optional(),
  height:           z.number().min(30).max(250).optional(),
  pain_score:       z.number().int().min(0).max(10).optional(),
  notes:            z.string().optional(),
});

// ─── Appointment Findings (Doctor) ────────────────────────────────────────────
export const appointmentFindingsSchema = z.object({
  chief_complaint:   z.string().optional(),
  examination_notes: z.string().optional(),
  diagnosis:         z.string().optional(),
  treatment_plan:    z.string().optional(),
  follow_up_notes:   z.string().optional(),
}).refine(
  (d) => Object.values(d).some((v) => typeof v === 'string' && v.trim().length > 0),
  { message: 'At least one findings field is required' },
);

// ─── Inferred types ───────────────────────────────────────────────────────────
export type CreateAppointmentDto     = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentDto     = z.infer<typeof updateAppointmentSchema>;
export type CancelAppointmentDto     = z.infer<typeof cancelAppointmentSchema>;
export type RescheduleAppointmentDto = z.infer<typeof rescheduleAppointmentSchema>;
export type TransferAppointmentDto   = z.infer<typeof transferAppointmentSchema>;
export type AppointmentVitalsDto     = z.infer<typeof appointmentVitalsSchema>;
export type AppointmentFindingsDto   = z.infer<typeof appointmentFindingsSchema>;

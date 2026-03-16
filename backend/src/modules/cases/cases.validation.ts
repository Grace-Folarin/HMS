import { z } from 'zod';

// ─── Case ─────────────────────────────────────────────────────────────────────

export const caseTypeEnum = z.enum([
  'Diagnosis Confirmation',
  'Differential Diagnosis',
  'Chronic Management',
  'Post-operative',
  'Other',
]);

export const casePriorityEnum = z.enum(['Routine', 'Urgent', 'Critical']);

export const caseStatusEnum = z.enum([
  'Active',
  'Under Investigation',
  'Awaiting Test Results',
  'Pending Review',
  'Resolved',
  'Referred',
  'Closed',
]);

export const createCaseSchema = z.object({
  patient_id:            z.number().int().positive(),
  title:                 z.string().min(3).max(255),
  case_type:             caseTypeEnum.default('Differential Diagnosis'),
  priority:              casePriorityEnum.default('Routine'),
  initial_symptoms:      z.string().min(3),
  preliminary_assessment: z.string().optional(),
  investigation_plan:    z.string().optional(),
});

export const updateCaseSchema = z.object({
  title:                 z.string().min(3).max(255).optional(),
  case_type:             caseTypeEnum.optional(),
  priority:              casePriorityEnum.optional(),
  status:                caseStatusEnum.optional(),
  preliminary_assessment: z.string().optional(),
  investigation_plan:    z.string().optional(),
  final_diagnosis:       z.string().optional(),
  resolution_notes:      z.string().optional(),
});

// ─── Case Notes ───────────────────────────────────────────────────────────────

export const caseNoteTypeEnum = z.enum([
  'Progress Note',
  'Test Result',
  'Consultation',
  'Treatment Update',
  'Status Change',
  'General',
]);

export const createCaseNoteSchema = z.object({
  note_type:  caseNoteTypeEnum.default('General'),
  content:    z.string().min(1),
  is_private: z.boolean().default(false),
});

// ─── Case Consultations ───────────────────────────────────────────────────────

export const createConsultationSchema = z.object({
  consultant_id: z.number().int().positive(),
  request_notes: z.string().min(3),
});

export const respondConsultationSchema = z.object({
  response_notes: z.string().min(3),
  status: z.enum(['Accepted', 'Completed', 'Declined']),
});

// ─── Inferred types ───────────────────────────────────────────────────────────
export type CreateCaseDto           = z.infer<typeof createCaseSchema>;
export type UpdateCaseDto           = z.infer<typeof updateCaseSchema>;
export type CreateCaseNoteDto       = z.infer<typeof createCaseNoteSchema>;
export type CreateConsultationDto   = z.infer<typeof createConsultationSchema>;
export type RespondConsultationDto  = z.infer<typeof respondConsultationSchema>;

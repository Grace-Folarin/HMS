import { z } from 'zod';

const NOTE_TYPES = ['General', 'Shift Handover', 'Medication Admin', 'Wound Care', 'Observation', 'Other'] as const;

// Accepts camelCase (admissionId) or snake_case (admission_id); 'note' as alias for 'content'
export const createNursingNoteSchema = z.object({
  admissionId: z.number().int().positive().optional(),
  admission_id: z.number().int().positive().optional(),
  noteType: z.enum(NOTE_TYPES).optional(),
  note_type: z.enum(NOTE_TYPES).optional(),
  content: z.string().min(1).optional(),
  note: z.string().min(1).optional(),
  recordedAt: z.string().optional(),
}).transform((d) => ({
  admissionId: (d.admissionId ?? d.admission_id) as number,
  noteType: d.noteType ?? d.note_type ?? 'General',
  content: d.content ?? d.note ?? '',
  recordedAt: d.recordedAt,
})).refine((d) => d.admissionId > 0, { message: 'admissionId is required', path: ['admissionId'] })
  .refine((d) => d.content.length > 0, { message: 'Note content is required', path: ['content'] });

export type CreateNursingNoteDto = {
  admissionId: number;
  noteType: string;
  content: string;
  recordedAt?: string;
};

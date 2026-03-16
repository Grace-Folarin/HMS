import { api } from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  Case,
  CaseNote,
  CaseConsultation,
  Appointment,
} from '../types';

export const casesApi = {
  // ── Cases ───────────────────────────────────────────────────────────────────
  list: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    priority?: string;
    patient_id?: number;
    doctor_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page)       qs.set('page',       String(params.page));
    if (params?.limit)      qs.set('limit',      String(params.limit));
    if (params?.status)     qs.set('status',     params.status);
    if (params?.priority)   qs.set('priority',   params.priority);
    if (params?.patient_id) qs.set('patient_id', String(params.patient_id));
    if (params?.doctor_id)  qs.set('doctor_id',  String(params.doctor_id));
    return api.get<PaginatedResponse<Case>>(`/cases?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<Case>>(`/cases/${id}`),

  create: (data: {
    patient_id: number;
    title: string;
    case_type?: Case['case_type'];
    priority?: Case['priority'];
    initial_symptoms: string;
    preliminary_assessment?: string;
    investigation_plan?: string;
  }) => api.post<ApiResponse<Case>>('/cases', data),

  update: (id: number, data: {
    title?: string;
    case_type?: Case['case_type'];
    priority?: Case['priority'];
    status?: Case['status'];
    preliminary_assessment?: string;
    investigation_plan?: string;
    final_diagnosis?: string;
    resolution_notes?: string;
  }) => api.patch<ApiResponse<Case>>(`/cases/${id}`, data),

  close: (id: number) =>
    api.patch<ApiResponse<Case>>(`/cases/${id}/close`, {}),

  // ── Case Notes ──────────────────────────────────────────────────────────────
  listNotes: (caseId: number) =>
    api.get<ApiResponse<CaseNote[]>>(`/cases/${caseId}/notes`),

  addNote: (caseId: number, data: {
    note_type?: CaseNote['note_type'];
    content: string;
    is_private?: boolean;
  }) => api.post<ApiResponse<CaseNote>>(`/cases/${caseId}/notes`, data),

  // ── Consultations ───────────────────────────────────────────────────────────
  listConsultations: (caseId: number) =>
    api.get<ApiResponse<CaseConsultation[]>>(`/cases/${caseId}/consultations`),

  requestConsultation: (caseId: number, data: {
    consultant_id: number;
    request_notes: string;
  }) => api.post<ApiResponse<CaseConsultation>>(`/cases/${caseId}/consultations`, data),

  respondConsultation: (caseId: number, consultationId: number, data: {
    response_notes: string;
    status: 'Accepted' | 'Completed' | 'Declined';
  }) => api.patch<ApiResponse<CaseConsultation>>(`/cases/${caseId}/consultations/${consultationId}`, data),

  // ── Linked Appointments ─────────────────────────────────────────────────────
  getAppointments: (caseId: number) =>
    api.get<ApiResponse<Appointment[]>>(`/cases/${caseId}/appointments`),
};

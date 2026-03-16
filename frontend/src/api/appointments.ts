import { api } from './client';
import type { ApiResponse, PaginatedResponse, Appointment, AppointmentStatus, AppointmentSource, AppointmentVitals, AppointmentFindings } from '../types';

export const appointmentsApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    date?: string;
    doctor_id?: number;
    patient_id?: number;
    case_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page)       qs.set('page',       String(params.page));
    if (params?.limit)      qs.set('limit',      String(params.limit));
    if (params?.status)     qs.set('status',     params.status);
    if (params?.date)       qs.set('date',       params.date);
    if (params?.doctor_id)  qs.set('doctor_id',  String(params.doctor_id));
    if (params?.patient_id) qs.set('patient_id', String(params.patient_id));
    if (params?.case_id)    qs.set('case_id',    String(params.case_id));
    return api.get<PaginatedResponse<Appointment>>(`/appointments?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<Appointment>>(`/appointments/${id}`),

  create: (data: {
    patient_id?: number;
    doctor_id: number;
    appointment_date: string;
    appointment_time: string;
    duration_minutes?: number;
    type?: Appointment['type'];
    source?: AppointmentSource;
    case_id?: number;
    reason?: string;
    notes?: string;
  }) => api.post<ApiResponse<Appointment>>('/appointments', data),

  update: (id: number, data: {
    status?: AppointmentStatus;
    appointment_date?: string;
    appointment_time?: string;
    duration_minutes?: number;
    notes?: string;
    case_id?: number | null;
  }) => api.patch<ApiResponse<Appointment>>(`/appointments/${id}`, data),

  cancel: (id: number, cancellation_reason: string) =>
    api.patch<ApiResponse<Appointment>>(`/appointments/${id}/cancel`, { cancellation_reason }),

  reschedule: (id: number, data: {
    appointment_date: string;
    appointment_time: string;
    reschedule_reason?: string;
  }) => api.patch<ApiResponse<Appointment>>(`/appointments/${id}/reschedule`, data),

  transfer: (id: number, data: {
    transferred_to_doctor_id: number;
    transfer_reason?: string;
  }) => api.patch<ApiResponse<Appointment>>(`/appointments/${id}/transfer`, data),

  // ── Vitals ────────────────────────────────────────────────────────────────

  getVitals: (id: number) =>
    api.get<ApiResponse<AppointmentVitals | null>>(`/appointments/${id}/vitals`),

  recordVitals: (id: number, data: {
    temperature?: number;
    pulse?: number;
    respiration_rate?: number;
    systolic_bp?: number;
    diastolic_bp?: number;
    spo2?: number;
    weight?: number;
    height?: number;
    pain_score?: number;
    notes?: string;
  }) => api.post<ApiResponse<AppointmentVitals>>(`/appointments/${id}/vitals`, data),

  // ── Findings ──────────────────────────────────────────────────────────────

  getFindings: (id: number) =>
    api.get<ApiResponse<AppointmentFindings | null>>(`/appointments/${id}/findings`),

  addFindings: (id: number, data: {
    chief_complaint?: string;
    examination_notes?: string;
    diagnosis?: string;
    treatment_plan?: string;
    follow_up_notes?: string;
  }) => api.post<ApiResponse<AppointmentFindings>>(`/appointments/${id}/findings`, data),

  updateFindings: (id: number, data: {
    chief_complaint?: string;
    examination_notes?: string;
    diagnosis?: string;
    treatment_plan?: string;
    follow_up_notes?: string;
  }) => api.patch<ApiResponse<AppointmentFindings>>(`/appointments/${id}/findings`, data),

  // ── Patient appointment history ───────────────────────────────────────────

  getHistory: (id: number) =>
    api.get<ApiResponse<any[]>>(`/appointments/${id}/history`),
};

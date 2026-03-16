import { api } from './client';
import type { ApiResponse, PaginatedResponse, Prescription } from '../types';

export const prescriptionsApi = {
  getByAdmission: (admissionId: number) =>
    api.get<ApiResponse<Prescription[]>>(`/prescriptions/admission/${admissionId}`),

  getByAppointment: (apptId: number) =>
    api.get<ApiResponse<Prescription[]>>(`/prescriptions/appointment/${apptId}`),

  listPending: (params?: { page?: number; limit?: number; location_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    return api.get<PaginatedResponse<Prescription>>(`/prescriptions/pending?${qs}`);
  },

  getById: (id: number) => api.get<ApiResponse<Prescription>>(`/prescriptions/${id}`),

  create: (data: {
    admission_id?: number;
    appointment_id?: number;
    medication_id: number;
    dosage: string;
    frequency: string;
    duration: string;
    route: string;
    diagnosis_id?: number;
    instructions?: string;
    special_notes?: string;
    quantity?: number;
  }) => api.post<ApiResponse<Prescription>>('/prescriptions', data),

  dispense: (id: number) =>
    api.patch<ApiResponse<Prescription>>(`/prescriptions/${id}/dispense`, {}),

  cancel: (id: number) =>
    api.patch<ApiResponse<Prescription>>(`/prescriptions/${id}/cancel`, {}),
};

import { api } from './client';
import type { ApiResponse, PaginatedResponse, Admission } from '../types';

export const admissionsApi = {
  list: (params?: { page?: number; limit?: number; status?: string; location_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    return api.get<PaginatedResponse<Admission>>(`/admissions?${qs}`);
  },

  getById: (id: number) => api.get<ApiResponse<Admission>>(`/admissions/${id}`),

  create: (data: Pick<Admission, 'patient_id' | 'chief_complaint' | 'location_id'>) =>
    api.post<ApiResponse<Admission>>('/admissions', data),

  triage: (id: number, data: { triage_level: string; ward?: string; bed_number?: string; attending_doctor_id?: number }) =>
    api.patch<ApiResponse<Admission>>(`/admissions/${id}/triage`, data),

  update: (id: number, data: Partial<Admission>) =>
    api.put<ApiResponse<Admission>>(`/admissions/${id}`, data),

  discharge: (id: number, data: { discharge_summary: string }) =>
    api.patch<ApiResponse<Admission>>(`/admissions/${id}/discharge`, data),
};

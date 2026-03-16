import { api } from './client';
import type { ApiResponse, PaginatedResponse, Patient, TimelineEvent } from '../types';

export const patientsApi = {
  list: (params?: { page?: number; limit?: number; search?: string; location_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    return api.get<PaginatedResponse<Patient>>(`/patients?${qs}`);
  },

  getById: (id: number) => api.get<ApiResponse<Patient>>(`/patients/${id}`),

  create: (data: Omit<Patient, 'id' | 'mrn' | 'created_at'>) =>
    api.post<ApiResponse<Patient>>('/patients', data),

  update: (id: number, data: Partial<Patient>) =>
    api.put<ApiResponse<Patient>>(`/patients/${id}`, data),

  getAdmissions: (id: number) =>
    api.get<ApiResponse<unknown[]>>(`/patients/${id}/admissions`),

  getTimeline: (id: number) =>
    api.get<ApiResponse<TimelineEvent[]>>(`/patients/${id}/timeline`),

  grantPortalAccess: (id: number, data: { email: string; password: string }) =>
    api.post<ApiResponse<Patient>>(`/patients/${id}/portal-access`, data),

  updatePortalAccess: (id: number, data: { email?: string; newPassword?: string }) =>
    api.patch<ApiResponse<Patient>>(`/patients/${id}/portal-access`, data),
};

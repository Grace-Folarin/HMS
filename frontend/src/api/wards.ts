import { api } from './client';
import type { ApiResponse, PaginatedResponse, Ward, Bed } from '../types';

export const wardsApi = {
  list: (params?: { page?: number; limit?: number; is_active?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.page      != null) qs.set('page',      String(params.page));
    if (params?.limit     != null) qs.set('limit',     String(params.limit));
    if (params?.is_active != null) qs.set('is_active', String(params.is_active));
    return api.get<PaginatedResponse<Ward>>(`/wards?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<Ward>>(`/wards/${id}`),

  create: (data: {
    name: string;
    code: string;
    type?: Ward['type'];
    total_beds?: number;
  }) => api.post<ApiResponse<Ward>>('/wards', data),

  update: (id: number, data: {
    name?: string;
    code?: string;
    type?: Ward['type'];
    total_beds?: number;
  }) => api.put<ApiResponse<Ward>>(`/wards/${id}`, data),

  deactivate: (id: number) =>
    api.patch<ApiResponse<Ward>>(`/wards/${id}/deactivate`, {}),

  activate: (id: number) =>
    api.patch<ApiResponse<Ward>>(`/wards/${id}/activate`, {}),

  listBeds: (wardId: number) =>
    api.get<ApiResponse<Bed[]>>(`/wards/${wardId}/beds`),

  createBed: (wardId: number, data: { bed_number: string; notes?: string }) =>
    api.post<ApiResponse<Bed>>(`/wards/${wardId}/beds`, data),

  updateBedStatus: (bedId: number, data: { status: Bed['status'] }) =>
    api.patch<ApiResponse<Bed>>(`/beds/${bedId}/status`, data),

  assignBed: (bedId: number, data: { admission_id: number }) =>
    api.patch<ApiResponse<Bed>>(`/beds/${bedId}/assign`, data),

  releaseBed: (bedId: number) =>
    api.patch<ApiResponse<Bed>>(`/beds/${bedId}/release`, {}),
};

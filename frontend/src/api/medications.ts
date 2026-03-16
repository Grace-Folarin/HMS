import { api } from './client';
import type { ApiResponse, PaginatedResponse, Medication } from '../types';

export const medicationsApi = {
  list: (params?: { page?: number; limit?: number; location_id?: number; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    if (params?.search) qs.set('search', params.search);
    return api.get<PaginatedResponse<Medication>>(`/medications?${qs}`);
  },

  getById: (id: number) => api.get<ApiResponse<Medication>>(`/medications/${id}`),

  create: (data: Omit<Medication, 'id' | 'created_at'>) =>
    api.post<ApiResponse<Medication>>('/medications', data),

  update: (id: number, data: Partial<Medication>) =>
    api.put<ApiResponse<Medication>>(`/medications/${id}`, data),
};

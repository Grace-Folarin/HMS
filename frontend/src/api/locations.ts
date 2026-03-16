import { api } from './client';
import type { ApiResponse, PaginatedResponse, Location } from '../types';

export const locationsApi = {
  list: (params?: { page?: number; limit?: number; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page)  qs.set('page',  String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.q)     qs.set('q',     params.q);
    return api.get<PaginatedResponse<Location>>(`/locations?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<Location>>(`/locations/${id}`),

  create: (data: {
    name: string;
    code: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    phone?: string;
    email?: string;
  }) => api.post<ApiResponse<Location>>('/locations', data),

  update: (id: number, data: Partial<{
    name: string;
    code: string;
    address: string;
    city: string;
    state: string;
    country: string;
    phone: string;
    email: string;
  }>) => api.put<ApiResponse<Location>>(`/locations/${id}`, data),

  deactivate: (id: number) =>
    api.patch<ApiResponse<Location>>(`/locations/${id}/deactivate`, {}),

  activate: (id: number) =>
    api.patch<ApiResponse<Location>>(`/locations/${id}/activate`, {}),
};

import { api } from './client';
import type { ApiResponse, PaginatedResponse, User } from '../types';

export const usersApi = {
  list: (params?: { page?: number; limit?: number; role?: string; location_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.role) qs.set('role', params.role);
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    return api.get<PaginatedResponse<User>>(`/users?${qs}`);
  },

  getById: (id: number) => api.get<ApiResponse<User>>(`/users/${id}`),

  create: (data: Omit<User, 'id' | 'is_active' | 'last_login' | 'created_at'> & { password: string }) =>
    api.post<ApiResponse<User>>('/users', data),

  update: (id: number, data: Partial<User>) =>
    api.put<ApiResponse<User>>(`/users/${id}`, data),

  deactivate: (id: number) =>
    api.patch<ApiResponse<User>>(`/users/${id}/deactivate`, {}),

  getUsersByRole: (role: string) =>
    api.get<{ data: User[] }>(`/users/role/${role}`),
};

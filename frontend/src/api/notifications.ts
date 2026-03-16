import { api } from './client';
import type { ApiResponse, PaginatedResponse, Notification } from '../types';

export const notificationsApi = {
  list: (params?: { page?: number; limit?: number; unread_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.page        != null) qs.set('page',        String(params.page));
    if (params?.limit       != null) qs.set('limit',       String(params.limit));
    if (params?.unread_only != null) qs.set('unread_only', String(params.unread_only));
    return api.get<PaginatedResponse<Notification>>(`/notifications?${qs}`);
  },

  getUnreadCount: () =>
    api.get<ApiResponse<{ count: number }>>('/notifications/unread-count'),

  markAsRead: (id: number) =>
    api.patch<ApiResponse<null>>(`/notifications/${id}/read`, {}),

  markAllRead: () =>
    api.patch<ApiResponse<null>>('/notifications/read-all', {}),
};

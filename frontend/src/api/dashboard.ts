import { api } from './client';
import type { ApiResponse, DashboardStats } from '../types';

export const dashboardApi = {
  getStats: (location_id?: number) => {
    const qs = location_id ? `?location_id=${location_id}` : '';
    return api.get<ApiResponse<DashboardStats>>(`/dashboard${qs}`);
  },
};

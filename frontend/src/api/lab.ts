import { api } from './client';
import type { ApiResponse, PaginatedResponse, LabOrder } from '../types';

export const labApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    admission_id?: number;
    appointment_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page)           qs.set('page',           String(params.page));
    if (params?.limit)          qs.set('limit',          String(params.limit));
    if (params?.status)         qs.set('status',         params.status);
    if (params?.admission_id)   qs.set('admission_id',   String(params.admission_id));
    if (params?.appointment_id) qs.set('appointment_id', String(params.appointment_id));
    return api.get<PaginatedResponse<LabOrder>>(`/lab?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<LabOrder>>(`/lab/${id}`),

  getByAppointment: (apptId: number) =>
    api.get<ApiResponse<LabOrder[]>>(`/lab/appointment/${apptId}`),

  create: (data: {
    admission_id?: number;
    appointment_id?: number;
    test_name: string;
    test_code?: string;
    category?: string;
    priority?: 'Routine' | 'Urgent' | 'STAT';
    clinical_notes?: string;
    price?: number;
  }) => api.post<ApiResponse<LabOrder>>('/lab', data),

  addResult: (id: number, data: {
    result_value: string;
    reference_range?: string;
    unit?: string;
    interpretation?: 'Normal' | 'Low' | 'High' | 'Critical';
    notes?: string;
  }) => api.post<ApiResponse<LabOrder>>(`/lab/${id}/result`, data),

  updateStatus: (id: number, status: 'In Progress' | 'Cancelled') =>
    api.patch<ApiResponse<LabOrder>>(`/lab/${id}/status`, { status }),
};

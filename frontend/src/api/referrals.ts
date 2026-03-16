import { api } from './client';
import type { ApiResponse, PaginatedResponse, Referral, ReferralStatus } from '../types';

export const referralsApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    status?: ReferralStatus;
    referral_type?: 'Internal' | 'External';
    patient_id?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page          != null) qs.set('page',          String(params.page));
    if (params?.limit         != null) qs.set('limit',         String(params.limit));
    if (params?.status)                qs.set('status',        params.status);
    if (params?.referral_type)         qs.set('referral_type', params.referral_type);
    if (params?.patient_id    != null) qs.set('patient_id',    String(params.patient_id));
    return api.get<PaginatedResponse<Referral>>(`/referrals?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<Referral>>(`/referrals/${id}`),

  create: (data: {
    patient_id: number;
    admission_id?: number;
    referral_type: 'Internal' | 'External';
    to_doctor_id?: number;
    to_location_id?: number;
    to_facility_name?: string;
    specialty?: string;
    reason: string;
    urgency?: 'Routine' | 'Urgent' | 'Emergency';
    clinical_summary?: string;
  }) => api.post<ApiResponse<Referral>>('/referrals', data),

  updateStatus: (id: number, data: {
    status: 'Accepted' | 'Rejected' | 'Completed' | 'Cancelled';
    response_notes?: string;
  }) => api.patch<ApiResponse<Referral>>(`/referrals/${id}/status`, data),
};

import { api } from './client';
import type { ApiResponse, PaginatedResponse, BillingInvoice, AppointmentBill } from '../types';

export const billingApi = {
  list: (params?: { page?: number; limit?: number; payment_status?: string; location_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.payment_status) qs.set('payment_status', params.payment_status);
    if (params?.location_id) qs.set('location_id', String(params.location_id));
    return api.get<PaginatedResponse<BillingInvoice>>(`/billing?${qs}`);
  },

  getByAdmission: (admissionId: number) =>
    api.get<ApiResponse<BillingInvoice>>(`/billing/admission/${admissionId}`),

  getById: (id: number) => api.get<ApiResponse<BillingInvoice>>(`/billing/${id}`),

  create: (data: {
    admission_id: number;
    total_amount: number;
    discount?: number;
    tax?: number;
    notes?: string;
  }) => api.post<ApiResponse<BillingInvoice>>('/billing', data),

  recordPayment: (id: number, data: {
    amount_paid: number;
    payment_method: string;
    insurance_claim_id?: string;
  }) => api.patch<ApiResponse<BillingInvoice>>(`/billing/${id}/payment`, data),

  // ── Appointment Bills ──────────────────────────────────────────────────────

  listAppointmentBills: (params?: { page?: number; limit?: number; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    return api.get<PaginatedResponse<AppointmentBill>>(`/billing/appointment-bills?${qs}`);
  },

  listMyBills: (params?: { page?: number; limit?: number; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    return api.get<PaginatedResponse<AppointmentBill>>(`/billing/appointment-bills/my?${qs}`);
  },

  listAppointmentBillsByAppt: (apptId: number) =>
    api.get<ApiResponse<AppointmentBill[]>>(`/billing/appointment/${apptId}`),

  getAppointmentBillById: (id: number) =>
    api.get<ApiResponse<AppointmentBill>>(`/billing/appointment-bills/${id}`),

  recordAppointmentBillPayment: (id: number, data: {
    amount_paid: number;
    payment_method: string;
    notes?: string;
  }) => api.patch<ApiResponse<AppointmentBill>>(`/billing/appointment-bills/${id}/payment`, data),
};

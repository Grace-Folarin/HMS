import { api } from './client';
import type { ApiResponse, User, WaiverItem } from '../types';

export interface AppointmentApproval {
  id: number;
  appointment_date: string;
  appointment_time: string;
  type: string;
  reason: string | null;
  status: string;
  created_at: string;
  patient_name: string;
  mrn: string;
  staff_category: string;
  doctor_name: string;
  created_by_name: string;
}

export interface CompanyStaffPatient {
  id: number;
  mrn: string;
  first_name: string;
  last_name: string;
  staff_category: string | null;
  gender: string;
  phone: string;
  location_id: number;
  location_name: string;
  registered_date: string;
}

export const STAFF_CATEGORIES = [
  'Casual Staff',
  'Permanent Staff',
  'Officer',
  'Supervisor',
  'Manager',
  'Senior Manager',
  'Executive Director',
  'Director',
  'Group Head',
] as const;

export type StaffCategory = typeof STAFF_CATEGORIES[number];

export const HR_APPROVAL_CATEGORIES: StaffCategory[] = [
  'Casual Staff', 'Permanent Staff', 'Officer', 'Supervisor',
];

export interface PendingPaymentApproval {
  id: number;
  bill_source: 'appointment_bill' | 'billing';
  bill_number: string;
  payment_method: 'HMO' | 'Salary Deduction';
  payment_status: 'Pending HMO' | 'Pending Salary Deduction';
  total_amount: number;
  patient_name: string;
  mrn: string;
  created_at: string;
  generated_by_name: string;
  // appointment bills only
  appointment_date: string | null;
  appointment_time: string | null;
  // admission invoices only
  invoice_number: string | null;
}

export const hrApi = {
  // Hospital staff entitlements (HMO / Salary Deduction)
  listEntitlements: () =>
    api.get<ApiResponse<User[]>>('/hr/entitlements'),

  updateEntitlements: (userId: number, data: { hmo_entitled?: boolean; salary_deduction?: boolean }) =>
    api.patch<ApiResponse<User>>(`/hr/entitlements/${userId}`, data),

  // Waivers
  listPendingWaivers: () =>
    api.get<ApiResponse<WaiverItem[]>>('/hr/waivers'),

  waiveVisit: (type: 'appointment' | 'admission', id: number) =>
    api.post<ApiResponse<{ waived: boolean; type: string; visitId: number }>>(`/hr/waivers/${type}/${id}`, {}),

  // Appointment approvals (lower-tier staff categories)
  listAppointmentApprovals: () =>
    api.get<ApiResponse<AppointmentApproval[]>>('/hr/appointment-approvals'),

  approveAppointment: (id: number) =>
    api.patch<ApiResponse<{ approved: boolean; appointmentId: number }>>(`/hr/appointment-approvals/${id}/approve`, {}),

  rejectAppointment: (id: number, reason: string) =>
    api.patch<ApiResponse<{ rejected: boolean; appointmentId: number }>>(`/hr/appointment-approvals/${id}/reject`, { reason }),

  // Company staff (patients who are company employees)
  listCompanyStaff: () =>
    api.get<ApiResponse<CompanyStaffPatient[]>>('/hr/company-staff'),

  updateCompanyStaffCategory: (patientId: number, staffCategory: string | null) =>
    api.patch<ApiResponse<CompanyStaffPatient>>(`/hr/company-staff/${patientId}/category`, { staff_category: staffCategory }),

  // HMO and Salary Deduction payment approvals
  listPaymentApprovals: () =>
    api.get<ApiResponse<PendingPaymentApproval[]>>('/hr/payment-approvals'),

  approvePayment: (source: 'appointment_bill' | 'billing', id: number) =>
    api.patch<ApiResponse<{ approved: boolean }>>(`/hr/payment-approvals/${source}/${id}/approve`, {}),

  rejectPayment: (source: 'appointment_bill' | 'billing', id: number, reason: string) =>
    api.patch<ApiResponse<{ rejected: boolean }>>(`/hr/payment-approvals/${source}/${id}/reject`, { reason }),
};

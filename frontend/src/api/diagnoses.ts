import { api } from './client';
import type { ApiResponse, Diagnosis } from '../types';

export const diagnosesApi = {
  getByAdmission: (admissionId: number) =>
    api.get<ApiResponse<Diagnosis[]>>(`/diagnoses/admission/${admissionId}`),

  getById: (id: number) => api.get<ApiResponse<Diagnosis>>(`/diagnoses/${id}`),

  create: (data: Pick<Diagnosis, 'admission_id' | 'description' | 'diagnosis_type'> & {
    icd10_code?: string;
    consultation_notes?: string;
    treatment_plan?: string;
  }) => api.post<ApiResponse<Diagnosis>>('/diagnoses', data),

  update: (id: number, data: Partial<Diagnosis>) =>
    api.put<ApiResponse<Diagnosis>>(`/diagnoses/${id}`, data),

  confirm: (id: number) =>
    api.patch<ApiResponse<Diagnosis>>(`/diagnoses/${id}/confirm`, {}),
};

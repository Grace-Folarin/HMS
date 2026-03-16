import { api } from './client';
import type { ApiResponse, VitalSigns } from '../types';

export const vitalsApi = {
  getByAdmission: (admissionId: number) =>
    api.get<ApiResponse<VitalSigns[]>>(`/vitals/admission/${admissionId}`),

  getById: (id: number) => api.get<ApiResponse<VitalSigns>>(`/vitals/${id}`),

  create: (admissionId: number, data: Omit<VitalSigns, 'id' | 'admission_id' | 'recorded_by' | 'recorded_by_name' | 'recorded_at'>) =>
    api.post<ApiResponse<VitalSigns>>(`/vitals`, { ...data, admission_id: admissionId }),
};

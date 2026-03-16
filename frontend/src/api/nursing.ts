import { api } from './client';
import type { ApiResponse, NursingNote } from '../types';

export const nursingApi = {
  getByAdmission: (admissionId: number) =>
    api.get<ApiResponse<NursingNote[]>>(`/nursing/admission/${admissionId}`),

  create: (data: Pick<NursingNote, 'admission_id' | 'note_type' | 'note'>) =>
    api.post<ApiResponse<NursingNote>>('/nursing', data),
};

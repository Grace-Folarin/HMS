import { api } from './client';

interface DateRange {
  from?: string;
  to?: string;
}

export const reportsApi = {
  overview: (params?: DateRange) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to)   qs.set('to',   params.to);
    return api.get<{ success: boolean; data: Record<string, number> }>(`/reports/overview?${qs}`);
  },

  revenue: (params?: DateRange) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to)   qs.set('to',   params.to);
    return api.get<{ success: boolean; data: Record<string, unknown> }>(`/reports/revenue?${qs}`);
  },

  admissions: (params?: DateRange) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to)   qs.set('to',   params.to);
    return api.get<{ success: boolean; data: Record<string, unknown> }>(`/reports/admissions?${qs}`);
  },

  lab: (params?: DateRange) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to)   qs.set('to',   params.to);
    return api.get<{ success: boolean; data: Record<string, unknown> }>(`/reports/lab?${qs}`);
  },

  medications: (params?: DateRange) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to)   qs.set('to',   params.to);
    return api.get<{ success: boolean; data: Record<string, unknown> }>(`/reports/medications?${qs}`);
  },
};

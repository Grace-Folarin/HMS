import { api } from './client';
import type { PaginatedResponse, AuditLog } from '../types';

export const auditApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    action?: string;
    resource?: string;
    user_id?: number;
    status?: string;
    from?: string;
    to?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page)      qs.set('page',      String(params.page));
    if (params?.limit)     qs.set('limit',     String(params.limit));
    if (params?.action)    qs.set('action',    params.action);
    if (params?.resource)  qs.set('resource',  params.resource);
    if (params?.user_id)   qs.set('user_id',   String(params.user_id));
    if (params?.status)    qs.set('status',    params.status);
    if (params?.from)      qs.set('from',      params.from);
    if (params?.to)        qs.set('to',        params.to);
    return api.get<PaginatedResponse<AuditLog>>(`/audit-logs?${qs}`);
  },
};

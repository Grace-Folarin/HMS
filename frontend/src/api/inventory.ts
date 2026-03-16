import { api } from './client';
import type { ApiResponse, PaginatedResponse, InventoryItem, InventoryTransaction, TransactionType } from '../types';

export const inventoryApi = {
  list: (params?: {
    page?: number;
    limit?: number;
    category?: string;
    low_stock?: boolean;
    is_active?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page       != null) qs.set('page',       String(params.page));
    if (params?.limit      != null) qs.set('limit',      String(params.limit));
    if (params?.category)           qs.set('category',   params.category);
    if (params?.low_stock  != null) qs.set('low_stock',  String(params.low_stock));
    if (params?.is_active  != null) qs.set('is_active',  String(params.is_active));
    return api.get<PaginatedResponse<InventoryItem>>(`/inventory?${qs}`);
  },

  getById: (id: number) =>
    api.get<ApiResponse<InventoryItem>>(`/inventory/${id}`),

  create: (data: {
    name: string;
    category?: string;
    unit?: string;
    current_stock?: number;
    min_stock?: number;
    unit_cost?: number;
    supplier?: string;
  }) => api.post<ApiResponse<InventoryItem>>('/inventory', data),

  update: (id: number, data: {
    name?: string;
    category?: string;
    unit?: string;
    min_stock?: number;
    unit_cost?: number;
    supplier?: string;
  }) => api.put<ApiResponse<InventoryItem>>(`/inventory/${id}`, data),

  toggle: (id: number) =>
    api.patch<ApiResponse<InventoryItem>>(`/inventory/${id}/toggle`, {}),

  listTransactions: (itemId: number, params?: { page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.page  != null) qs.set('page',  String(params.page));
    if (params?.limit != null) qs.set('limit', String(params.limit));
    return api.get<PaginatedResponse<InventoryTransaction>>(`/inventory/${itemId}/transactions?${qs}`);
  },

  addTransaction: (itemId: number, data: {
    transaction_type: TransactionType;
    quantity: number;
    reference?: string;
    notes?: string;
  }) => api.post<ApiResponse<InventoryItem>>(`/inventory/${itemId}/transactions`, data),
};

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function getPaginationParams(query: { page?: string; limit?: string }): {
  page: number;
  limit: number;
  offset: number;
  /** Ready-to-append SQL fragment "LIMIT n OFFSET m" — safe integers, no injection risk */
  limitSql: string;
} {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10)));
  const offset = (page - 1) * limit;
  return { page, limit, offset, limitSql: `LIMIT ${limit} OFFSET ${offset}` };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

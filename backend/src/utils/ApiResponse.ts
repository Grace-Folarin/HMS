import { Response } from 'express';

interface PaginationMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

interface SuccessPayload<T> {
  res: Response;
  statusCode?: number;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

export function sendSuccess<T>({
  res,
  statusCode = 200,
  message = 'Success',
  data,
  meta,
}: SuccessPayload<T>): void {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta && { pagination: meta }),
    timestamp: new Date().toISOString(),
  });
}

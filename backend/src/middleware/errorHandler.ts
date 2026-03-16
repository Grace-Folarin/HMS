import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/ApiError';

interface MysqlError extends Error {
  code?: string;
  errno?: number;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors.length ? err.errors : undefined,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // MySQL duplicate entry
  const mysqlErr = err as MysqlError;
  if (mysqlErr.code === 'ER_DUP_ENTRY') {
    res.status(409).json({
      success: false,
      message: 'A record with this value already exists',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // MySQL FK constraint
  if (mysqlErr.code === 'ER_NO_REFERENCED_ROW_2') {
    res.status(422).json({
      success: false,
      message: 'Referenced record does not exist',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Unknown errors
  console.error('[Error]', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    // Expose details in development for easier debugging
    ...(process.env.NODE_ENV !== 'production' && {
      error: (err as Error)?.message,
      code: mysqlErr?.code,
      stack: (err as Error)?.stack?.split('\n').slice(0, 5),
    }),
    timestamp: new Date().toISOString(),
  });
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    timestamp: new Date().toISOString(),
  });
}

export class ApiError extends Error {
  statusCode: number;
  errors: { field?: string; message: string }[];
  isOperational: boolean;

  constructor(
    statusCode: number,
    message: string,
    errors: { field?: string; message: string }[] = [],
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message: string, errors?: { field?: string; message: string }[]) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Unauthorized') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Forbidden: insufficient permissions') {
    return new ApiError(403, message);
  }

  static notFound(resource = 'Resource') {
    return new ApiError(404, `${resource} not found`);
  }

  static conflict(message: string) {
    return new ApiError(409, message);
  }

  static unprocessable(message: string, errors?: { field?: string; message: string }[]) {
    return new ApiError(422, message, errors);
  }

  static internal(message = 'Internal server error') {
    return new ApiError(500, message);
  }
}

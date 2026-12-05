import { HttpException, HttpStatus } from '@nestjs/common';

export type ProblemCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR'
  | 'PRECONDITION_FAILED';

export interface ProblemFieldError {
  field: string;
  code: string;
}

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  code: ProblemCode;
  detail?: string;
  errors?: ProblemFieldError[];
  requestId: string;
}

const DEFAULT_TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthenticated',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  412: 'Precondition Failed',
  422: 'Validation Failed',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

export class ProblemException extends HttpException {
  readonly problem: Omit<ProblemBody, 'requestId'>;
  readonly retryAfterSeconds?: number;

  constructor(
    status: number,
    code: ProblemCode,
    options?: {
      title?: string;
      detail?: string;
      errors?: ProblemFieldError[];
      type?: string;
      retryAfterSeconds?: number;
    },
  ) {
    const body = {
      type: options?.type ?? 'about:blank',
      title: options?.title ?? DEFAULT_TITLES[status] ?? 'Error',
      status,
      code,
      ...(options?.detail ? { detail: options.detail } : {}),
      ...(options?.errors?.length ? { errors: options.errors } : {}),
    };
    super(body, status);
    this.problem = body;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export function unauthenticated(detail?: string): ProblemException {
  return new ProblemException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', {
    detail: detail ?? 'Authentication required or credentials invalid.',
  });
}

export function forbidden(detail?: string): ProblemException {
  return new ProblemException(HttpStatus.FORBIDDEN, 'FORBIDDEN', {
    detail: detail ?? 'You are not allowed to perform this action.',
  });
}

export function notFound(detail?: string): ProblemException {
  return new ProblemException(HttpStatus.NOT_FOUND, 'NOT_FOUND', {
    detail: detail ?? 'Resource not found.',
  });
}

export function conflict(detail?: string): ProblemException {
  return new ProblemException(HttpStatus.CONFLICT, 'CONFLICT', {
    detail: detail ?? 'Conflict with current resource state.',
  });
}

export function validation(
  errors: ProblemFieldError[],
  detail?: string,
): ProblemException {
  return new ProblemException(HttpStatus.UNPROCESSABLE_ENTITY, 'VALIDATION', {
    detail: detail ?? 'Request validation failed.',
    errors,
  });
}

export function rateLimited(
  retryAfterSeconds: number,
  detail?: string,
): ProblemException {
  return new ProblemException(HttpStatus.TOO_MANY_REQUESTS, 'RATE_LIMITED', {
    detail: detail ?? 'Rate limit exceeded.',
    retryAfterSeconds,
  });
}

export function serverError(detail?: string): ProblemException {
  return new ProblemException(
    HttpStatus.INTERNAL_SERVER_ERROR,
    'SERVER_ERROR',
    {
      detail: detail ?? 'An unexpected error occurred.',
    },
  );
}

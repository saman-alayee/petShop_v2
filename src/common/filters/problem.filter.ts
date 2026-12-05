import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import type { ZodError } from 'zod';
import {
  ProblemException,
  type ProblemBody,
  type ProblemCode,
} from '../problems/problem';

function codeForStatus(statusCode: number): ProblemCode {
  if (statusCode === 401) return 'UNAUTHENTICATED';
  if (statusCode === 403) return 'FORBIDDEN';
  if (statusCode === 404) return 'NOT_FOUND';
  if (statusCode === 409) return 'CONFLICT';
  if (statusCode === 412) return 'PRECONDITION_FAILED';
  if (statusCode === 429) return 'RATE_LIMITED';
  if (statusCode >= 500) return 'SERVER_ERROR';
  return 'VALIDATION';
}

function mapPrisma(exception: Prisma.PrismaClientKnownRequestError): {
  status: number;
  code: ProblemCode;
  title: string;
  detail: string;
  errors?: { field: string; code: string }[];
} | null {
  switch (exception.code) {
    case 'P2002': {
      const rawTarget = exception.meta?.target;
      const target = Array.isArray(rawTarget)
        ? rawTarget.map((v) => String(v)).join(',')
        : typeof rawTarget === 'string'
          ? rawTarget
          : 'resource';
      return {
        status: HttpStatus.CONFLICT,
        code: 'CONFLICT',
        title: 'Conflict',
        detail: 'Unique constraint violated.',
        errors: [{ field: target, code: 'UNIQUE_VIOLATION' }],
      };
    }
    case 'P2025':
      return {
        status: HttpStatus.NOT_FOUND,
        code: 'NOT_FOUND',
        title: 'Not Found',
        detail: 'Resource not found.',
      };
    case 'P2003': {
      const fieldName = exception.meta?.field_name;
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        code: 'VALIDATION',
        title: 'Validation Failed',
        detail: 'Related resource is missing or invalid.',
        errors: [
          {
            field: typeof fieldName === 'string' ? fieldName : 'relation',
            code: 'FK_VIOLATION',
          },
        ],
      };
    }
    case 'P2034':
      return {
        status: HttpStatus.CONFLICT,
        code: 'CONFLICT',
        title: 'Conflict',
        detail: 'Transaction conflict; retry the request.',
      };
    default:
      return null;
  }
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId =
      request.requestId ??
      response.getHeader('x-request-id')?.toString() ??
      'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ProblemBody = {
      type: 'about:blank',
      title: 'Internal Server Error',
      status,
      code: 'SERVER_ERROR',
      requestId,
    };
    let retryAfter: number | undefined;

    if (exception instanceof ProblemException) {
      status = exception.getStatus();
      body = { ...exception.problem, requestId };
      retryAfter = exception.retryAfterSeconds;
    } else if (exception instanceof ZodValidationException) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      const zodError = exception.getZodError() as ZodError;
      body = {
        type: 'about:blank',
        title: 'Validation Failed',
        status,
        code: 'VALIDATION',
        requestId,
        errors: zodError.issues
          .slice(0, 100)
          .map((issue: ZodError['issues'][number]) => ({
            field: issue.path.join('.') || 'body',
            code: issue.code.toUpperCase(),
          })),
      };
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const mapped = mapPrisma(exception);
      if (mapped) {
        status = mapped.status;
        body = {
          type: 'about:blank',
          title: mapped.title,
          status,
          code: mapped.code,
          requestId,
          detail: mapped.detail,
          ...(mapped.errors ? { errors: mapped.errors } : {}),
        };
      } else {
        this.logger.error(
          { code: exception.code, requestId },
          'Unhandled Prisma error',
        );
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const statusCode = Number(status);
      const payload = exception.getResponse();
      const message =
        typeof payload === 'string'
          ? payload
          : typeof payload === 'object' && payload && 'message' in payload
            ? String(payload.message)
            : undefined;
      body = {
        type: 'about:blank',
        title: statusCode >= 500 ? 'Internal Server Error' : 'Error',
        status: statusCode,
        code: codeForStatus(statusCode),
        requestId,
        ...(message && statusCode < 500
          ? { detail: Array.isArray(message) ? message.join('; ') : message }
          : {}),
      };
    } else {
      this.logger.error(
        {
          err: exception instanceof Error ? exception.message : 'unknown',
          requestId,
        },
        'Unhandled exception',
      );
    }

    // Never leak internals on 5xx.
    const statusCode = Number(status);
    if (statusCode >= 500) {
      body = {
        type: 'about:blank',
        title: 'Internal Server Error',
        status: statusCode,
        code: 'SERVER_ERROR',
        requestId,
      };
    }

    response.setHeader('Content-Type', 'application/problem+json');
    response.setHeader('x-request-id', requestId);
    if (retryAfter !== undefined) {
      response.setHeader('Retry-After', String(retryAfter));
    }
    response.status(status).json(body);
  }
}

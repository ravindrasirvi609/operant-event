import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

interface ErrorEnvelope {
  error: { code: string; message: string; correlationId: string };
}

const DATABASE_REFUSALS: Record<string, [HttpStatus, string]> = {
  P2000: [HttpStatus.BAD_REQUEST, 'One of the values is too long.'],
  P2002: [HttpStatus.CONFLICT, 'This already exists.'],
  P2003: [HttpStatus.BAD_REQUEST, 'One of the chosen items does not exist.'],
  P2020: [HttpStatus.BAD_REQUEST, 'One of the numbers is too large.'],
  P2025: [HttpStatus.NOT_FOUND, 'This no longer exists.'],
};

/**
 * Input that got past the checks and was refused further on, by the body
 * parser or the database, is still the caller's to correct. The original
 * message is logged, never sent.
 */
function explainRejectedInput(exception: unknown): HttpException | null {
  const error = exception as {
    name?: string;
    code?: string;
    status?: number;
  } | null;
  if (error?.name === 'PayloadTooLargeError') {
    return new HttpException(
      'This is too much to send at once.',
      HttpStatus.PAYLOAD_TOO_LARGE,
    );
  }
  if (error?.name === 'PrismaClientValidationError') {
    return new HttpException(
      'One of the values is not valid.',
      HttpStatus.BAD_REQUEST,
    );
  }
  const refusal =
    error?.name === 'PrismaClientKnownRequestError' && error.code
      ? DATABASE_REFUSALS[error.code]
      : undefined;
  return refusal ? new HttpException(refusal[1], refusal[0]) : null;
}

/**
 * Every error response — expected (HttpException) or not — comes back as
 * { error: { code, message, correlationId } }. Unexpected errors never
 * reach the client with their real message/stack (SRS §31); they're
 * logged server-side against the same correlationId instead.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const correlationId = this.resolveCorrelationId(request);
    const answer =
      exception instanceof HttpException
        ? exception
        : explainRejectedInput(exception);
    const isHttpException = answer !== null;
    const status = answer?.getStatus() ?? HttpStatus.INTERNAL_SERVER_ERROR;

    if (!(exception instanceof HttpException)) {
      const error = exception as Error;
      this.logger.error(
        `[${correlationId}] ${error?.message ?? String(exception)}`,
        error?.stack,
      );
    }

    const body: ErrorEnvelope = {
      error: {
        ...this.resolveCodeAndMessage(answer, isHttpException, status),
        correlationId,
      },
    };

    response.setHeader('x-correlation-id', correlationId);
    response.status(status).json(body);
  }

  private resolveCorrelationId(request: Request): string {
    const incoming = request.headers['x-correlation-id'];
    return typeof incoming === 'string' && incoming.length > 0
      ? incoming
      : randomUUID();
  }

  private resolveCodeAndMessage(
    exception: unknown,
    isHttpException: boolean,
    status: number,
  ): { code: string; message: string } {
    if (!isHttpException) {
      return {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred.',
      };
    }

    const httpException = exception as HttpException;
    const response = httpException.getResponse();

    if (typeof response === 'string') {
      return { code: HttpStatus[status] ?? 'ERROR', message: response };
    }

    const body = response as Record<string, unknown>;
    const message = Array.isArray(body.message)
      ? body.message.join(', ')
      : ((body.message as string) ?? httpException.message);
    return {
      code: (body.error as string) ?? HttpStatus[status] ?? 'ERROR',
      message,
    };
  }
}

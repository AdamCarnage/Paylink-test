import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      response.status(status).json({ error: errorText(body, status) });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: 'internal error',
    });
  }
}

function errorText(body: string | object, status: number): string {
  if (typeof body === 'string') {
    return body;
  }

  if ('error' in body && typeof body.error === 'string' && !('statusCode' in body)) {
    return body.error;
  }

  if ('message' in body) {
    const message = body.message;
    if (typeof message === 'string') {
      return message;
    }
    if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
      return message.join(', ');
    }
  }

  return status === HttpStatus.BAD_REQUEST
    ? 'request body must be valid JSON'
    : 'internal error';
}

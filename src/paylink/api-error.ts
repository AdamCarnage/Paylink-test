import { HttpException, HttpStatus } from '@nestjs/common';

export function apiError(status: HttpStatus, error: string): HttpException {
  return new HttpException({ error }, status);
}

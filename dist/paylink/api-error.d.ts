import { HttpException, HttpStatus } from '@nestjs/common';
export declare function apiError(status: HttpStatus, error: string): HttpException;

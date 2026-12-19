import {
  ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

@Catch()
export class HttpErrorsFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorsFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const status = error.getStatus();
      const detail = error.getResponse();
      const message = typeof detail === 'string' ? detail : (detail as { message?: unknown; }).message;
      response.status(status).json({ statusCode: status, message: message ?? error.message });
      return;
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        response.status(409).json({ statusCode: 409, message: 'This record already exists.' });
        return;
      }
      if (error.code === 'P2025') {
        response.status(404).json({ statusCode: 404, message: 'Record not found.' });
        return;
      }
      if (error.code === 'P2034') {
        response.status(409).json({ statusCode: 409, message: 'The record changed. Reload and try again.' });
        return;
      }
    }

    const errorType = error instanceof Prisma.PrismaClientKnownRequestError
      ? error.code
      : error instanceof Error ? error.name : 'unknown';
    this.logger.error('Unhandled API error (' + errorType + ').');
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      message: 'An unexpected error occurred.',
    });
  }
}

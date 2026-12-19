import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { HttpErrorsFilter } from './common/http-errors.filter';

export function configureApp(app: NestExpressApplication, origin = 'http://localhost:3000') {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.get('origin') !== origin) {
      response.status(403).json({ statusCode: 403, message: 'Request origin is not allowed.' });
      return;
    }
    next();
  });

  app.useBodyParser('json');
  app.useBodyParser('urlencoded', { extended: true });
  app.use((error: unknown, _request: Request, response: Response, next: NextFunction) => {
    const status = error instanceof Error && 'status' in error ? error.status : undefined;
    if (typeof status !== 'number' || !Number.isInteger(status) || status < 400 || status >= 500) {
      next(error);
      return;
    }
    const message = status === 413 ? 'Request body is too large.' : 'Invalid request body.';
    response.status(status).json({ statusCode: status, message });
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalFilters(new HttpErrorsFilter());
}

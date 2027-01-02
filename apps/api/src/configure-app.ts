import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from '@operant-event/config';
import { ENV } from './common/env/env.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { visitorAddress } from './common/visitor-address';

/** HTTP setup shared by main.ts and the integration tests. */
export function configureApp(app: NestExpressApplication): void {
  // The address in `x-forwarded-for` is believed only from this machine: on
  // Vercel that is Vercel itself, during development the web app.
  app.set('trust proxy', 'loopback');
  app.use(visitorAddress(app.get<Env>(ENV).CRON_SECRET));
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
}

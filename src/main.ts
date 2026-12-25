import {
  ValidationPipe,
} from '@nestjs/common';

import { NestFactory }
  from '@nestjs/core';

import { AppModule }
  from './app.module.js';
import { SafeConsoleLogger } from './common/safe-logging.js';

async function bootstrap() {
  const app =
    await NestFactory.create(
      AppModule,
      { logger: new SafeConsoleLogger() },
    );


  // SHANTIMAN Web / Mobile CORS
  const isDevelopment =
    process.env.NODE_ENV !== 'production';

  const productionOrigins =
    (process.env.CORS_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (
        error: Error | null,
        allowed?: boolean,
      ) => void,
    ) => {
      const localDevelopmentOrigin =
        isDevelopment &&
        /^http:\/\/(localhost|127\.0\.0\.1):[0-9]{1,5}$/
          .test(origin ?? '');

      const allowed =
        !origin ||
        localDevelopmentOrigin ||
        productionOrigins.includes(origin);

      callback(null, allowed);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-invitation-token',
    ],
    credentials: false,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.listen(
    process.env.PORT ?? 3000,
  );
}

await bootstrap();

import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { loadEnv } from '@operant-event/config';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  const env = loadEnv();
  // rawBody: true preserves the exact bytes Razorpay/Stripe signed for
  // webhook HMAC verification — JSON.stringify(req.body) would not
  // reproduce them byte-for-byte (key order, whitespace).
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
  });

  configureApp(app);
  // On a restart, open requests are answered and connections closed first.
  app.enableShutdownHooks();
  app.disable('x-powered-by');

  // Swagger is only mounted outside production — exposing the full API
  // schema in prod leaks endpoint shapes and is an unnecessary attack surface.
  if (env.NODE_ENV !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Operant Event API')
      .setDescription('Multi-tenant conference & event management SaaS API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/v1/docs', app, swaggerDocument);
  }

  await app.listen(env.PORT);
}
bootstrap().catch((error) => {
  console.error('Failed to bootstrap application:', error);
  process.exit(1);
});

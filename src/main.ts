if (process.env.SENTRY_ENABLED === 'true') {
  import('./sentry/instrument');
}

import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import * as compression from 'compression';
import { LatencyInterceptor } from './common/latency.interceptor';

async function bootstrap() {
  const fine = process.env.dev ? false : true;
  const app = process.env.DEV_ENV
    ? await NestFactory.create(AppModule)
    : await NestFactory.create(AppModule, {});

  const config = new DocumentBuilder()
    .setTitle('Betfair Rest Service')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);
  app.use(compression());
  app.enableCors();
  // app.useGlobalInterceptors(new LatencyInterceptor());

  await app.listen(process.env.SERVER_PORT);
}
bootstrap();

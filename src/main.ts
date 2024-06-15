import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
async function bootstrap() {
  const fine=process.env.dev? false:true
  const app = process.env.DEV_ENV ?await NestFactory.create(AppModule):
  await NestFactory.create(AppModule,{ logger:false });
  
   const config = new DocumentBuilder()
    .setTitle('Market Catalog Service')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);
  app.enableCors();
  await app.listen(process.env.SERVER_PORT);
}
bootstrap();

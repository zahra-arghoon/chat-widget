import { config } from 'dotenv';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// Load .env before ensureDatabase so it uses DB_* vars
config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties not in DTO
      transform: true, // auto-transform payloads to DTO types (e.g. string -> number)
      forbidNonWhitelisted: true, // throw if extra properties are sent
    }),
  );
  await app.listen(3000);
}
bootstrap();

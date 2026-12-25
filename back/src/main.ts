import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: (
      process.env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173'
    )
      .split(',')
      .map((s) => s.trim()),
    credentials: true,
    exposedHeaders: ['Accept-Ranges', 'Content-Range', 'Content-Length'],
  });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3000));
}
void bootstrap();

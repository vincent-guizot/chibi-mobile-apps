import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { resolveDatabase } from './resolve-database';
import { AppConfig } from './common/config/app-config.service';
import { setupSwagger } from './common/http/swagger';

// BigInt (id pesan, notifikasi, audit log) diserialisasi sebagai string.
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function (this: bigint) {
  return this.toString();
};

export function configureApp(app: NestExpressApplication): void {
  const config = app.get(AppConfig);
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cookieParser());
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
    exposedHeaders: ['x-request-id'],
  });
  app.enableShutdownHooks();
}

async function bootstrap(): Promise<void> {
  await resolveDatabase();
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  configureApp(app);
  const config = app.get(AppConfig);
  if (!config.isProduction) setupSwagger(app);
  const port = config.get('PORT');
  const host = config.get('HOST');
  if (host) await app.listen(port, host);
  else await app.listen(port);
  console.log(`Chibi API berjalan di http://localhost:${port}${config.isProduction ? '' : ` (docs: /docs)`}`);
}

if (require.main === module) void bootstrap();

import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env';
import { AppConfig } from './config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit/audit.service';
import { MailService } from './mail/mail.service';
import { RealtimeService } from './realtime/realtime.service';
import { AuthUserLoader } from './auth/auth-user.loader';
import { JwtAuthGuard, PermissionsGuard } from './auth/guards';
import { AllExceptionsFilter } from './http/all-exceptions.filter';
import { EnvelopeInterceptor } from './http/envelope.interceptor';
import type { StringValue } from './auth/jwt-ttl';

/** Infrastruktur bersama (tanpa logika bisnis). */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    JwtModule.registerAsync({
      global: true,
      inject: [AppConfig],
      extraProviders: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.get('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: config.get('JWT_ACCESS_TTL') as StringValue, issuer: 'chibi-api' },
        verifyOptions: { issuer: 'chibi-api' },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: config.get('NODE_ENV') === 'test' ? 10_000 : 300 }],
      }),
    }),
  ],
  providers: [
    AppConfig,
    PrismaService,
    AuditService,
    MailService,
    RealtimeService,
    AuthUserLoader,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
  ],
  exports: [AppConfig, PrismaService, AuditService, MailService, RealtimeService, AuthUserLoader],
})
export class CommonModule {}

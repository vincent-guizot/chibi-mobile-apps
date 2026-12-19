import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '../generated/prisma/client';
import { AppConfig } from '../common/config/app-config.service';

export type Tx = Prisma.TransactionClient;

/**
 * Prisma 7 (tanpa engine Rust) dengan driver adapter `pg`.
 * Tidak ada mode "offline/mock": kalau database tidak bisa dihubungi,
 * aplikasi gagal start dengan jelas.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: AppConfig) {
    super({
      adapter: new PrismaPg({ connectionString: config.get('DATABASE_URL') }),
      log: config.isProduction ? ['error'] : ['error', 'warn'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    await this.$queryRaw`SELECT 1`;
    this.logger.log('Terhubung ke database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

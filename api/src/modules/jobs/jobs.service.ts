import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppConfig } from '../../common/config/app-config.service';
import { AuditService } from '../../common/audit/audit.service';
import { OrdersService } from '../billing/orders.service';
import { SubscriptionsService } from '../billing/subscriptions.service';
import { EventsAdminService } from '../events/events-admin.service';
import { MessagingService } from '../messaging/messaging.service';
import { MatchmakingService } from '../matchmaking/matchmaking.service';

const TZ = 'Asia/Jakarta';

/**
 * Job terjadwal (WIB). Matikan dengan JOBS_ENABLED=false di instance kedua
 * kalau API dijalankan lebih dari satu (atau pindahkan ke worker terpisah).
 */
@Injectable()
export class JobsService {
  private readonly logger = new Logger('Jobs');

  constructor(
    private readonly config: AppConfig,
    private readonly orders: OrdersService,
    private readonly subscriptions: SubscriptionsService,
    private readonly events: EventsAdminService,
    private readonly messaging: MessagingService,
    private readonly matchmaking: MatchmakingService,
    private readonly audit: AuditService,
  ) {}

  private async run(name: string, fn: () => Promise<unknown>): Promise<void> {
    if (!this.config.get('JOBS_ENABLED')) return;
    try {
      const result = await fn();
      this.logger.log(`${name}: ${JSON.stringify(result)}`);
    } catch (err) {
      this.logger.error(`${name} gagal: ${(err as Error).message}`, (err as Error).stack);
    }
  }

  @Cron(CronExpression.EVERY_5_MINUTES, { timeZone: TZ })
  expireInvoices() {
    return this.run('Kedaluwarsa invoice', () => this.orders.expireDue());
  }

  @Cron('5 0 * * *', { timeZone: TZ })
  premiumTransitions() {
    return this.run('Transisi Premium', () => this.subscriptions.runTransitions());
  }

  @Cron('0 9 * * *', { timeZone: TZ })
  premiumReminders() {
    return this.run('Pengingat Premium', () => this.subscriptions.sendReminders());
  }

  @Cron(CronExpression.EVERY_HOUR, { timeZone: TZ })
  eventLifecycle() {
    return this.run('Siklus event', () => this.events.runLifecycle());
  }

  @Cron('0 1 * * *', { timeZone: TZ })
  housekeeping() {
    return this.run('Housekeeping', async () => ({
      requests: await this.messaging.expireRequests(),
      matchmaking: await this.matchmaking.runLifecycle(),
      purged: await this.matchmaking.purgeRevokedData(),
      auditRetention: await this.audit.purgeExpired(),
    }));
  }
}

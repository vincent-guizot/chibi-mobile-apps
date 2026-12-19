import { Injectable, Logger } from '@nestjs/common';
import webpush from 'web-push';
import type { NotificationType, NotificationView } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AppConfig } from '../../common/config/app-config.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { Prisma, type Notification } from '../../generated/prisma/client';

export interface NotifyInput {
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export function toNotificationView(n: Notification): NotificationView {
  return {
    id: n.id.toString(),
    type: n.type as NotificationType,
    title: n.title,
    body: n.body,
    data: (n.data as Record<string, unknown> | null) ?? null,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  };
}

/**
 * Notifikasi in-app (tabel notifications) + realtime (socket) + Web Push (PWA).
 * Dipanggil SETELAH transaksi bisnis selesai, supaya tidak ada notifikasi
 * untuk perubahan yang batal.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pushEnabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    config: AppConfig,
  ) {
    const pub = config.get('VAPID_PUBLIC_KEY');
    const priv = config.get('VAPID_PRIVATE_KEY');
    this.pushEnabled = !!(pub && priv);
    if (this.pushEnabled) webpush.setVapidDetails(config.get('VAPID_SUBJECT'), pub!, priv!);
  }

  async notify(userId: string, input: NotifyInput): Promise<void> {
    await this.notifyMany([userId], input);
  }

  async notifyMany(userIds: string[], input: NotifyInput): Promise<void> {
    const unique = [...new Set(userIds)];
    if (!unique.length) return;
    try {
      const rows = await this.prisma.notification.createManyAndReturn({
        data: unique.map((userId) => ({
          userId,
          type: input.type,
          title: input.title,
          body: input.body,
          data: (input.data ?? Prisma.DbNull) as Prisma.InputJsonValue,
        })),
      });
      for (const row of rows) this.realtime.toUser(row.userId, 'notification', toNotificationView(row));
      if (this.pushEnabled) void this.sendPush(unique, input);
    } catch (err) {
      this.logger.error(`Gagal membuat notifikasi: ${(err as Error).message}`);
    }
  }

  private async sendPush(userIds: string[], input: NotifyInput): Promise<void> {
    const subs = await this.prisma.pushSubscription.findMany({
      where: { userId: { in: userIds } },
      include: { user: { select: { settings: { select: { notificationPrefs: true } } } } },
    });
    const payload = JSON.stringify({ title: input.title, body: input.body, data: input.data ?? {} });
    await Promise.all(
      subs.map(async (s) => {
        const prefs = (s.user.settings?.notificationPrefs ?? {}) as Record<string, boolean>;
        if (prefs[`push.${input.type}`] === false) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await this.prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        }
      }),
    );
  }
}

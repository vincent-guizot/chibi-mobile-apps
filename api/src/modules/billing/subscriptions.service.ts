import { Injectable, OnModuleInit } from '@nestjs/common';
import { BUSINESS_RULES, type SubscriptionStatus, type SubscriptionView } from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import { NotificationsService } from '../notifications/notifications.service';
import { FulfillmentRegistry } from './fulfillment.registry';
import { toProductView } from './billing.presenter';
import { lockPremiumUser } from './billing-locks';
import { addDays, daysLeft, formatWib } from '../../common/utils';
import type { Order } from '../../generated/prisma/client';

type PremiumListener = (userId: string, tx: Tx) => Promise<void>;

/**
 * Premium bulanan + masa tenggang 7 hari (akses tetap penuh selama GRACE).
 * Modul lain (Groups) mendengarkan perubahan status lewat onActivated/onExpired.
 */
@Injectable()
export class SubscriptionsService implements OnModuleInit {
  private readonly activatedListeners: PremiumListener[] = [];
  private readonly expiredListeners: PremiumListener[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly fulfillment: FulfillmentRegistry,
  ) {}

  onModuleInit(): void {
    this.fulfillment.register('PREMIUM', {
      onPaid: (order, tx) => this.activateFromOrder(order, tx),
      paidMessage: () => ({
        title: 'Premium aktif',
        body: 'Pembayaran diterima. Selamat menikmati semua fitur Premium Chibi!',
        data: { href: '/profile/premium' },
      }),
    });
  }

  onActivated(fn: PremiumListener): void {
    this.activatedListeners.push(fn);
  }

  onExpired(fn: PremiumListener): void {
    this.expiredListeners.push(fn);
  }

  /** Order PREMIUM lunas → aktifkan atau perpanjang tanpa menghilangkan sisa hari. */
  async activateFromOrder(order: Order, tx: Tx): Promise<void> {
    if (!order.productId) throw new Error('Order Premium tanpa productId');
    const product = await tx.product.findUniqueOrThrow({ where: { id: order.productId } });
    const days = product.durationDays ?? BUSINESS_RULES.PREMIUM_PERIOD_DAYS;
    const now = new Date();
    const existing = await tx.subscription.findUnique({ where: { userId: order.userId } });
    const continuing =
      existing && (existing.status === 'ACTIVE' || existing.status === 'GRACE') && existing.currentPeriodEnd > now;
    const periodStart = continuing ? existing.currentPeriodEnd : now;
    const periodEnd = addDays(periodStart, days);
    const graceEndsAt = addDays(periodEnd, BUSINESS_RULES.PREMIUM_GRACE_DAYS);

    const sub = await tx.subscription.upsert({
      where: { userId: order.userId },
      create: {
        userId: order.userId,
        productId: product.id,
        status: 'ACTIVE',
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        graceEndsAt,
      },
      update: {
        productId: product.id,
        status: 'ACTIVE',
        currentPeriodStart: continuing ? existing.currentPeriodStart : periodStart,
        currentPeriodEnd: periodEnd,
        graceEndsAt,
        lastReminderKey: null,
        cancelledAt: null,
      },
    });
    await tx.subscriptionPeriod.create({ data: { subscriptionId: sub.id, orderId: order.id, periodStart, periodEnd } });
    for (const fn of this.activatedListeners) await fn(order.userId, tx);
    await this.audit.log(
      {
        category: 'SUBSCRIPTION',
        action: existing ? 'subscription.renew' : 'subscription.activate',
        summary: `Premium ${existing ? 'diperpanjang' : 'aktif'} sampai ${formatWib(periodEnd)}`,
        entityType: 'subscription',
        entityId: sub.id,
        metadata: { orderId: order.id, periodStart: periodStart.toISOString(), periodEnd: periodEnd.toISOString() },
        actor: { id: order.userId },
      },
      tx,
    );
  }

  async getMine(userId: string): Promise<SubscriptionView | null> {
    const sub = await this.prisma.subscription.findUnique({
      where: { userId },
      include: { product: true, periods: { include: { order: { select: { invoiceNo: true } } }, orderBy: { periodStart: 'desc' } } },
    });
    if (!sub) return null;
    const until = sub.status === 'GRACE' ? sub.graceEndsAt : sub.currentPeriodEnd;
    return {
      status: sub.status as SubscriptionStatus,
      currentPeriodStart: sub.currentPeriodStart.toISOString(),
      currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
      graceEndsAt: sub.graceEndsAt.toISOString(),
      daysLeft: sub.status === 'EXPIRED' || sub.status === 'CANCELLED' ? 0 : daysLeft(until),
      product: toProductView(sub.product),
      periods: sub.periods.map((p) => ({
        orderId: p.orderId,
        invoiceNo: p.order.invoiceNo,
        periodStart: p.periodStart.toISOString(),
        periodEnd: p.periodEnd.toISOString(),
      })),
    };
  }

  /** Job harian: ACTIVE → GRACE → EXPIRED. */
  async runTransitions(now = new Date()): Promise<{ toGrace: number; expired: number }> {
    let graceCount = 0;
    let expiredCount = 0;
    const toGrace = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', currentPeriodEnd: { lte: now } },
      select: { id: true, userId: true, graceEndsAt: true },
    });
    for (const s of toGrace) {
      const changed = await this.prisma.$transaction(async (tx) => {
        await lockPremiumUser(tx, s.userId);
        const updated = await tx.subscription.updateMany({
          where: { id: s.id, status: 'ACTIVE', currentPeriodEnd: { lte: now } },
          data: { status: 'GRACE', lastReminderKey: null },
        });
        if (!updated.count) return false;
        await this.audit.log(
          {
            category: 'SUBSCRIPTION',
            action: 'subscription.grace',
            summary: `Premium masuk masa tenggang sampai ${formatWib(s.graceEndsAt)}`,
            entityType: 'subscription',
            entityId: s.id,
            actor: null,
            metadata: { userId: s.userId },
          },
          tx,
        );
        return true;
      });
      if (!changed) continue;
      graceCount++;
      void this.notifications.notify(s.userId, {
        type: 'SUBSCRIPTION',
        title: 'Premium masuk masa tenggang',
        body: `Akses Premium tetap aktif sampai ${formatWib(s.graceEndsAt)}. Perpanjang sekarang agar tidak terputus.`,
        data: { href: '/profile/premium' },
      });
    }

    const toExpire = await this.prisma.subscription.findMany({
      where: { status: { in: ['ACTIVE', 'GRACE'] }, graceEndsAt: { lte: now } },
      select: { id: true, userId: true },
    });
    for (const s of toExpire) {
      const changed = await this.prisma.$transaction(async (tx) => {
        await lockPremiumUser(tx, s.userId);
        const updated = await tx.subscription.updateMany({
          where: { id: s.id, status: { in: ['ACTIVE', 'GRACE'] }, graceEndsAt: { lte: now } },
          data: { status: 'EXPIRED' },
        });
        if (!updated.count) return false;
        for (const fn of this.expiredListeners) await fn(s.userId, tx);
        await this.audit.log(
          {
            category: 'SUBSCRIPTION',
            action: 'subscription.expire',
            summary: 'Premium berakhir; keanggotaan grup dibekukan',
            entityType: 'subscription',
            entityId: s.id,
            actor: null,
            metadata: { userId: s.userId },
          },
          tx,
        );
        return true;
      });
      if (!changed) continue;
      expiredCount++;
      void this.notifications.notify(s.userId, {
        type: 'SUBSCRIPTION',
        title: 'Premium berakhir',
        body: 'Grup Anda dibekukan sementara. Perpanjang Premium kapan saja untuk membukanya kembali.',
        data: { href: '/profile/premium' },
      });
    }
    return { toGrace: graceCount, expired: expiredCount };
  }

  /** Job harian: pengingat H-7/H-3/H-1 dan hari ke-1/4/7 masa tenggang. */
  async sendReminders(now = new Date()): Promise<number> {
    const subs = await this.prisma.subscription.findMany({ where: { status: { in: ['ACTIVE', 'GRACE'] } } });
    let sent = 0;
    for (const s of subs) {
      let key: string | null = null;
      let body = '';
      if (s.status === 'ACTIVE') {
        const left = daysLeft(s.currentPeriodEnd, now);
        if (BUSINESS_RULES.PREMIUM_REMINDER_DAYS_BEFORE.includes(left)) {
          key = `before-${left}`;
          body = `Premium Anda berakhir dalam ${left} hari (${formatWib(s.currentPeriodEnd)}).`;
        }
      } else {
        const graceDay = BUSINESS_RULES.PREMIUM_GRACE_DAYS - daysLeft(s.graceEndsAt, now) + 1;
        if ([1, 4, 7].includes(graceDay)) {
          key = `grace-${graceDay}`;
          body = `Masa tenggang hari ke-${graceDay}. Akses Premium berakhir ${formatWib(s.graceEndsAt)}.`;
        }
      }
      if (!key || s.lastReminderKey === key) continue;
      await this.prisma.subscription.update({ where: { id: s.id }, data: { lastReminderKey: key } });
      void this.notifications.notify(s.userId, {
        type: 'SUBSCRIPTION',
        title: 'Perpanjang Premium',
        body,
        data: { href: '/profile/premium' },
      });
      sent++;
    }
    return sent;
  }

  async assertNoOpenPremiumOrder(userId: string, tx: Tx): Promise<void> {
    const open = await tx.order.findFirst({
      where: { userId, productType: 'PREMIUM', status: { in: ['AWAITING_PAYMENT', 'AWAITING_VERIFICATION'] } },
      select: { invoiceNo: true, id: true },
    });
    if (open) throw Errors.conflict('OPEN_ORDER_EXISTS', `Masih ada invoice ${open.invoiceNo} yang belum selesai`);
  }
}

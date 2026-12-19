import { Injectable } from '@nestjs/common';
import type { EngagementStatus, Entitlements, SubscriptionStatus } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { Errors } from '../../common/http/app-exception';
import { isPremiumSub } from '../../common/presenters';

/**
 * "Apa yang sudah dibeli user ini?" — satu-satunya sumber jawaban untuk
 * gating Premium. Premium = Subscription ACTIVE atau GRACE (belum lewat graceEndsAt).
 */
@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async isPremium(userId: string): Promise<boolean> {
    const sub = await this.prisma.subscription.findUnique({ where: { userId }, select: { status: true, graceEndsAt: true } });
    return isPremiumSub(sub);
  }

  async assertPremium(userId: string): Promise<void> {
    if (!(await this.isPremium(userId))) throw Errors.premiumRequired();
  }

  async forUser(userId: string): Promise<Entitlements> {
    const [sub, engagement] = await Promise.all([
      this.prisma.subscription.findUnique({ where: { userId } }),
      this.prisma.matchmakingEngagement.findFirst({
        where: { clientId: userId, status: { in: ['CONSULTATION', 'AWAITING_PAYMENT', 'ACTIVE', 'PAUSED'] } },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true },
      }),
    ]);
    const premium = isPremiumSub(sub);
    return {
      isPremium: premium,
      premiumStatus: (sub?.status as SubscriptionStatus) ?? null,
      currentPeriodEnd: sub?.currentPeriodEnd.toISOString() ?? null,
      graceEndsAt: sub?.graceEndsAt.toISOString() ?? null,
      canJoinGroups: premium,
      canDiscover: premium,
      canDirectMessage: premium,
      matchmaking: engagement ? { engagementId: engagement.id, status: engagement.status as EngagementStatus } : null,
    };
  }
}

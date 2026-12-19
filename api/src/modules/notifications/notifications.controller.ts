import { Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PushSubscriptionInput, type NotificationView } from '../../contracts';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ZodBody } from '../../common/http/zod';
import { PrismaService } from '../../prisma/prisma.service';
import { AppConfig } from '../../common/config/app-config.service';
import { RequestContext } from '../../common/context/request-context';
import { toNotificationView } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('access-token')
@Controller()
export class NotificationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  @Get('notifications')
  async list(
    @CurrentUser() user: AuthUser,
    @Query('before') before?: string,
  ): Promise<{ items: NotificationView[]; nextCursor: string | null }> {
    const take = 30;
    const rows = await this.prisma.notification.findMany({
      where: { userId: user.id, ...(before && /^\d+$/.test(before) ? { id: { lt: BigInt(before) } } : {}) },
      orderBy: { id: 'desc' },
      take: take + 1,
    });
    const items = rows.slice(0, take).map(toNotificationView);
    return { items, nextCursor: rows.length > take ? items[items.length - 1].id : null };
  }

  @Get('notifications/unread-count')
  async unread(@CurrentUser() user: AuthUser): Promise<{ count: number }> {
    return { count: await this.prisma.notification.count({ where: { userId: user.id, readAt: null } }) };
  }

  @Post('notifications/read-all')
  @HttpCode(200)
  async readAll(@CurrentUser() user: AuthUser): Promise<{ updated: number }> {
    const r = await this.prisma.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
    return { updated: r.count };
  }

  @Post('notifications/:id/read')
  @HttpCode(200)
  async read(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ ok: true }> {
    if (/^\d+$/.test(id)) {
      await this.prisma.notification.updateMany({ where: { id: BigInt(id), userId: user.id, readAt: null }, data: { readAt: new Date() } });
    }
    return { ok: true };
  }

  @Public()
  @Get('push/vapid-public-key')
  vapid(): { publicKey: string | null } {
    return { publicKey: this.config.get('VAPID_PUBLIC_KEY') || null };
  }

  @Post('push/subscriptions')
  @ApiZodBody(PushSubscriptionInput)
  async subscribe(@CurrentUser() user: AuthUser, @ZodBody(PushSubscriptionInput) body: PushSubscriptionInput): Promise<{ ok: true }> {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      create: {
        userId: user.id,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
        userAgent: RequestContext.get()?.userAgent ?? null,
      },
      update: { userId: user.id, p256dh: body.keys.p256dh, auth: body.keys.auth, lastUsedAt: new Date() },
    });
    return { ok: true };
  }

  @Delete('push/subscriptions')
  @ApiZodBody(PushSubscriptionInput.pick({ endpoint: true }))
  async unsubscribe(
    @CurrentUser() user: AuthUser,
    @ZodBody(PushSubscriptionInput.pick({ endpoint: true })) body: { endpoint: string },
  ): Promise<{ ok: true }> {
    await this.prisma.pushSubscription.deleteMany({ where: { endpoint: body.endpoint, userId: user.id } });
    return { ok: true };
  }
}

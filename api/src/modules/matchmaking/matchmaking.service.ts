import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  BUSINESS_RULES,
  type ConsentType,
  type ConsentView,
  type IntroFeedbackInput,
  type MatchmakingProfileInput,
  type MatchPreferencesInput,
  type MyMatchmakingView,
  type OrderView,
  type ProductView,
  type StartEngagementInput,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { RequestContext } from '../../common/context/request-context';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { FulfillmentRegistry } from '../billing/fulfillment.registry';
import { OrdersService } from '../billing/orders.service';
import { toProductView } from '../billing/billing.presenter';
import {
  engagementInclude,
  introInclude,
  proposalInclude,
  toEngagement,
  toIntroduction,
  toMatchmakingProfile,
  toProposal,
} from './matchmaking.presenter';
import { addDays } from '../../common/utils';
import type { Order } from '../../generated/prisma/client';

const OPEN_ENGAGEMENT = ['CONSULTATION', 'AWAITING_PAYMENT', 'ACTIVE', 'PAUSED'] as const;

@Injectable()
export class MatchmakingService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly fulfillment: FulfillmentRegistry,
    private readonly orders: OrdersService,
  ) {}

  onModuleInit(): void {
    this.fulfillment.register('MATCHMAKING', {
      onPaid: (order, tx) => this.onPaid(order, tx),
      onClosed: (order, _reason, tx) => this.onOrderClosed(order, tx),
      paidMessage: () => ({
        title: 'Paket matchmaking aktif',
        body: 'Pembayaran diterima. Matchmaker kami akan segera menghubungi Anda.',
        data: { href: '/matchmaking' },
      }),
    });
  }

  // ---------------------------------------------------------------- consent
  async activeConsent(userId: string, type: ConsentType, tx: Tx | PrismaService = this.prisma) {
    return tx.consent.findFirst({ where: { userId, type, revokedAt: null }, orderBy: { grantedAt: 'desc' } });
  }

  async grantConsent(user: AuthUser, type: ConsentType): Promise<ConsentView> {
    const existing = await this.activeConsent(user.id, type);
    const c =
      existing ??
      (await this.prisma.consent.create({ data: { userId: user.id, type, version: BUSINESS_RULES.CONSENT_VERSION, ip: RequestContext.get()?.ip ?? null } }));
    if (!existing) {
      await this.audit.log({ category: 'PROFILE', action: 'consent.grant', summary: `${user.displayName} memberi persetujuan ${type}`, entityType: 'user', entityId: user.id, metadata: { type, version: c.version } });
    }
    return { type: c.type as ConsentType, version: c.version, grantedAt: c.grantedAt.toISOString() };
  }

  async revokeConsent(user: AuthUser, type: ConsentType): Promise<{ ok: true }> {
    if (type === 'TERMS' || type === 'PRIVACY') {
      throw Errors.badRequest('CONSENT_REQUIRED', 'Persetujuan ini wajib selama akun aktif. Hapus akun untuk mencabutnya.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.consent.updateMany({ where: { userId: user.id, type, revokedAt: null }, data: { revokedAt: new Date() } });
      if (type === 'MATCHMAKING_DATA') {
        await tx.userSettings.update({ where: { userId: user.id }, data: { openToMatchmaking: false } });
        await tx.matchProposal.updateMany({
          where: { candidateUserId: user.id, status: { in: ['SENT_TO_CLIENT', 'SENT_TO_CANDIDATE'] } },
          data: { status: 'DECLINED' },
        });
      }
      await this.audit.log(
        { category: 'PROFILE', action: 'consent.revoke', summary: `${user.displayName} mencabut persetujuan ${type}`, entityType: 'user', entityId: user.id, metadata: { type } },
        tx,
      );
    });
    return { ok: true };
  }

  /** Job harian: data opsional matchmaking dihapus 30 hari setelah consent dicabut. */
  async purgeRevokedData(now = new Date()): Promise<number> {
    const cutoff = addDays(now, -BUSINESS_RULES.MATCHMAKING_DATA_PURGE_DAYS);
    const users = await this.prisma.matchmakingProfile.findMany({
      where: {
        user: {
          consents: {
            some: { type: 'MATCHMAKING_DATA', revokedAt: { lt: cutoff } },
            none: { type: 'MATCHMAKING_DATA', revokedAt: null },
          },
        },
        OR: [{ religion: { not: null } }, { heightCm: { not: null } }, { smoking: { not: null } }, { wantsChildren: { not: null } }],
      },
      select: { userId: true },
    });
    for (const u of users) {
      await this.prisma.matchmakingProfile.update({
        where: { userId: u.userId },
        data: { religion: null, heightCm: null, smoking: null, wantsChildren: null, languages: [] },
      });
      await this.audit.log({ category: 'SYSTEM', action: 'matchmaking.data_purge', summary: 'Data opsional matchmaking dihapus (consent dicabut > 30 hari)', entityType: 'user', entityId: u.userId, actor: null });
    }
    return users.length;
  }

  // ---------------------------------------------------------------- profile
  async upsertProfile(user: AuthUser, input: MatchmakingProfileInput): Promise<MyMatchmakingView> {
    if (!(await this.activeConsent(user.id, 'MATCHMAKING_DATA'))) {
      throw Errors.forbidden('Setujui penggunaan data matchmaking terlebih dahulu', 'CONSENT_REQUIRED');
    }
    const data = { ...input, birthDate: new Date(`${input.birthDate}T00:00:00Z`) };
    await this.prisma.matchmakingProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    await this.audit.log({
      category: 'MATCHMAKING',
      action: 'matchmaking.profile_update',
      summary: `${user.displayName} memperbarui profil matchmaking`,
      entityType: 'user',
      entityId: user.id,
      metadata: { fields: Object.keys(input) },
    });
    return this.mine(user);
  }

  // -------------------------------------------------------------------- me
  async packages(): Promise<ProductView[]> {
    const rows = await this.prisma.product.findMany({ where: { type: 'MATCHMAKING', isActive: true }, orderBy: { sortOrder: 'asc' } });
    return rows.map(toProductView);
  }

  async mine(user: AuthUser): Promise<MyMatchmakingView> {
    const [profile, consent, settings, engagement, proposals, intros] = await Promise.all([
      this.prisma.matchmakingProfile.findUnique({ where: { userId: user.id } }),
      this.activeConsent(user.id, 'MATCHMAKING_DATA'),
      this.prisma.userSettings.findUnique({ where: { userId: user.id }, select: { openToMatchmaking: true } }),
      this.prisma.matchmakingEngagement.findFirst({ where: { clientId: user.id }, include: engagementInclude, orderBy: { createdAt: 'desc' } }),
      this.prisma.matchProposal.findMany({
        where: {
          OR: [
            { engagement: { clientId: user.id }, status: { not: 'EXPIRED' } },
            { candidateUserId: user.id, status: { in: ['SENT_TO_CANDIDATE', 'MATCHED'] } },
          ],
        },
        include: proposalInclude,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.introduction.findMany({
        where: { OR: [{ proposal: { engagement: { clientId: user.id } } }, { proposal: { candidateUserId: user.id } }] },
        include: introInclude,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return {
      profile: toMatchmakingProfile(profile),
      consent: consent ? { type: 'MATCHMAKING_DATA', version: consent.version, grantedAt: consent.grantedAt.toISOString() } : null,
      openToMatchmaking: settings?.openToMatchmaking ?? false,
      engagement: engagement ? toEngagement(engagement) : null,
      proposals: proposals.map((p) => toProposal(p, user.id)),
      introductions: intros.map((i) => toIntroduction(i, user.id)),
    };
  }

  // ------------------------------------------------------------- engagement
  async start(user: AuthUser, input: StartEngagementInput): Promise<MyMatchmakingView> {
    const product = await this.prisma.product.findUnique({ where: { id: input.productId } });
    if (!product || product.type !== 'MATCHMAKING' || !product.isActive) throw Errors.notFound('Paket matchmaking');
    const e = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'chibi:matchmaking:' + user.id}))`;
      const open = await tx.matchmakingEngagement.findFirst({ where: { clientId: user.id, status: { in: [...OPEN_ENGAGEMENT] } } });
      if (open) throw Errors.conflict('ENGAGEMENT_EXISTS', 'Anda masih memiliki program matchmaking yang berjalan');
      const created = await tx.matchmakingEngagement.create({
        data: { clientId: user.id, productId: product.id, introQuota: product.introQuota ?? 3, consultationNote: input.consultationNote ?? null },
      });
      await this.audit.log(
        { category: 'MATCHMAKING', action: 'matchmaking.consultation_request', summary: `${user.displayName} meminta konsultasi paket ${product.name}`, entityType: 'engagement', entityId: created.id },
        tx,
      );
      return created;
    });
    void this.notifyStaff('Permintaan konsultasi matchmaking', `${user.displayName} memilih paket ${product.name}`, { engagementId: e.id });
    return this.mine(user);
  }

  async checkout(engagementId: string, user: AuthUser): Promise<OrderView> {
    const order = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "matchmaking_engagements" WHERE "id" = ${engagementId} FOR UPDATE`;
      const e = await tx.matchmakingEngagement.findUnique({ where: { id: engagementId }, include: { product: true, order: true } });
      if (!e || e.clientId !== user.id) throw Errors.notFound('Program matchmaking');
      if (e.status === 'AWAITING_PAYMENT' && e.order && ['AWAITING_PAYMENT', 'AWAITING_VERIFICATION'].includes(e.order.status)) return e.order;
      if (e.status !== 'CONSULTATION') throw Errors.conflict('ENGAGEMENT_NOT_PAYABLE', 'Program ini tidak sedang menunggu pembayaran');
      const o = await this.orders.create(tx, {
        userId: user.id,
        productType: 'MATCHMAKING',
        productId: e.productId,
        itemName: `Matchmaking: ${e.product.name}`,
        baseAmount: e.product.price,
      });
      await tx.matchmakingEngagement.update({ where: { id: e.id }, data: { status: 'AWAITING_PAYMENT', orderId: o.id } });
      return o;
    });
    return this.orders.view(order.id, user);
  }

  async cancelEngagement(engagementId: string, user: AuthUser): Promise<MyMatchmakingView> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "matchmaking_engagements" WHERE "id" = ${engagementId} FOR UPDATE`;
      const e = await tx.matchmakingEngagement.findUnique({ where: { id: engagementId }, include: { order: true } });
      if (!e || e.clientId !== user.id) throw Errors.notFound('Program matchmaking');
      if (e.status !== 'CONSULTATION' && e.status !== 'AWAITING_PAYMENT') {
        throw Errors.conflict('ENGAGEMENT_ACTIVE', 'Program yang sudah berjalan hanya bisa dihentikan oleh matchmaker');
      }
      if (e.order?.status === 'AWAITING_VERIFICATION') throw Errors.conflict('PAYMENT_UNDER_REVIEW', 'Pembayaran sedang diverifikasi');
      if (e.order?.status === 'AWAITING_PAYMENT') await tx.order.update({ where: { id: e.order.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
      await tx.matchmakingEngagement.update({ where: { id: e.id }, data: { status: 'CANCELLED' } });
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.cancel', summary: `${user.displayName} membatalkan permintaan matchmaking`, entityType: 'engagement', entityId: e.id }, tx);
    });
    return this.mine(user);
  }

  async setPreferences(engagementId: string, user: AuthUser, input: MatchPreferencesInput): Promise<MyMatchmakingView> {
    const e = await this.prisma.matchmakingEngagement.findUnique({ where: { id: engagementId } });
    if (!e || e.clientId !== user.id) throw Errors.notFound('Program matchmaking');
    if (e.status === 'COMPLETED' || e.status === 'CANCELLED') throw Errors.conflict('ENGAGEMENT_CLOSED', 'Program sudah selesai');
    await this.prisma.matchPreference.upsert({ where: { engagementId }, create: { engagementId, ...input }, update: input });
    await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.preferences', summary: `${user.displayName} mengisi preferensi pasangan`, entityType: 'engagement', entityId: engagementId });
    if (e.matchmakerId) {
      void this.notifications.notify(e.matchmakerId, { type: 'MATCHMAKING', title: 'Preferensi klien diperbarui', body: `${user.displayName} memperbarui preferensi.`, data: { engagementId, admin: true } });
    }
    return this.mine(user);
  }

  // -------------------------------------------------------------- decisions
  async decide(proposalId: string, user: AuthUser, accept: boolean): Promise<MyMatchmakingView> {
    const notices: { userId: string; title: string; body: string; data: Record<string, unknown> }[] = [];
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.matchProposal.findUnique({
        where: { id: proposalId },
        include: { engagement: true, candidate: { select: { profile: { select: { displayName: true } } } } },
      });
      if (!p) throw Errors.notFound('Rekomendasi');
      if (p.expiresAt < new Date() && p.status !== 'MATCHED') throw Errors.conflict('PROPOSAL_EXPIRED', 'Rekomendasi ini sudah kedaluwarsa');
      const isClient = p.engagement.clientId === user.id;
      const isCandidate = p.candidateUserId === user.id;
      const matchmakerId = p.engagement.matchmakerId;

      if (isClient && p.status === 'SENT_TO_CLIENT') {
        await tx.matchProposal.update({
          where: { id: p.id },
          data: { clientDecision: accept, clientDecidedAt: new Date(), status: accept ? 'SENT_TO_CANDIDATE' : 'DECLINED', ...(accept ? { expiresAt: addDays(new Date(), BUSINESS_RULES.PROPOSAL_TTL_DAYS) } : {}) },
        });
        if (accept) notices.push({ userId: p.candidateUserId, title: 'Ada yang ingin berkenalan', body: 'Matchmaker Chibi punya rekomendasi perkenalan untuk Anda.', data: { href: '/matchmaking' } });
      } else if (isCandidate && p.status === 'SENT_TO_CANDIDATE') {
        await tx.matchProposal.update({
          where: { id: p.id },
          data: { candidateDecision: accept, candidateDecidedAt: new Date(), status: accept ? 'MATCHED' : 'DECLINED' },
        });
        if (accept) {
          const key = [p.engagement.clientId, p.candidateUserId].sort().join(':');
          const conv =
            (await tx.conversation.findUnique({ where: { directKey: key } })) ??
            (await tx.conversation.create({
              data: { type: 'DIRECT', directKey: key, members: { create: [{ userId: p.engagement.clientId }, { userId: p.candidateUserId }] } },
            }));
          const msg = await tx.message.create({
            data: { conversationId: conv.id, type: 'SYSTEM', body: 'Kalian berdua setuju untuk berkenalan lewat Chibi Matchmaking. Matchmaker akan membantu menjadwalkan pertemuan.' },
          });
          await tx.conversation.update({ where: { id: conv.id }, data: { lastMessageId: msg.id, lastMessageAt: msg.createdAt } });
          const intro = await tx.introduction.create({ data: { proposalId: p.id, conversationId: conv.id } });
          await tx.matchmakingEngagement.update({ where: { id: p.engagementId }, data: { introsUsed: { increment: 1 } } });
          notices.push({ userId: p.engagement.clientId, title: 'Perkenalan disetujui!', body: `${p.candidate.profile?.displayName} setuju berkenalan.`, data: { introductionId: intro.id, href: '/matchmaking' } });
        }
      } else {
        throw Errors.conflict('NOT_YOUR_TURN', 'Rekomendasi ini tidak sedang menunggu keputusan Anda');
      }
      if (matchmakerId) {
        notices.push({
          userId: matchmakerId,
          title: 'Keputusan rekomendasi',
          body: `${user.displayName} ${accept ? 'menerima' : 'menolak'} rekomendasi.`,
          data: { engagementId: p.engagementId, admin: true },
        });
      }
      await this.audit.log(
        {
          category: 'MATCHMAKING',
          action: accept ? 'matchmaking.proposal_accept' : 'matchmaking.proposal_decline',
          summary: `${user.displayName} (${isClient ? 'klien' : 'kandidat'}) ${accept ? 'menerima' : 'menolak'} rekomendasi perkenalan`,
          entityType: 'proposal',
          entityId: p.id,
        },
        tx,
      );
    });
    for (const n of notices) void this.notifications.notify(n.userId, { type: 'MATCHMAKING', title: n.title, body: n.body, data: n.data });
    return this.mine(user);
  }

  async feedback(introductionId: string, user: AuthUser, input: IntroFeedbackInput): Promise<MyMatchmakingView> {
    await this.prisma.$transaction(async (tx) => {
      const i = await tx.introduction.findUnique({ where: { id: introductionId }, include: { proposal: { include: { engagement: true } }, feedback: true } });
      if (!i) throw Errors.notFound('Perkenalan');
      const participants = [i.proposal.engagement.clientId, i.proposal.candidateUserId];
      if (!participants.includes(user.id)) throw Errors.notFound('Perkenalan');
      if (i.status === 'SCHEDULING' || i.status === 'CANCELLED') throw Errors.conflict('INTRO_NOT_HELD', 'Perkenalan belum berlangsung');
      if (i.feedback.some((f) => f.fromUserId === user.id)) throw Errors.conflict('FEEDBACK_EXISTS', 'Anda sudah memberi feedback');
      await tx.introductionFeedback.create({ data: { introductionId, fromUserId: user.id, ...input } });
      if (i.feedback.length + 1 >= 2) {
        await tx.introduction.update({ where: { id: i.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
      }
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.feedback', summary: `${user.displayName} memberi feedback perkenalan (${input.rating}/5)`, entityType: 'introduction', entityId: i.id }, tx);
    });
    return this.mine(user);
  }

  // ------------------------------------------------------------ fulfillment
  private async onPaid(order: Order, tx: Tx): Promise<void> {
    const e = await tx.matchmakingEngagement.findUnique({ where: { orderId: order.id }, include: { product: true } });
    if (!e) throw new Error(`Engagement untuk order ${order.id} tidak ditemukan`);
    const now = new Date();
    await tx.matchmakingEngagement.update({
      where: { id: e.id },
      data: { status: 'ACTIVE', startsAt: now, endsAt: addDays(now, e.product.durationDays ?? 30) },
    });
    await this.audit.log(
      { category: 'MATCHMAKING', action: 'matchmaking.activate', summary: `Program matchmaking ${e.product.name} aktif`, entityType: 'engagement', entityId: e.id, actor: { id: order.userId } },
      tx,
    );
    setImmediate(() => void this.notifyStaff('Klien matchmaking baru aktif', `Paket ${e.product.name} — tugaskan matchmaker`, { engagementId: e.id }));
  }

  private async onOrderClosed(order: Order, tx: Tx): Promise<void> {
    await tx.matchmakingEngagement.updateMany({ where: { orderId: order.id, status: 'AWAITING_PAYMENT' }, data: { status: 'CONSULTATION', orderId: null } });
  }

  // ------------------------------------------------------------------- jobs
  async runLifecycle(now = new Date()): Promise<{ proposalsExpired: number; engagementsCompleted: number }> {
    const p = await this.prisma.matchProposal.updateMany({
      where: { status: { in: ['SENT_TO_CLIENT', 'SENT_TO_CANDIDATE'] }, expiresAt: { lt: now } },
      data: { status: 'EXPIRED' },
    });
    const ended = await this.prisma.matchmakingEngagement.findMany({ where: { status: 'ACTIVE', endsAt: { lt: now } }, select: { id: true, clientId: true } });
    for (const e of ended) {
      await this.prisma.matchmakingEngagement.update({ where: { id: e.id }, data: { status: 'COMPLETED' } });
      await this.audit.log({ category: 'SYSTEM', action: 'matchmaking.complete', summary: 'Program matchmaking selesai (durasi paket habis)', entityType: 'engagement', entityId: e.id, actor: null });
      void this.notifications.notify(e.clientId, { type: 'MATCHMAKING', title: 'Program matchmaking selesai', body: 'Terima kasih sudah memakai Chibi Matchmaking!', data: { href: '/matchmaking' } });
    }
    return { proposalsExpired: p.count, engagementsCompleted: ended.length };
  }

  private async notifyStaff(title: string, body: string, data: Record<string, unknown>): Promise<void> {
    const staff = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', roles: { some: { role: { code: { in: ['ADMIN', 'SUPER_ADMIN'] } } } } },
      select: { id: true },
    });
    await this.notifications.notifyMany(staff.map((s) => s.id), { type: 'MATCHMAKING', title, body, data: { ...data, admin: true } });
  }
}

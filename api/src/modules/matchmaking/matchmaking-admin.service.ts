import { Injectable } from '@nestjs/common';
import {
  BUSINESS_RULES,
  Permission,
  type AdminEngagementDetail,
  type AdminEngagementListQuery,
  type AdminEngagementRow,
  type CandidateSearchQuery,
  type CandidateSearchRow,
  type CreateProposalInput,
  type Gender,
  type IntroductionStatus,
  type MaritalStatus,
  type MatchIntent,
  type Paged,
  type ScheduleIntroInput,
  type UserSummary,
} from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { NotificationsService } from '../notifications/notifications.service';
import { STAFF_ROLE_FILTER } from '../profiles/profiles.service';
import {
  candidateSelect,
  engagementInclude,
  introInclude,
  proposalInclude,
  toCandidateCard,
  toEngagement,
  toIntroduction,
  toMatchmakingProfile,
  toProposal,
} from './matchmaking.presenter';
import { addDays, birthDateRange, formatWib } from '../../common/utils';
import { toUserSummary, toUserSummaryWithEmail, userSummarySelect, userSummaryWithEmailSelect } from '../../common/presenters';
import type { Prisma } from '../../generated/prisma/client';

/**
 * Ruang kerja matchmaker. ADMIN melihat semua klien; MATCHMAKER hanya klien
 * yang ditugaskan kepadanya. Setiap kali data sensitif dibuka, tercatat di audit log.
 */
@Injectable()
export class MatchmakingAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private scope(staff: AuthUser): Prisma.MatchmakingEngagementWhereInput {
    return staff.permissions.includes(Permission.MATCHMAKING_VIEW_ALL) ? {} : { matchmakerId: staff.id };
  }

  private async loadForStaff(engagementId: string, staff: AuthUser) {
    const e = await this.prisma.matchmakingEngagement.findFirst({ where: { id: engagementId, ...this.scope(staff) }, include: engagementInclude });
    if (!e) throw Errors.notFound('Klien matchmaking');
    return e;
  }

  async list(q: AdminEngagementListQuery, staff: AuthUser): Promise<Paged<AdminEngagementRow>> {
    const where: Prisma.MatchmakingEngagementWhereInput = { ...this.scope(staff), status: q.status };
    const [rows, total] = await Promise.all([
      this.prisma.matchmakingEngagement.findMany({
        where,
        include: { ...engagementInclude, client: { select: userSummaryWithEmailSelect } },
        orderBy: { createdAt: 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.matchmakingEngagement.count({ where }),
    ]);
    return paged(rows.map((e) => ({ ...toEngagement(e), client: toUserSummaryWithEmail(e.client) })), total, q);
  }

  async detail(engagementId: string, staff: AuthUser): Promise<AdminEngagementDetail> {
    const e = await this.loadForStaff(engagementId, staff);
    const [client, profile, proposals, intros, notes] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: e.clientId }, select: userSummaryWithEmailSelect }),
      this.prisma.matchmakingProfile.findUnique({ where: { userId: e.clientId } }),
      this.prisma.matchProposal.findMany({ where: { engagementId }, include: proposalInclude, orderBy: { createdAt: 'desc' } }),
      this.prisma.introduction.findMany({ where: { proposal: { engagementId } }, include: introInclude, orderBy: { createdAt: 'desc' } }),
      this.prisma.matchmakerNote.findMany({ where: { engagementId }, include: { author: { select: userSummarySelect } }, orderBy: { createdAt: 'desc' } }),
    ]);
    await this.audit.logDurable({
      category: 'ADMIN',
      action: 'matchmaking.view_sensitive',
      summary: `${staff.displayName} membuka data matchmaking ${client.profile?.displayName ?? client.email}`,
      entityType: 'engagement',
      entityId: engagementId,
    });
    return {
      ...toEngagement(e),
      client: toUserSummaryWithEmail(client),
      clientProfile: toMatchmakingProfile(profile),
      proposals: proposals.map((p) => ({ ...toProposal(p, e.clientId), candidateDecision: p.candidateDecision, clientDecision: p.clientDecision })),
      introductions: intros.map((i) => ({
        ...toIntroduction(i, e.clientId),
        feedback: i.feedback.map((f) => ({ fromUserId: f.fromUserId, rating: f.rating, wantsToContinue: f.wantsToContinue, comment: f.comment })),
      })),
      notes: notes.map((n) => ({ id: n.id, author: toUserSummary(n.author), body: n.body, createdAt: n.createdAt.toISOString() })),
    };
  }

  async matchmakers(): Promise<(UserSummary & { activeClients: number })[]> {
    const rows = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', roles: { some: { role: { code: 'MATCHMAKER' } } } },
      select: { ...userSummarySelect, _count: { select: { engagementsAsMatchmaker: { where: { status: 'ACTIVE' } } } } },
    });
    return rows.map((u) => ({ ...toUserSummary(u), activeClients: u._count.engagementsAsMatchmaker }));
  }

  async assign(engagementId: string, matchmakerId: string, staff: AuthUser): Promise<AdminEngagementDetail> {
    const mm = await this.prisma.user.findFirst({
      where: { id: matchmakerId, status: 'ACTIVE', roles: { some: { role: { code: 'MATCHMAKER' } } } },
      select: { id: true, profile: { select: { displayName: true } } },
    });
    if (!mm) throw Errors.badRequest('NOT_MATCHMAKER', 'User ini bukan matchmaker aktif');
    const e = await this.prisma.$transaction(async (tx) => {
      const before = await tx.matchmakingEngagement.findUnique({ where: { id: engagementId } });
      if (!before) throw Errors.notFound('Klien matchmaking');
      const updated = await tx.matchmakingEngagement.update({ where: { id: engagementId }, data: { matchmakerId } });
      await this.audit.log(
        {
          category: 'MATCHMAKING',
          action: 'matchmaking.assign',
          summary: `${staff.displayName} menugaskan ${mm.profile?.displayName} sebagai matchmaker`,
          entityType: 'engagement',
          entityId: engagementId,
          changes: { matchmakerId: { from: before.matchmakerId, to: matchmakerId } },
        },
        tx,
      );
      return updated;
    });
    void this.notifications.notify(matchmakerId, { type: 'MATCHMAKING', title: 'Klien baru ditugaskan', body: 'Anda mendapat klien matchmaking baru.', data: { engagementId, admin: true } });
    void this.notifications.notify(e.clientId, { type: 'MATCHMAKING', title: 'Matchmaker Anda sudah ditentukan', body: `${mm.profile?.displayName} akan mendampingi Anda.`, data: { href: '/matchmaking' } });
    return this.detail(engagementId, staff);
  }

  async candidates(engagementId: string, q: CandidateSearchQuery, staff: AuthUser): Promise<Paged<CandidateSearchRow>> {
    const e = await this.loadForStaff(engagementId, staff);
    const range = birthDateRange(q.ageMin, q.ageMax);
    const where: Prisma.UserWhereInput = {
      id: { not: e.clientId },
      status: 'ACTIVE',
      deletedAt: null,
      ...STAFF_ROLE_FILTER,
      settings: { is: { openToMatchmaking: true } },
      consents: { some: { type: 'MATCHMAKING_DATA', revokedAt: null } },
      blocksMade: { none: { blockedId: e.clientId } },
      blocksReceived: { none: { blockerId: e.clientId } },
      matchmakingProfile: {
        is: {
          gender: q.gender,
          ...(q.city ? { city: { contains: q.city, mode: 'insensitive' } } : {}),
          ...(range.lte || range.gt ? { birthDate: { ...(range.lte ? { lte: range.lte } : {}), ...(range.gt ? { gt: range.gt } : {}) } } : {}),
        },
      },
    };
    const [rows, total, proposed] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: { ...candidateSelect, matchmakingProfile: true },
        orderBy: { createdAt: 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.user.count({ where }),
      this.prisma.matchProposal.findMany({ where: { engagementId }, select: { candidateUserId: true } }),
    ]);
    const already = new Set(proposed.map((p) => p.candidateUserId));
    return paged(
      rows.map((u) => ({
        ...toCandidateCard(u),
        gender: (u.matchmakingProfile?.gender as Gender) ?? null,
        maritalStatus: (u.matchmakingProfile?.maritalStatus as MaritalStatus) ?? null,
        intent: (u.matchmakingProfile?.intent as MatchIntent) ?? null,
        religion: u.matchmakingProfile?.religion ?? null,
        alreadyProposed: already.has(u.id),
      })),
      total,
      q,
    );
  }

  async propose(engagementId: string, input: CreateProposalInput, staff: AuthUser): Promise<AdminEngagementDetail> {
    const e = await this.loadForStaff(engagementId, staff);
    if (e.status !== 'ACTIVE') throw Errors.conflict('ENGAGEMENT_NOT_ACTIVE', 'Program belum aktif atau sudah selesai');
    if (e.introsUsed >= e.introQuota) throw Errors.conflict('QUOTA_REACHED', 'Kuota perkenalan paket ini sudah habis');
    const eligible = await this.prisma.user.count({
      where: {
        id: input.candidateUserId,
        status: 'ACTIVE',
        settings: { is: { openToMatchmaking: true } },
        consents: { some: { type: 'MATCHMAKING_DATA', revokedAt: null } },
        matchmakingProfile: { isNot: null },
        blocksMade: { none: { blockedId: e.clientId } },
        blocksReceived: { none: { blockerId: e.clientId } },
      },
    });
    if (!eligible || input.candidateUserId === e.clientId) throw Errors.badRequest('CANDIDATE_INELIGIBLE', 'Kandidat tidak tersedia untuk matchmaking');
    const exists = await this.prisma.matchProposal.findUnique({ where: { engagementId_candidateUserId: { engagementId, candidateUserId: input.candidateUserId } } });
    if (exists) throw Errors.conflict('ALREADY_PROPOSED', 'Kandidat ini sudah pernah direkomendasikan');
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.matchProposal.create({
        data: {
          engagementId,
          candidateUserId: input.candidateUserId,
          proposedById: staff.id,
          rationale: input.rationale,
          expiresAt: addDays(new Date(), BUSINESS_RULES.PROPOSAL_TTL_DAYS),
        },
      });
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.propose', summary: `${staff.displayName} mengirim rekomendasi kandidat ke klien`, entityType: 'proposal', entityId: p.id, metadata: { engagementId, candidateUserId: input.candidateUserId } }, tx);
    });
    void this.notifications.notify(e.clientId, { type: 'MATCHMAKING', title: 'Rekomendasi baru dari matchmaker', body: 'Lihat profil kandidat dan beri keputusan Anda.', data: { href: '/matchmaking/matches' } });
    return this.detail(engagementId, staff);
  }

  private async loadIntro(introductionId: string, staff: AuthUser) {
    const i = await this.prisma.introduction.findUnique({ where: { id: introductionId }, include: { proposal: { include: { engagement: true } } } });
    if (!i) throw Errors.notFound('Perkenalan');
    if (!staff.permissions.includes(Permission.MATCHMAKING_VIEW_ALL) && i.proposal.engagement.matchmakerId !== staff.id) throw Errors.notFound('Perkenalan');
    return i;
  }

  async schedule(introductionId: string, input: ScheduleIntroInput, staff: AuthUser): Promise<AdminEngagementDetail> {
    const i = await this.loadIntro(introductionId, staff);
    if (i.status === 'COMPLETED' || i.status === 'CANCELLED') throw Errors.conflict('INTRO_CLOSED', 'Perkenalan sudah selesai');
    const when = new Date(input.scheduledAt);
    await this.prisma.$transaction(async (tx) => {
      await tx.introduction.update({ where: { id: i.id }, data: { status: 'SCHEDULED', scheduledAt: when, venueName: input.venueName, address: input.address, notes: input.notes } });
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.schedule', summary: `${staff.displayName} menjadwalkan perkenalan ${formatWib(when)} di ${input.venueName}`, entityType: 'introduction', entityId: i.id }, tx);
    });
    void this.notifications.notifyMany([i.proposal.engagement.clientId, i.proposal.candidateUserId], {
      type: 'MATCHMAKING',
      title: 'Jadwal perkenalan',
      body: `${formatWib(when)} di ${input.venueName}.`,
      data: { introductionId: i.id, href: '/matchmaking/scheduled' },
    });
    return this.detail(i.proposal.engagementId, staff);
  }

  async setIntroStatus(introductionId: string, status: IntroductionStatus, staff: AuthUser): Promise<AdminEngagementDetail> {
    const i = await this.loadIntro(introductionId, staff);
    await this.prisma.$transaction(async (tx) => {
      await tx.introduction.update({ where: { id: i.id }, data: { status, ...(status === 'COMPLETED' ? { completedAt: new Date() } : {}) } });
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.intro_status', summary: `${staff.displayName} mengubah status perkenalan menjadi ${status}`, entityType: 'introduction', entityId: i.id, changes: { status: { from: i.status, to: status } } }, tx);
    });
    return this.detail(i.proposal.engagementId, staff);
  }

  async addNote(engagementId: string, body: string, staff: AuthUser): Promise<AdminEngagementDetail> {
    await this.loadForStaff(engagementId, staff);
    await this.prisma.matchmakerNote.create({ data: { engagementId, authorId: staff.id, body } });
    await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.note', summary: `${staff.displayName} menambah catatan klien`, entityType: 'engagement', entityId: engagementId });
    return this.detail(engagementId, staff);
  }

  async setEngagementStatus(engagementId: string, status: 'PAUSED' | 'ACTIVE' | 'COMPLETED', staff: AuthUser): Promise<AdminEngagementDetail> {
    const e = await this.loadForStaff(engagementId, staff);
    const allowed: Record<string, string[]> = { ACTIVE: ['PAUSED'], PAUSED: ['ACTIVE'], COMPLETED: ['ACTIVE', 'PAUSED'] };
    if (!allowed[status].includes(e.status)) throw Errors.conflict('INVALID_TRANSITION', `Tidak bisa mengubah dari ${e.status} ke ${status}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.matchmakingEngagement.update({ where: { id: engagementId }, data: { status } });
      await this.audit.log({ category: 'MATCHMAKING', action: 'matchmaking.status', summary: `${staff.displayName} mengubah status program menjadi ${status}`, entityType: 'engagement', entityId: engagementId, changes: { status: { from: e.status, to: status } } }, tx);
    });
    return this.detail(engagementId, staff);
  }
}

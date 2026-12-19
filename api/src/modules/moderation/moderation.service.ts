import { Injectable } from '@nestjs/common';
import type {
  AdminReportListQuery,
  AdminReportRow,
  BlockedUserView,
  CreateReportInput,
  ModerateUserInput,
  ModerationActionType,
  Paged,
  ReportReason,
  ReportStatus,
  ReportTargetType,
  ResolveReportInput,
  UserStatus,
} from '../../contracts';
import { LABELS } from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { NotificationsService } from '../notifications/notifications.service';
import { toUserSummary, userSummarySelect } from '../../common/presenters';
import { addDays, formatWib } from '../../common/utils';

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------------ blocks
  async block(user: AuthUser, targetId: string): Promise<{ ok: true }> {
    if (targetId === user.id) throw Errors.badRequest('SELF_BLOCK', 'Tidak bisa memblokir diri sendiri');
    const target = await this.prisma.user.findUnique({ where: { id: targetId }, select: { profile: { select: { displayName: true } } } });
    if (!target) throw Errors.notFound('Member');
    await this.prisma.$transaction(async (tx) => {
      await tx.block.upsert({ where: { blockerId_blockedId: { blockerId: user.id, blockedId: targetId } }, create: { blockerId: user.id, blockedId: targetId }, update: {} });
      // Permintaan pesan yang tertunda di antara keduanya ikut ditutup.
      await tx.messageRequest.updateMany({
        where: { status: 'PENDING', OR: [{ fromUserId: user.id, toUserId: targetId }, { fromUserId: targetId, toUserId: user.id }] },
        data: { status: 'DECLINED', respondedAt: new Date() },
      });
      await this.audit.log({ category: 'SAFETY', action: 'safety.block', summary: `${user.displayName} memblokir ${target.profile?.displayName}`, entityType: 'user', entityId: targetId }, tx);
    });
    return { ok: true };
  }

  async unblock(user: AuthUser, targetId: string): Promise<{ ok: true }> {
    const r = await this.prisma.block.deleteMany({ where: { blockerId: user.id, blockedId: targetId } });
    if (r.count) {
      await this.audit.log({ category: 'SAFETY', action: 'safety.unblock', summary: `${user.displayName} membuka blokir member`, entityType: 'user', entityId: targetId });
    }
    return { ok: true };
  }

  async blocked(user: AuthUser): Promise<BlockedUserView[]> {
    const rows = await this.prisma.block.findMany({
      where: { blockerId: user.id },
      include: { blocked: { select: userSummarySelect } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((b) => ({ user: toUserSummary(b.blocked), blockedAt: b.createdAt.toISOString() }));
  }

  // ----------------------------------------------------------------- reports
  async report(user: AuthUser, input: CreateReportInput): Promise<{ id: string }> {
    if (input.targetUserId === user.id) throw Errors.badRequest('SELF_REPORT', 'Tidak bisa melaporkan diri sendiri');
    const target = await this.prisma.user.findUnique({ where: { id: input.targetUserId }, select: { id: true } });
    if (!target) throw Errors.notFound('Member');
    let targetMessageId: bigint | null = null;
    if (input.targetType === 'MESSAGE') {
      if (!input.targetMessageId) throw Errors.badRequest('MESSAGE_REQUIRED', 'Pesan yang dilaporkan wajib dipilih');
      const msg = await this.prisma.message.findUnique({ where: { id: BigInt(input.targetMessageId) }, select: { id: true, senderId: true, conversationId: true } });
      const isMember = msg
        ? await this.prisma.conversationMember.count({ where: { conversationId: msg.conversationId, userId: user.id } })
        : 0;
      if (!msg || msg.senderId !== input.targetUserId || !isMember) throw Errors.badRequest('MESSAGE_INVALID', 'Pesan tidak valid');
      targetMessageId = msg.id;
    }
    if (input.targetType === 'GROUP_POST') {
      const post = input.targetPostId ? await this.prisma.groupPost.findUnique({ where: { id: input.targetPostId } }) : null;
      if (!post || post.authorId !== input.targetUserId) throw Errors.badRequest('POST_INVALID', 'Postingan tidak valid');
    }
    const report = await this.prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: input.targetType,
        targetUserId: input.targetUserId,
        targetMessageId,
        targetPostId: input.targetPostId ?? null,
        reason: input.reason,
        description: input.description,
      },
    });
    await this.audit.log({
      category: 'SAFETY',
      action: 'safety.report',
      summary: `${user.displayName} melaporkan member (${LABELS.reportReason[input.reason]})`,
      entityType: 'report',
      entityId: report.id,
      metadata: { targetUserId: input.targetUserId, targetType: input.targetType },
    });
    return { id: report.id };
  }

  async adminReports(q: AdminReportListQuery): Promise<Paged<AdminReportRow>> {
    const where = { status: q.status };
    const [rows, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: {
          reporter: { select: userSummarySelect },
          targetUser: { select: { ...userSummarySelect, status: true } },
          targetMessage: { select: { id: true, body: true } },
          targetPost: { select: { id: true, body: true } },
        },
        orderBy: { createdAt: q.status === 'OPEN' ? 'asc' : 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.report.count({ where }),
    ]);
    return paged(
      rows.map((r) => ({
        id: r.id,
        reporter: toUserSummary(r.reporter),
        targetType: r.targetType as ReportTargetType,
        targetUser: { ...toUserSummary(r.targetUser), status: r.targetUser.status as UserStatus },
        targetMessage: r.targetMessage ? { id: r.targetMessage.id.toString(), body: r.targetMessage.body } : null,
        targetPost: r.targetPost,
        reason: r.reason as ReportReason,
        description: r.description,
        status: r.status as ReportStatus,
        resolutionNote: r.resolutionNote,
        resolvedAt: r.resolvedAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      total,
      q,
    );
  }

  async resolveReport(reportId: string, staff: AuthUser, input: ResolveReportInput): Promise<{ ok: true }> {
    await this.prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({ where: { id: reportId } });
      if (!report) throw Errors.notFound('Laporan');
      if (report.status === 'ACTION_TAKEN' || report.status === 'DISMISSED') throw Errors.conflict('REPORT_RESOLVED', 'Laporan sudah diselesaikan');
      if (input.outcome === 'ACTION_TAKEN') {
        if (!input.action) throw Errors.badRequest('ACTION_REQUIRED', 'Pilih tindakan yang diambil');
        if (input.action === 'REMOVE_CONTENT') {
          if (report.targetMessageId) await tx.message.update({ where: { id: report.targetMessageId }, data: { deletedAt: new Date() } });
          if (report.targetPostId) await tx.groupPost.update({ where: { id: report.targetPostId }, data: { deletedAt: new Date() } });
        }
        await this.applyAction(tx, staff, report.targetUserId, input.action, input.note, input.suspendDays, report.id);
      }
      await tx.report.update({
        where: { id: reportId },
        data: { status: input.outcome, resolutionNote: input.note, resolvedAt: new Date(), assignedToId: staff.id },
      });
      await this.audit.log(
        {
          category: 'SAFETY',
          action: 'report.resolve',
          summary: `${staff.displayName} menyelesaikan laporan: ${LABELS.reportStatus[input.outcome]}${input.action ? ` (${input.action})` : ''}`,
          entityType: 'report',
          entityId: reportId,
          metadata: { outcome: input.outcome, action: input.action ?? null, note: input.note },
        },
        tx,
      );
    });
    return { ok: true };
  }

  async moderateUser(targetId: string, staff: AuthUser, input: ModerateUserInput): Promise<{ ok: true }> {
    if (targetId === staff.id) throw Errors.badRequest('SELF_MODERATION', 'Tidak bisa menindak akun sendiri');
    await this.prisma.$transaction((tx) => this.applyAction(tx, staff, targetId, input.action, input.reason, input.suspendDays, null));
    return { ok: true };
  }

  private async applyAction(
    tx: Tx,
    staff: AuthUser,
    targetId: string,
    action: ModerationActionType,
    reason: string,
    suspendDays: number | undefined,
    reportId: string | null,
  ): Promise<void> {
    const target = await tx.user.findUnique({
      where: { id: targetId },
      select: { status: true, profile: { select: { displayName: true } }, roles: { select: { role: { select: { code: true } } } } },
    });
    if (!target) throw Errors.notFound('Member');
    const targetIsStaff = target.roles.some((r) => r.role.code !== 'USER');
    if (targetIsStaff && !staff.roles.includes('SUPER_ADMIN')) throw Errors.forbidden('Hanya Super Admin yang bisa menindak akun staf');

    let expiresAt: Date | null = null;
    let status: UserStatus | null = null;
    if (action === 'SUSPEND') {
      expiresAt = addDays(new Date(), suspendDays ?? 7);
      status = 'SUSPENDED';
    } else if (action === 'BAN') {
      status = 'BANNED';
    } else if (action === 'UNBAN') {
      status = 'ACTIVE';
    }
    if (status) {
      await tx.user.update({ where: { id: targetId }, data: { status, suspendedUntil: expiresAt } });
      if (status !== 'ACTIVE') await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    const act = await tx.moderationAction.create({ data: { targetUserId: targetId, reportId, action, reason, expiresAt, actorId: staff.id } });
    await this.audit.log(
      {
        category: 'SAFETY',
        action: `moderation.${action.toLowerCase()}`,
        summary: `${staff.displayName} memberi tindakan ${action} kepada ${target.profile?.displayName}: ${reason}${expiresAt ? ` (sampai ${formatWib(expiresAt)})` : ''}`,
        entityType: 'user',
        entityId: targetId,
        changes: status ? { status: { from: target.status, to: status } } : undefined,
        metadata: { moderationActionId: act.id, reportId },
      },
      tx,
    );
    if (status && status !== 'ACTIVE') setImmediate(() => this.realtime.disconnectUser(targetId));
    if (action === 'WARN') {
      setImmediate(() =>
        void this.notifications.notify(targetId, { type: 'SYSTEM', title: 'Peringatan dari tim Chibi', body: reason, data: { href: '/safety/guidelines' } }),
      );
    }
  }
}

import { Injectable } from '@nestjs/common';
import {
  type AdminStatsView,
  type AdminUserDetail,
  type AdminUserListQuery,
  type AdminUserRow,
  type AuditActorType,
  type AuditCategory,
  type AuditLogQuery,
  type AuditLogView,
  type CreateStaffInput,
  type Paged,
  type RoleCode,
  type SubscriptionStatus,
  type UserStatus,
} from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { ProfilesService } from '../profiles/profiles.service';
import { SubscriptionsService } from '../billing/subscriptions.service';
import { AuthService } from '../identity/auth.service';
import { isPremiumSub } from '../../common/presenters';
import { addDays } from '../../common/utils';
import type { AuditLog, Prisma } from '../../generated/prisma/client';

const userRowSelect = {
  id: true,
  email: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  lastLoginAt: true,
  suspendedUntil: true,
  profile: { select: { displayName: true, verifiedAt: true, avatar: { select: { url: true } } } },
  roles: { select: { role: { select: { code: true } } } },
  subscription: { select: { status: true, graceEndsAt: true } },
} satisfies Prisma.UserSelect;
type UserRowData = Prisma.UserGetPayload<{ select: typeof userRowSelect }>;

const ELEVATED: RoleCode[] = ['ADMIN', 'SUPER_ADMIN'];

@Injectable()
export class BackofficeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly profiles: ProfilesService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  private row(u: UserRowData): AdminUserRow {
    return {
      id: u.id,
      email: u.email,
      displayName: u.profile?.displayName ?? u.email,
      avatarUrl: u.profile?.avatar?.url ?? null,
      roles: u.roles.map((r) => r.role.code as RoleCode),
      status: u.status as UserStatus,
      isPremium: isPremiumSub(u.subscription),
      premiumStatus: (u.subscription?.status as SubscriptionStatus) ?? null,
      isVerified: !!u.profile?.verifiedAt,
      emailVerified: !!u.emailVerifiedAt,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    };
  }

  // ------------------------------------------------------------------ stats
  async stats(): Promise<AdminStatsView> {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [total, newUsers, active, grace, pendingProofs, revenue, upcoming, openReports, readyRefunds, activeMm, unassigned] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { createdAt: { gte: addDays(now, -7) } } }),
      this.prisma.subscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.subscription.count({ where: { status: 'GRACE' } }),
      this.prisma.paymentProof.count({ where: { status: 'PENDING' } }),
      this.prisma.order.aggregate({ where: { status: 'PAID', paidAt: { gte: monthStart } }, _sum: { totalAmount: true } }),
      this.prisma.event.count({ where: { status: { in: ['PUBLISHED', 'CLOSED'] }, startsAt: { gte: now } } }),
      this.prisma.report.count({ where: { status: { in: ['OPEN', 'IN_REVIEW'] } } }),
      this.prisma.refund.count({ where: { status: 'READY' } }),
      this.prisma.matchmakingEngagement.count({ where: { status: 'ACTIVE' } }),
      this.prisma.matchmakingEngagement.count({ where: { status: { in: ['CONSULTATION', 'ACTIVE'] }, matchmakerId: null } }),
    ]);
    return {
      users: { total, newLast7Days: newUsers },
      premium: { active, grace },
      payments: { pendingProofs, revenueThisMonth: revenue._sum.totalAmount ?? 0 },
      events: { upcoming },
      reports: { open: openReports },
      refunds: { ready: readyRefunds },
      matchmaking: { active: activeMm, unassigned },
    };
  }

  // ------------------------------------------------------------------ users
  async users(q: AdminUserListQuery): Promise<Paged<AdminUserRow>> {
    const now = new Date();
    const where: Prisma.UserWhereInput = {
      status: q.status,
      ...(q.role ? { roles: { some: { role: { code: q.role } } } } : {}),
      ...(q.premium === 'yes' ? { subscription: { is: { status: { in: ['ACTIVE', 'GRACE'] }, graceEndsAt: { gt: now } } } } : {}),
      ...(q.premium === 'no'
        ? { OR: [{ subscription: { is: null } }, { subscription: { is: { status: { in: ['EXPIRED', 'CANCELLED'] } } } }] }
        : {}),
      ...(q.q
        ? {
            AND: [
              {
                OR: [
                  { id: q.q },
                  { email: { contains: q.q, mode: 'insensitive' } },
                  { profile: { is: { displayName: { contains: q.q, mode: 'insensitive' } } } },
                ],
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({ where, select: userRowSelect, orderBy: { createdAt: 'desc' }, ...pageArgs(q) }),
      this.prisma.user.count({ where }),
    ]);
    return paged(rows.map((u) => this.row(u)), total, q);
  }

  async user(id: string, staff: AuthUser): Promise<AdminUserDetail> {
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...userRowSelect,
        _count: { select: { orders: true, registrations: true, groupMemberships: { where: { status: 'ACTIVE' } }, reportsAgainst: true } },
        moderationsReceived: {
          include: { actor: { select: { profile: { select: { displayName: true } } } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!u) throw Errors.notFound('User');
    const [profile, subscription] = await Promise.all([this.profiles.profileView(id), this.subscriptions.getMine(id)]);
    await this.audit.logDurable({ category: 'ADMIN', action: 'user.view', summary: `${staff.displayName} membuka detail user ${u.profile?.displayName ?? u.email}`, entityType: 'user', entityId: id });
    return {
      ...this.row(u),
      profile,
      subscription,
      suspendedUntil: u.suspendedUntil?.toISOString() ?? null,
      moderation: u.moderationsReceived.map((m) => ({
        id: m.id,
        action: m.action,
        reason: m.reason,
        actor: m.actor.profile?.displayName ?? '-',
        createdAt: m.createdAt.toISOString(),
        expiresAt: m.expiresAt?.toISOString() ?? null,
      })),
      counts: {
        orders: u._count.orders,
        registrations: u._count.registrations,
        groups: u._count.groupMemberships,
        reportsAgainst: u._count.reportsAgainst,
      },
    };
  }

  async setRoles(id: string, roles: RoleCode[], staff: AuthUser): Promise<AdminUserDetail> {
    if (id === staff.id) throw Errors.badRequest('SELF_ROLE', 'Tidak bisa mengubah role akun sendiri');
    const wanted = [...new Set<RoleCode>(['USER', ...roles])];
    const target = await this.prisma.user.findUnique({ where: { id }, select: { roles: { select: { role: { select: { code: true } } } }, profile: { select: { displayName: true } } } });
    if (!target) throw Errors.notFound('User');
    const current = target.roles.map((r) => r.role.code as RoleCode);
    const touchesElevated = [...current, ...wanted].some((r) => ELEVATED.includes(r) && current.includes(r) !== wanted.includes(r));
    if (touchesElevated && !staff.roles.includes('SUPER_ADMIN')) throw Errors.forbidden('Hanya Super Admin yang bisa memberi/mencabut role Admin');

    await this.prisma.$transaction(async (tx) => {
      const roleRows = await tx.role.findMany({ where: { code: { in: wanted } } });
      await tx.userRole.deleteMany({ where: { userId: id, role: { code: { notIn: wanted } } } });
      await tx.userRole.createMany({ data: roleRows.map((r) => ({ userId: id, roleId: r.id, grantedById: staff.id })), skipDuplicates: true });
      await this.audit.log(
        {
          category: 'ADMIN',
          action: 'user.roles',
          summary: `${staff.displayName} mengubah role ${target.profile?.displayName}: ${current.join(', ')} → ${wanted.join(', ')}`,
          entityType: 'user',
          entityId: id,
          changes: { roles: { from: current, to: wanted } },
        },
        tx,
      );
    });
    this.realtime.disconnectUser(id);
    return this.user(id, staff);
  }

  async setVerified(id: string, verified: boolean, staff: AuthUser): Promise<AdminUserDetail> {
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.profile.update({ where: { userId: id }, data: { verifiedAt: verified ? new Date() : null, verifiedById: verified ? staff.id : null } });
      await this.audit.log(
        { category: 'ADMIN', action: verified ? 'user.verify' : 'user.unverify', summary: `${staff.displayName} ${verified ? 'memberi' : 'mencabut'} badge verified ${p.displayName}`, entityType: 'user', entityId: id },
        tx,
      );
    });
    return this.user(id, staff);
  }

  async createStaff(input: CreateStaffInput, staff: AuthUser): Promise<AdminUserDetail> {
    if (ELEVATED.includes(input.role) && !staff.roles.includes('SUPER_ADMIN')) throw Errors.forbidden('Hanya Super Admin yang bisa membuat akun Admin');
    if (await this.prisma.user.findUnique({ where: { email: input.email } })) throw Errors.conflict('EMAIL_TAKEN', 'Email sudah terdaftar');
    const passwordHash = await AuthService.hashPassword(input.password);
    const created = await this.prisma.$transaction(async (tx) => {
      const roles = await tx.role.findMany({ where: { code: { in: ['USER', input.role] } } });
      const u = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          emailVerifiedAt: new Date(),
          profile: { create: { displayName: input.displayName } },
          settings: { create: { showInDiscover: false, whoCanMessage: 'NOBODY' } },
          roles: { create: roles.map((r) => ({ roleId: r.id, grantedById: staff.id })) },
        },
      });
      await this.audit.log(
        { category: 'ADMIN', action: 'staff.create', summary: `${staff.displayName} membuat akun ${input.role} ${input.displayName}`, entityType: 'user', entityId: u.id, metadata: { role: input.role, email: input.email } },
        tx,
      );
      return u;
    });
    return this.user(created.id, staff);
  }

  // ------------------------------------------------------------------ audit
  private auditWhere(q: AuditLogQuery): Prisma.AuditLogWhereInput {
    return {
      actorId: q.actorId,
      category: q.category,
      ...(q.action ? { action: { startsWith: q.action } } : {}),
      entityType: q.entityType,
      entityId: q.entityId,
      ...(q.from || q.to ? { occurredAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) } } : {}),
      ...(q.cursor ? { id: { lt: BigInt(q.cursor) } } : {}),
    };
  }

  private auditView(a: AuditLog & { actor: { id: string; email: string; profile: { displayName: string } | null } | null }): AuditLogView {
    return {
      id: a.id.toString(),
      occurredAt: a.occurredAt.toISOString(),
      actorType: a.actorType as AuditActorType,
      actor: a.actor ? { id: a.actor.id, email: a.actor.email, displayName: a.actor.profile?.displayName ?? a.actor.email } : null,
      actorRole: a.actorRole,
      category: a.category as AuditCategory,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      summary: a.summary,
      changes: (a.changes as Record<string, unknown> | null) ?? null,
      metadata: (a.metadata as Record<string, unknown> | null) ?? null,
      ip: a.ip,
      userAgent: a.userAgent,
    };
  }

  async auditLogs(q: AuditLogQuery): Promise<{ items: AuditLogView[]; nextCursor: string | null }> {
    const rows = await this.prisma.auditLog.findMany({
      where: this.auditWhere(q),
      include: { actor: { select: { id: true, email: true, profile: { select: { displayName: true } } } } },
      orderBy: { id: 'desc' },
      take: q.limit + 1,
    });
    const items = rows.slice(0, q.limit).map((a) => this.auditView(a));
    return { items, nextCursor: rows.length > q.limit ? items[items.length - 1].id : null };
  }

  /** Aktivitas yang terkait satu user: sebagai pelaku ATAU sebagai objek. */
  async userTimeline(userId: string, q: AuditLogQuery): Promise<{ items: AuditLogView[]; nextCursor: string | null }> {
    const rows = await this.prisma.auditLog.findMany({
      where: {
        AND: [
          { OR: [{ actorId: userId }, { entityType: 'user', entityId: userId }] },
          { ...(q.cursor ? { id: { lt: BigInt(q.cursor) } } : {}), category: q.category },
        ],
      },
      include: { actor: { select: { id: true, email: true, profile: { select: { displayName: true } } } } },
      orderBy: { id: 'desc' },
      take: q.limit + 1,
    });
    const items = rows.slice(0, q.limit).map((a) => this.auditView(a));
    return { items, nextCursor: rows.length > q.limit ? items[items.length - 1].id : null };
  }

  async exportAudit(q: AuditLogQuery, staff: AuthUser): Promise<string> {
    const rows = await this.prisma.auditLog.findMany({
      where: this.auditWhere({ ...q, cursor: undefined }),
      include: { actor: { select: { id: true, email: true, profile: { select: { displayName: true } } } } },
      orderBy: { id: 'desc' },
      take: 50_000,
    });
    await this.audit.logDurable({
      category: 'ADMIN',
      action: 'audit.export',
      summary: `${staff.displayName} mengekspor ${rows.length} baris audit log`,
      metadata: { filter: q },
    });
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ['id', 'occurredAt', 'actorType', 'actorEmail', 'actorRole', 'category', 'action', 'entityType', 'entityId', 'summary', 'ip'];
    const lines = rows.map((a) =>
      [a.id.toString(), a.occurredAt.toISOString(), a.actorType, a.actor?.email, a.actorRole, a.category, a.action, a.entityType, a.entityId, a.summary, a.ip].map(esc).join(','),
    );
    return [header.join(','), ...lines].join('\n');
  }
}

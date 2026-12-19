import { Injectable, OnModuleInit } from '@nestjs/common';
import type {
  CreateCommentInput,
  CreatePostInput,
  GroupCardView,
  GroupCategory,
  GroupCommentView,
  GroupDetailView,
  GroupListQuery,
  GroupMemberRole,
  GroupMemberStatus,
  GroupPostView,
  Paged,
  UpsertGroupInput,
  UserSummary,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { EntitlementsService } from '../billing/entitlements.service';
import { SubscriptionsService } from '../billing/subscriptions.service';
import { MediaService } from '../media/media.service';
import { toUserSummary, userSummarySelect } from '../../common/presenters';
import { uniqueSlug } from '../../common/utils';
import type { Group, GroupMember, Prisma } from '../../generated/prisma/client';

const groupInclude = {
  coverMedia: { select: { url: true } },
  members: {
    where: { status: 'ACTIVE' as const },
    select: { user: { select: { profile: { select: { avatar: { select: { url: true } } } } } } },
    orderBy: { joinedAt: 'asc' as const },
    take: 5,
  },
} satisfies Prisma.GroupInclude;
type GroupRow = Prisma.GroupGetPayload<{ include: typeof groupInclude }>;

@Injectable()
export class GroupsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly entitlements: EntitlementsService,
    private readonly subscriptions: SubscriptionsService,
    private readonly media: MediaService,
  ) {}

  /** Premium habis → keanggotaan dibekukan; Premium aktif lagi → dibuka kembali. */
  onModuleInit(): void {
    this.subscriptions.onExpired(async (userId, tx) => {
      const active = await tx.groupMember.findMany({ where: { userId, status: 'ACTIVE' }, select: { groupId: true } });
      if (!active.length) return;
      await tx.groupMember.updateMany({ where: { userId, status: 'ACTIVE' }, data: { status: 'FROZEN', frozenAt: new Date() } });
      for (const g of active) await this.recount(tx, g.groupId);
      await this.audit.log(
        { category: 'GROUP', action: 'group.freeze', summary: `${active.length} keanggotaan grup dibekukan karena Premium berakhir`, entityType: 'user', entityId: userId, actor: null },
        tx,
      );
    });
    this.subscriptions.onActivated(async (userId, tx) => {
      const frozen = await tx.groupMember.findMany({ where: { userId, status: 'FROZEN' }, select: { groupId: true } });
      if (!frozen.length) return;
      await tx.groupMember.updateMany({ where: { userId, status: 'FROZEN' }, data: { status: 'ACTIVE', frozenAt: null } });
      for (const g of frozen) await this.recount(tx, g.groupId);
      await this.audit.log(
        { category: 'GROUP', action: 'group.unfreeze', summary: `${frozen.length} keanggotaan grup dibuka kembali`, entityType: 'user', entityId: userId, actor: null },
        tx,
      );
    });
  }

  private async recount(tx: Tx, groupId: string): Promise<void> {
    const n = await tx.groupMember.count({ where: { groupId, status: 'ACTIVE' } });
    await tx.group.update({ where: { id: groupId }, data: { memberCount: n } });
  }

  private card(g: GroupRow, membership: GroupMember | null | undefined): GroupCardView {
    return {
      id: g.id,
      slug: g.slug,
      name: g.name,
      description: g.description,
      category: g.category as GroupCategory,
      coverUrl: g.coverMedia?.url ?? g.coverUrl,
      isOfficial: g.isOfficial,
      memberCount: g.memberCount,
      membership:
        membership && (membership.status === 'ACTIVE' || membership.status === 'FROZEN')
          ? { status: membership.status as GroupMemberStatus, role: membership.role as GroupMemberRole, joinedAt: membership.joinedAt.toISOString() }
          : null,
      memberPreview: g.members.map((m) => m.user.profile?.avatar?.url).filter((u): u is string => !!u),
    };
  }

  private async memberships(userId: string | undefined, groupIds: string[]): Promise<Map<string, GroupMember>> {
    if (!userId || !groupIds.length) return new Map();
    const rows = await this.prisma.groupMember.findMany({ where: { userId, groupId: { in: groupIds } } });
    return new Map(rows.map((m) => [m.groupId, m]));
  }

  // ------------------------------------------------------------------- read
  async list(q: GroupListQuery, viewer: AuthUser | null): Promise<Paged<GroupCardView>> {
    const where: Prisma.GroupWhereInput = {
      status: 'ACTIVE',
      deletedAt: null,
      category: q.category,
      ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { description: { contains: q.q, mode: 'insensitive' } }] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.group.findMany({ where, include: groupInclude, orderBy: [{ isOfficial: 'desc' }, { memberCount: 'desc' }], ...pageArgs(q) }),
      this.prisma.group.count({ where }),
    ]);
    const mine = await this.memberships(viewer?.id, rows.map((r) => r.id));
    return paged(rows.map((g) => this.card(g, mine.get(g.id))), total, q);
  }

  async mine(user: AuthUser): Promise<GroupCardView[]> {
    const rows = await this.prisma.group.findMany({
      where: { deletedAt: null, members: { some: { userId: user.id, status: { in: ['ACTIVE', 'FROZEN'] } } } },
      include: groupInclude,
      orderBy: { name: 'asc' },
    });
    const mine = await this.memberships(user.id, rows.map((r) => r.id));
    return rows.map((g) => this.card(g, mine.get(g.id)));
  }

  async detail(idOrSlug: string, viewer: AuthUser | null): Promise<GroupDetailView> {
    const g = await this.prisma.group.findFirst({ where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null }, include: groupInclude });
    if (!g || (g.status === 'ARCHIVED' && !viewer?.isStaff)) throw Errors.notFound('Grup');
    const m = (await this.memberships(viewer?.id, [g.id])).get(g.id);
    return {
      ...this.card(g, m),
      rules: g.rules,
      conversationId: m?.status === 'ACTIVE' ? g.conversationId : null,
      createdAt: g.createdAt.toISOString(),
    };
  }

  async members(groupId: string, viewer: AuthUser): Promise<(UserSummary & { role: GroupMemberRole })[]> {
    await this.assertActiveMember(groupId, viewer);
    const rows = await this.prisma.groupMember.findMany({
      where: { groupId, status: 'ACTIVE' },
      include: { user: { select: userSummarySelect } },
      orderBy: [{ role: 'desc' }, { joinedAt: 'asc' }],
      take: 200,
    });
    return rows.map((m) => ({ ...toUserSummary(m.user), role: m.role as GroupMemberRole }));
  }

  async assertActiveMember(groupId: string, viewer: AuthUser): Promise<GroupMember> {
    const m = await this.prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: viewer.id } } });
    if (m?.status === 'ACTIVE') return m;
    if (m?.status === 'FROZEN') throw Errors.premiumRequired();
    throw Errors.forbidden('Gabung grup terlebih dahulu', 'NOT_GROUP_MEMBER');
  }

  // ----------------------------------------------------------- membership
  async join(groupId: string, user: AuthUser): Promise<GroupDetailView> {
    await this.entitlements.assertPremium(user.id);
    await this.prisma.$transaction(async (tx) => {
      const g = await tx.group.findUnique({ where: { id: groupId } });
      if (!g || g.status !== 'ACTIVE' || g.deletedAt) throw Errors.notFound('Grup');
      const existing = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: user.id } } });
      if (existing?.status === 'ACTIVE') throw Errors.conflict('ALREADY_MEMBER', 'Anda sudah bergabung di grup ini');
      if (existing?.status === 'REMOVED') throw Errors.forbidden('Anda telah dikeluarkan dari grup ini', 'REMOVED_FROM_GROUP');
      await tx.groupMember.upsert({
        where: { groupId_userId: { groupId, userId: user.id } },
        create: { groupId, userId: user.id },
        update: { status: 'ACTIVE', leftAt: null, frozenAt: null, joinedAt: new Date() },
      });
      if (g.conversationId) {
        await tx.conversationMember.upsert({
          where: { conversationId_userId: { conversationId: g.conversationId, userId: user.id } },
          create: { conversationId: g.conversationId, userId: user.id },
          update: { leftAt: null },
        });
      }
      await this.recount(tx, groupId);
      await this.audit.log({ category: 'GROUP', action: 'group.join', summary: `${user.displayName} bergabung ke grup ${g.name}`, entityType: 'group', entityId: groupId }, tx);
    });
    return this.detail(groupId, user);
  }

  async leave(groupId: string, user: AuthUser): Promise<GroupDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const m = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: user.id } }, include: { group: true } });
      if (!m || (m.status !== 'ACTIVE' && m.status !== 'FROZEN')) throw Errors.conflict('NOT_GROUP_MEMBER', 'Anda bukan anggota grup ini');
      await tx.groupMember.update({ where: { groupId_userId: { groupId, userId: user.id } }, data: { status: 'LEFT', leftAt: new Date() } });
      if (m.group.conversationId) {
        await tx.conversationMember.updateMany({ where: { conversationId: m.group.conversationId, userId: user.id }, data: { leftAt: new Date() } });
        this.realtime.leaveConversation(user.id, m.group.conversationId);
      }
      await this.recount(tx, groupId);
      await this.audit.log({ category: 'GROUP', action: 'group.leave', summary: `${user.displayName} keluar dari grup ${m.group.name}`, entityType: 'group', entityId: groupId }, tx);
    });
    return this.detail(groupId, user);
  }

  // ------------------------------------------------------------------ posts
  async posts(groupId: string, viewer: AuthUser, before?: string): Promise<GroupPostView[]> {
    await this.assertActiveMember(groupId, viewer);
    const rows = await this.prisma.groupPost.findMany({
      where: { groupId, deletedAt: null, ...(before ? { createdAt: { lt: new Date(before) } } : {}) },
      include: { author: { select: userSummarySelect }, _count: { select: { comments: { where: { deletedAt: null } } } } },
      orderBy: [{ pinnedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: 30,
    });
    const mediaIds = rows.flatMap((r) => r.mediaIds);
    const media = mediaIds.length ? await this.prisma.media.findMany({ where: { id: { in: mediaIds } }, select: { id: true, url: true } }) : [];
    const urlOf = new Map(media.map((m) => [m.id, m.url]));
    return rows.map((p) => ({
      id: p.id,
      author: toUserSummary(p.author),
      body: p.body,
      mediaUrls: p.mediaIds.map((id) => urlOf.get(id)).filter((u): u is string => !!u),
      commentCount: p._count.comments,
      createdAt: p.createdAt.toISOString(),
      isMine: p.authorId === viewer.id,
    }));
  }

  async createPost(groupId: string, user: AuthUser, input: CreatePostInput): Promise<GroupPostView> {
    await this.assertActiveMember(groupId, user);
    for (const id of input.mediaIds) await this.media.assertOwned(id, user.id, ['PHOTO', 'CHAT']);
    const post = await this.prisma.groupPost.create({ data: { groupId, authorId: user.id, body: input.body, mediaIds: input.mediaIds } });
    await this.audit.log({ category: 'GROUP', action: 'group.post_create', summary: `${user.displayName} membuat postingan di grup`, entityType: 'group_post', entityId: post.id, metadata: { groupId } });
    return (await this.posts(groupId, user)).find((p) => p.id === post.id)!;
  }

  async deletePost(postId: string, user: AuthUser): Promise<{ ok: true }> {
    const post = await this.prisma.groupPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw Errors.notFound('Postingan');
    const member = await this.prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: post.groupId, userId: user.id } } });
    const canModerate = member?.status === 'ACTIVE' && (member.role === 'MODERATOR' || member.role === 'OWNER');
    if (post.authorId !== user.id && !canModerate && !user.permissions.includes('groups.manage')) throw Errors.forbidden();
    await this.prisma.groupPost.update({ where: { id: postId }, data: { deletedAt: new Date() } });
    await this.audit.log({
      category: post.authorId === user.id ? 'GROUP' : 'SAFETY',
      action: 'group.post_delete',
      summary: `${user.displayName} menghapus postingan${post.authorId === user.id ? '' : ' milik member lain'}`,
      entityType: 'group_post',
      entityId: postId,
    });
    return { ok: true };
  }

  async comments(postId: string, viewer: AuthUser): Promise<GroupCommentView[]> {
    const post = await this.prisma.groupPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw Errors.notFound('Postingan');
    await this.assertActiveMember(post.groupId, viewer);
    const rows = await this.prisma.groupPostComment.findMany({
      where: { postId, deletedAt: null },
      include: { author: { select: userSummarySelect } },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    return rows.map((c) => ({ id: c.id, author: toUserSummary(c.author), body: c.body, createdAt: c.createdAt.toISOString() }));
  }

  async addComment(postId: string, user: AuthUser, input: CreateCommentInput): Promise<GroupCommentView[]> {
    const post = await this.prisma.groupPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw Errors.notFound('Postingan');
    await this.assertActiveMember(post.groupId, user);
    await this.prisma.groupPostComment.create({ data: { postId, authorId: user.id, body: input.body } });
    return this.comments(postId, user);
  }

  // ------------------------------------------------------------------ admin
  async adminList(q: GroupListQuery & { includeArchived?: boolean }): Promise<Paged<GroupCardView & { status: string }>> {
    const where: Prisma.GroupWhereInput = {
      deletedAt: null,
      category: q.category,
      ...(q.q ? { name: { contains: q.q, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.group.findMany({ where, include: groupInclude, orderBy: { createdAt: 'desc' }, ...pageArgs(q) }),
      this.prisma.group.count({ where }),
    ]);
    return paged(rows.map((g) => ({ ...this.card(g, null), status: g.status })), total, q);
  }

  async create(input: UpsertGroupInput, staff: AuthUser): Promise<GroupDetailView> {
    if (input.coverMediaId) await this.media.assertOwned(input.coverMediaId, staff.id, ['GROUP_COVER']);
    const group = await this.prisma.$transaction(async (tx) => {
      const conv = await tx.conversation.create({ data: { type: 'GROUP' } });
      const g = await tx.group.create({
        data: {
          slug: uniqueSlug(input.name),
          name: input.name,
          description: input.description,
          category: input.category,
          coverMediaId: input.coverMediaId ?? null,
          coverUrl: input.coverUrl ?? null,
          rules: input.rules,
          isOfficial: input.isOfficial,
          conversationId: conv.id,
          createdById: staff.id,
        },
      });
      await this.audit.log({ category: 'GROUP', action: 'group.create', summary: `${staff.displayName} membuat grup ${g.name}`, entityType: 'group', entityId: g.id, changes: { after: input } }, tx);
      return g;
    });
    return this.detail(group.id, staff);
  }

  async update(id: string, input: UpsertGroupInput, staff: AuthUser): Promise<GroupDetailView> {
    if (input.coverMediaId) await this.media.assertOwned(input.coverMediaId, staff.id, ['GROUP_COVER']);
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.group.findUnique({ where: { id } });
      if (!before) throw Errors.notFound('Grup');
      const after: Group = await tx.group.update({
        where: { id },
        data: {
          name: input.name,
          description: input.description,
          category: input.category,
          coverMediaId: input.coverMediaId ?? null,
          coverUrl: input.coverUrl ?? null,
          rules: input.rules,
          isOfficial: input.isOfficial,
        },
      });
      await this.audit.log(
        { category: 'GROUP', action: 'group.update', summary: `${staff.displayName} mengubah grup ${after.name}`, entityType: 'group', entityId: id, changes: { before, after } },
        tx,
      );
    });
    return this.detail(id, staff);
  }

  async setArchived(id: string, archived: boolean, staff: AuthUser): Promise<GroupDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const g = await tx.group.update({ where: { id }, data: { status: archived ? 'ARCHIVED' : 'ACTIVE' } });
      await this.audit.log(
        { category: 'GROUP', action: archived ? 'group.archive' : 'group.restore', summary: `${staff.displayName} ${archived ? 'mengarsipkan' : 'memulihkan'} grup ${g.name}`, entityType: 'group', entityId: id },
        tx,
      );
    });
    return this.detail(id, staff);
  }
}

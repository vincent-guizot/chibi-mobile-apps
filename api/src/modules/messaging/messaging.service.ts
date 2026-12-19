import { Injectable } from '@nestjs/common';
import {
  BUSINESS_RULES,
  type ConversationType,
  type ConversationView,
  type MessagePayload,
  type MessageRequestStatus,
  type MessageRequestView,
  type MessageType,
  type MessageView,
  type MessagesQuery,
  type SendMessageInput,
  type StartDirectInput,
  type StartDirectResult,
  type WhoCanMessage,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { MediaService } from '../media/media.service';
import { messagingRule } from '../profiles/profiles.service';
import { toUserSummary, userSummarySelect } from '../../common/presenters';
import { addDays } from '../../common/utils';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client';

const messageInclude = {
  sender: { select: userSummarySelect },
  media: { select: { url: true } },
} satisfies Prisma.MessageInclude;
type MessageRow = Prisma.MessageGetPayload<{ include: typeof messageInclude }>;

const directKey = (a: string, b: string) => [a, b].sort().join(':');

@Injectable()
export class MessagingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly notifications: NotificationsService,
    private readonly entitlements: EntitlementsService,
    private readonly media: MediaService,
  ) {}

  toMessage(m: MessageRow, viewerId: string): MessageView {
    return {
      id: m.id.toString(),
      conversationId: m.conversationId,
      clientMessageId: m.clientMessageId,
      sender: m.sender ? toUserSummary(m.sender) : null,
      type: m.type as MessageType,
      body: m.deletedAt ? '' : m.body,
      payload: m.deletedAt ? null : ((m.payload as MessagePayload | null) ?? null),
      mediaUrl: m.deletedAt ? null : (m.media?.url ?? null),
      createdAt: m.createdAt.toISOString(),
      isMine: m.senderId === viewerId,
    };
  }

  // ----------------------------------------------------------------- access
  /** Memastikan user boleh membaca percakapan. `forWrite` juga memeriksa blokir & status grup. */
  async access(conversationId: string, user: AuthUser, forWrite = false) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { group: true, members: { select: { userId: true, leftAt: true } } },
    });
    if (!conv) throw Errors.notFound('Percakapan');
    const me = conv.members.find((m) => m.userId === user.id && !m.leftAt);

    if (conv.type === 'GROUP') {
      if (!conv.group || conv.group.status !== 'ACTIVE') throw Errors.notFound('Percakapan');
      const gm = await this.prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: conv.group.id, userId: user.id } } });
      if (!gm || (gm.status !== 'ACTIVE' && gm.status !== 'FROZEN')) throw Errors.forbidden('Gabung grup terlebih dahulu', 'NOT_GROUP_MEMBER');
      if (forWrite && gm.status === 'FROZEN') throw Errors.premiumRequired();
      if (!me) {
        await this.prisma.conversationMember.upsert({
          where: { conversationId_userId: { conversationId, userId: user.id } },
          create: { conversationId, userId: user.id },
          update: { leftAt: null },
        });
      }
    } else {
      if (!me) throw Errors.notFound('Percakapan');
      if (forWrite) {
        const peer = conv.members.find((m) => m.userId !== user.id);
        if (peer) {
          const blocked = await this.prisma.block.count({
            where: { OR: [{ blockerId: user.id, blockedId: peer.userId }, { blockerId: peer.userId, blockedId: user.id }] },
          });
          if (blocked) throw Errors.forbidden('Anda tidak dapat mengirim pesan ke member ini', 'BLOCKED');
        }
      }
    }
    return conv;
  }

  memberIds(conversationId: string): Promise<string[]> {
    return this.prisma.conversationMember
      .findMany({ where: { conversationId, leftAt: null }, select: { userId: true } })
      .then((rows) => rows.map((r) => r.userId));
  }

  // ------------------------------------------------------------------- read
  async conversations(user: AuthUser): Promise<ConversationView[]> {
    const memberships = await this.prisma.conversationMember.findMany({
      where: {
        userId: user.id,
        leftAt: null,
        archivedAt: null,
        conversation: {
          OR: [
            { type: 'DIRECT' },
            { type: 'GROUP', group: { status: 'ACTIVE', members: { some: { userId: user.id, status: { in: ['ACTIVE', 'FROZEN'] } } } } },
          ],
        },
      },
      include: {
        conversation: {
          include: {
            group: { include: { coverMedia: { select: { url: true } }, members: { where: { userId: user.id }, select: { status: true } } } },
            members: { where: { userId: { not: user.id } }, include: { user: { select: userSummarySelect } } },
          },
        },
      },
      orderBy: { conversation: { lastMessageAt: { sort: 'desc', nulls: 'last' } } },
      take: 100,
    });
    const lastIds = memberships.map((m) => m.conversation.lastMessageId).filter((x): x is bigint => x !== null);
    const [lastMessages, unread] = await Promise.all([
      lastIds.length ? this.prisma.message.findMany({ where: { id: { in: lastIds } } }) : [],
      this.prisma.$queryRaw<{ conversationId: string; count: bigint }[]>`
        SELECT cm."conversationId", COUNT(m."id") AS count
        FROM "conversation_members" cm
        JOIN "messages" m ON m."conversationId" = cm."conversationId"
          AND m."id" > COALESCE(cm."lastReadMessageId", 0)
          AND m."senderId" IS DISTINCT FROM cm."userId"
          AND m."deletedAt" IS NULL
        WHERE cm."userId" = ${user.id} AND cm."leftAt" IS NULL
        GROUP BY cm."conversationId"`,
    ]);
    const lastById = new Map(lastMessages.map((m) => [m.id.toString(), m]));
    const unreadBy = new Map(unread.map((u) => [u.conversationId, Number(u.count)]));

    return memberships.map(({ conversation: c, lastReadMessageId }) => {
      const peerMember = c.type === 'DIRECT' ? c.members[0] : null;
      const peer = peerMember ? toUserSummary(peerMember.user) : null;
      const last = c.lastMessageId ? lastById.get(c.lastMessageId.toString()) : undefined;
      return {
        id: c.id,
        type: c.type as ConversationType,
        title: c.group?.name ?? peer?.displayName ?? 'Percakapan',
        avatarUrl: c.group ? (c.group.coverMedia?.url ?? c.group.coverUrl) : (peer?.avatarUrl ?? null),
        peer,
        group: c.group ? { id: c.group.id, name: c.group.name, memberCount: c.group.memberCount } : null,
        lastMessage: last
          ? { body: last.deletedAt ? 'Pesan dihapus' : last.body, type: last.type as MessageType, senderId: last.senderId, createdAt: last.createdAt.toISOString() }
          : null,
        unreadCount: unreadBy.get(c.id) ?? 0,
        lastReadMessageId: lastReadMessageId?.toString() ?? null,
        peerLastReadMessageId: peerMember?.lastReadMessageId?.toString() ?? null,
        isFrozen: c.group?.members[0]?.status === 'FROZEN',
      };
    });
  }

  async conversation(conversationId: string, user: AuthUser): Promise<ConversationView> {
    await this.access(conversationId, user);
    const all = await this.conversations(user);
    const found = all.find((c) => c.id === conversationId);
    if (!found) throw Errors.notFound('Percakapan');
    return found;
  }

  async messages(conversationId: string, user: AuthUser, q: MessagesQuery): Promise<{ items: MessageView[]; nextCursor: string | null }> {
    await this.access(conversationId, user);
    const rows = await this.prisma.message.findMany({
      where: { conversationId, ...(q.before ? { id: { lt: BigInt(q.before) } } : {}) },
      include: messageInclude,
      orderBy: { id: 'desc' },
      take: q.limit + 1,
    });
    const page = rows.slice(0, q.limit);
    return {
      items: page.reverse().map((m) => this.toMessage(m, user.id)),
      nextCursor: rows.length > q.limit ? page[0].id.toString() : null,
    };
  }

  // ------------------------------------------------------------------ write
  async send(conversationId: string, user: AuthUser, input: SendMessageInput): Promise<MessageView> {
    const conv = await this.access(conversationId, user, true);
    const dup = await this.prisma.message.findUnique({
      where: { senderId_clientMessageId: { senderId: user.id, clientMessageId: input.clientMessageId } },
      include: messageInclude,
    });
    if (dup) return this.toMessage(dup, user.id);

    let payload: MessagePayload | null = null;
    if (input.type === 'TEXT' && !input.body.trim()) throw Errors.badRequest('EMPTY_MESSAGE', 'Pesan tidak boleh kosong');
    if (input.type === 'IMAGE') {
      if (!input.mediaId) throw Errors.badRequest('MEDIA_REQUIRED', 'Gambar wajib diunggah');
      await this.media.assertOwned(input.mediaId, user.id, ['CHAT']);
    }
    if (input.type === 'EVENT_CARD') {
      const e = input.payload?.eventId
        ? await this.prisma.event.findFirst({ where: { id: input.payload.eventId, status: { in: ['PUBLISHED', 'CLOSED'] } }, include: { coverMedia: true } })
        : null;
      if (!e) throw Errors.badRequest('EVENT_INVALID', 'Event tidak ditemukan');
      payload = {
        eventId: e.id,
        event: { id: e.id, title: e.title, coverUrl: e.coverMedia?.url ?? e.coverUrl, startsAt: e.startsAt.toISOString(), venueName: e.venueName, price: e.price },
      };
    }
    if (input.type === 'LOCATION_CARD') {
      if (!input.payload?.placeName) throw Errors.badRequest('PLACE_REQUIRED', 'Nama tempat wajib diisi');
      payload = { placeName: input.payload.placeName, address: input.payload.address, mapsUrl: input.payload.mapsUrl };
    }

    const msg = await this.prisma.$transaction(async (tx) => this.insertMessage(tx, conv.id, user.id, input, payload));
    const view = this.toMessage(msg, user.id);
    const members = await this.memberIds(conv.id);
    for (const uid of members) this.realtime.toUser(uid, 'message', { ...view, isMine: uid === user.id });
    return view;
  }

  private async insertMessage(
    tx: Tx,
    conversationId: string,
    senderId: string,
    input: Pick<SendMessageInput, 'clientMessageId' | 'type' | 'body' | 'mediaId'>,
    payload: MessagePayload | null,
  ): Promise<MessageRow> {
    const msg = await tx.message.create({
      data: {
        conversationId,
        senderId,
        clientMessageId: input.clientMessageId,
        type: input.type,
        body: input.body,
        mediaId: input.mediaId ?? null,
        payload: (payload ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      include: messageInclude,
    });
    await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageId: msg.id, lastMessageAt: msg.createdAt } });
    await tx.conversationMember.updateMany({ where: { conversationId, userId: senderId }, data: { lastReadMessageId: msg.id, lastReadAt: msg.createdAt } });
    return msg;
  }

  async markRead(conversationId: string, user: AuthUser, messageId: string): Promise<{ ok: true }> {
    await this.access(conversationId, user);
    if (!/^\d+$/.test(messageId)) throw Errors.badRequest('INVALID_ID', 'ID pesan tidak valid');
    const id = BigInt(messageId);
    await this.prisma.conversationMember.updateMany({
      where: { conversationId, userId: user.id, OR: [{ lastReadMessageId: null }, { lastReadMessageId: { lt: id } }] },
      data: { lastReadMessageId: id, lastReadAt: new Date() },
    });
    const members = await this.memberIds(conversationId);
    this.realtime.toUsers(members.filter((m) => m !== user.id), 'read', { conversationId, userId: user.id, messageId });
    return { ok: true };
  }

  async deleteMessage(messageId: string, user: AuthUser): Promise<{ ok: true }> {
    if (!/^\d+$/.test(messageId)) throw Errors.notFound('Pesan');
    const msg = await this.prisma.message.findUnique({ where: { id: BigInt(messageId) } });
    if (!msg || msg.senderId !== user.id || msg.deletedAt) throw Errors.notFound('Pesan');
    await this.prisma.message.update({ where: { id: msg.id }, data: { deletedAt: new Date() } });
    const members = await this.memberIds(msg.conversationId);
    this.realtime.toUsers(members, 'message_deleted', { conversationId: msg.conversationId, messageId });
    return { ok: true };
  }

  // ----------------------------------------------------------- direct start
  async startDirect(user: AuthUser, input: StartDirectInput): Promise<StartDirectResult> {
    if (input.toUserId === user.id) throw Errors.badRequest('SELF_MESSAGE', 'Tidak bisa mengirim pesan ke diri sendiri');
    const target = await this.prisma.user.findUnique({
      where: { id: input.toUserId },
      select: { id: true, status: true, settings: true, profile: { select: { displayName: true } } },
    });
    if (!target || target.status !== 'ACTIVE') throw Errors.notFound('Member');
    const blocked = await this.prisma.block.count({
      where: { OR: [{ blockerId: user.id, blockedId: target.id }, { blockerId: target.id, blockedId: user.id }] },
    });
    if (blocked) throw Errors.forbidden('Anda tidak dapat mengirim pesan ke member ini', 'BLOCKED');

    const key = directKey(user.id, target.id);
    const existing = await this.prisma.conversation.findUnique({ where: { directKey: key } });
    if (existing) {
      await this.send(existing.id, user, { clientMessageId: randomUUID(), type: 'TEXT', body: input.body });
      return { kind: 'CONVERSATION', conversationId: existing.id, requestId: null };
    }

    const premium = await this.entitlements.isPremium(user.id);
    const rule = messagingRule({ whoCanMessage: (target.settings?.whoCanMessage ?? 'PREMIUM') as WhoCanMessage }, premium);
    if (rule === 'BLOCKED') throw Errors.forbidden(`${target.profile?.displayName ?? 'Member ini'} tidak menerima pesan baru`, 'MESSAGES_DISABLED');

    if (rule === 'DIRECT') {
      const conv = await this.prisma.$transaction(async (tx) => {
        const c = await this.createDirect(tx, user.id, target.id);
        await this.insertMessage(tx, c.id, user.id, { clientMessageId: randomUUID(), type: 'TEXT', body: input.body }, null);
        await this.audit.log(
          { category: 'CHAT', action: 'chat.start', summary: `${user.displayName} memulai percakapan dengan ${target.profile?.displayName}`, entityType: 'conversation', entityId: c.id, metadata: { toUserId: target.id } },
          tx,
        );
        return c;
      });
      void this.notifications.notify(target.id, {
        type: 'MESSAGE',
        title: `Pesan baru dari ${user.displayName}`,
        body: input.body.slice(0, 120),
        data: { conversationId: conv.id, href: `/chat/${conv.id}` },
      });
      return { kind: 'CONVERSATION', conversationId: conv.id, requestId: null };
    }

    const pending = await this.prisma.messageRequest.findFirst({ where: { fromUserId: user.id, toUserId: target.id, status: 'PENDING' } });
    if (pending) throw Errors.conflict('REQUEST_PENDING', 'Permintaan pesan Anda masih menunggu jawaban');
    const req = await this.prisma.messageRequest.create({
      data: {
        fromUserId: user.id,
        toUserId: target.id,
        firstMessage: input.body,
        expiresAt: addDays(new Date(), BUSINESS_RULES.MESSAGE_REQUEST_TTL_DAYS),
      },
    });
    await this.audit.log({
      category: 'CHAT',
      action: 'chat.request_send',
      summary: `${user.displayName} mengirim permintaan pesan ke ${target.profile?.displayName}`,
      entityType: 'message_request',
      entityId: req.id,
      metadata: { toUserId: target.id },
    });
    void this.notifications.notify(target.id, {
      type: 'REQUEST',
      title: 'Permintaan pesan baru',
      body: `${user.displayName}: ${input.body.slice(0, 100)}`,
      data: { requestId: req.id, href: '/chat/requests' },
    });
    return { kind: 'REQUEST', conversationId: null, requestId: req.id };
  }

  private async createDirect(tx: Tx, a: string, b: string) {
    return tx.conversation.create({
      data: { type: 'DIRECT', directKey: directKey(a, b), members: { create: [{ userId: a }, { userId: b }] } },
    });
  }

  // --------------------------------------------------------------- requests
  private async requestView(id: string): Promise<MessageRequestView> {
    const r = await this.prisma.messageRequest.findUniqueOrThrow({
      where: { id },
      include: { fromUser: { select: userSummarySelect }, toUser: { select: userSummarySelect } },
    });
    return {
      id: r.id,
      from: toUserSummary(r.fromUser),
      to: toUserSummary(r.toUser),
      firstMessage: r.firstMessage,
      status: r.status as MessageRequestStatus,
      createdAt: r.createdAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
    };
  }

  async requests(user: AuthUser, box: 'incoming' | 'sent'): Promise<MessageRequestView[]> {
    const rows = await this.prisma.messageRequest.findMany({
      where: box === 'incoming' ? { toUserId: user.id, status: 'PENDING', fromUser: { blocksReceived: { none: { blockerId: user.id } } } } : { fromUserId: user.id },
      select: { id: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return Promise.all(rows.map((r) => this.requestView(r.id)));
  }

  async respond(requestId: string, user: AuthUser, accept: boolean): Promise<{ conversationId: string | null }> {
    const result = await this.prisma.$transaction(async (tx) => {
      const r = await tx.messageRequest.findUnique({ where: { id: requestId }, include: { fromUser: { select: { profile: { select: { displayName: true } } } } } });
      if (!r || r.toUserId !== user.id) throw Errors.notFound('Permintaan pesan');
      if (r.status !== 'PENDING') throw Errors.conflict('REQUEST_ANSWERED', 'Permintaan ini sudah dijawab');
      let conversationId: string | null = null;
      if (accept) {
        const key = directKey(r.fromUserId, r.toUserId);
        const conv = (await tx.conversation.findUnique({ where: { directKey: key } })) ?? (await this.createDirect(tx, r.fromUserId, r.toUserId));
        await this.insertMessage(tx, conv.id, r.fromUserId, { clientMessageId: `req-${r.id}`, type: 'TEXT', body: r.firstMessage }, null);
        conversationId = conv.id;
      }
      await tx.messageRequest.update({ where: { id: r.id }, data: { status: accept ? 'ACCEPTED' : 'DECLINED', respondedAt: new Date(), conversationId } });
      await this.audit.log(
        {
          category: 'CHAT',
          action: accept ? 'chat.request_accept' : 'chat.request_decline',
          summary: `${user.displayName} ${accept ? 'menerima' : 'menolak'} permintaan pesan dari ${r.fromUser.profile?.displayName}`,
          entityType: 'message_request',
          entityId: r.id,
        },
        tx,
      );
      return { conversationId, fromUserId: r.fromUserId };
    });
    if (accept && result.conversationId) {
      void this.notifications.notify(result.fromUserId, {
        type: 'REQUEST',
        title: 'Permintaan pesan diterima',
        body: `${user.displayName} menerima permintaan pesan Anda.`,
        data: { conversationId: result.conversationId, href: `/chat/${result.conversationId}` },
      });
    }
    return { conversationId: result.conversationId };
  }

  /** Job: message request kedaluwarsa. */
  async expireRequests(now = new Date()): Promise<number> {
    const r = await this.prisma.messageRequest.updateMany({ where: { status: 'PENDING', expiresAt: { lt: now } }, data: { status: 'EXPIRED' } });
    return r.count;
  }
}

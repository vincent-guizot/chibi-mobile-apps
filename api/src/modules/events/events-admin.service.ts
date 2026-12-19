import { Injectable } from '@nestjs/common';
import type {
  AdminEventListQuery,
  AdminEventRow,
  AdminRegistrationRow,
  EventDetailView,
  Paged,
  RegistrationStatus,
  UpsertEventInput,
} from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { NotificationsService } from '../notifications/notifications.service';
import { MediaService } from '../media/media.service';
import { RefundsService } from '../billing/refunds.service';
import { EventsService } from './events.service';
import { eventCardInclude, toEventCard } from './events.presenter';
import { formatWib, uniqueSlug } from '../../common/utils';
import { toUserSummary, toUserSummaryWithEmail, userSummarySelect, userSummaryWithEmailSelect } from '../../common/presenters';
import type { Prisma } from '../../generated/prisma/client';

const toDate = (v: string | null | undefined) => (v === undefined ? undefined : v === null ? null : new Date(v));

@Injectable()
export class EventsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
    private readonly refunds: RefundsService,
    private readonly events: EventsService,
  ) {}

  async list(q: AdminEventListQuery): Promise<Paged<AdminEventRow>> {
    const where: Prisma.EventWhereInput = {
      deletedAt: null,
      status: q.status,
      ...(q.q ? { title: { contains: q.q, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: { ...eventCardInclude(null), createdBy: { select: userSummarySelect } },
        orderBy: { startsAt: 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.event.count({ where }),
    ]);
    const ids = rows.map((r) => r.id);
    const counts = await this.prisma.eventRegistration.groupBy({
      by: ['eventId', 'status'],
      where: { eventId: { in: ids }, status: { in: ['WAITLISTED', 'PENDING_PAYMENT', 'ATTENDED'] } },
      _count: { _all: true },
    });
    const c = (id: string, s: RegistrationStatus) => counts.find((x) => x.eventId === id && x.status === s)?._count._all ?? 0;
    return paged(
      rows.map((e) => ({
        ...toEventCard(e, true, null),
        waitlistCount: c(e.id, 'WAITLISTED'),
        pendingPaymentCount: c(e.id, 'PENDING_PAYMENT'),
        attendedCount: c(e.id, 'ATTENDED'),
        createdBy: toUserSummary(e.createdBy),
      })),
      total,
      q,
    );
  }

  private async data(input: UpsertEventInput, staff: AuthUser) {
    if (input.coverMediaId) await this.media.assertOwned(input.coverMediaId, staff.id, ['EVENT_COVER']);
    return {
      title: input.title,
      subtitle: input.subtitle ?? null,
      description: input.description,
      category: input.category,
      type: input.type,
      coverMediaId: input.coverMediaId ?? null,
      coverUrl: input.coverUrl ?? null,
      startsAt: new Date(input.startsAt),
      endsAt: new Date(input.endsAt),
      venueName: input.venueName,
      address: input.address,
      city: input.city,
      mapsUrl: input.mapsUrl ?? null,
      capacity: input.capacity ?? null,
      price: input.price,
      isPremiumOnly: input.isPremiumOnly,
      premiumEarlyAccessAt: toDate(input.premiumEarlyAccessAt) ?? null,
      publicRegistrationAt: toDate(input.publicRegistrationAt) ?? null,
      registrationClosesAt: toDate(input.registrationClosesAt) ?? null,
    };
  }

  async create(input: UpsertEventInput, staff: AuthUser): Promise<EventDetailView> {
    const data = await this.data(input, staff);
    const e = await this.prisma.$transaction(async (tx) => {
      const created = await tx.event.create({ data: { ...data, slug: uniqueSlug(input.title), createdById: staff.id, status: 'DRAFT' } });
      await this.audit.log(
        { category: 'EVENT', action: 'event.create', summary: `${staff.displayName} membuat event ${created.title} (draft)`, entityType: 'event', entityId: created.id, changes: { after: data } },
        tx,
      );
      return created;
    });
    return this.events.detail(e.id, staff);
  }

  async update(id: string, input: UpsertEventInput, staff: AuthUser): Promise<EventDetailView> {
    const data = await this.data(input, staff);
    await this.prisma.$transaction(async (tx) => {
      const before = await this.events.lockEvent(tx, id);
      if (before.status === 'CANCELLED' || before.status === 'COMPLETED') {
        throw Errors.conflict('EVENT_LOCKED', 'Event yang sudah selesai/dibatalkan tidak bisa diubah');
      }
      if (before.price !== data.price && (await tx.eventRegistration.count({ where: { eventId: id, orderId: { not: null } } }))) {
        throw Errors.conflict('PRICE_LOCKED', 'Harga tidak bisa diubah karena sudah ada pembelian tiket');
      }
      const after = await tx.event.update({ where: { id }, data });
      const changed = Object.keys(data).filter(
        (k) => String(before[k as keyof typeof before]) !== String(after[k as keyof typeof after]),
      );
      await this.audit.log(
        {
          category: 'EVENT',
          action: 'event.update',
          summary: `${staff.displayName} mengubah event ${after.title}`,
          entityType: 'event',
          entityId: id,
          changes: Object.fromEntries(changed.map((k) => [k, { from: before[k as keyof typeof before], to: after[k as keyof typeof after] }])),
        },
        tx,
      );
      if (after.capacity !== before.capacity) {
        const notices = await this.events.promoteWaitlist(tx, after);
        setImmediate(() => notices.forEach((n) => void this.notifications.notify(n.userId, n.input)));
      }
    });
    return this.events.detail(id, staff);
  }

  async publish(id: string, staff: AuthUser): Promise<EventDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const e = await this.events.lockEvent(tx, id);
      if (e.status !== 'DRAFT') throw Errors.conflict('NOT_DRAFT', 'Hanya event draft yang bisa diterbitkan');
      if (e.startsAt < new Date()) throw Errors.conflict('EVENT_IN_PAST', 'Waktu event sudah lewat');
      await tx.event.update({ where: { id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
      await this.audit.log({ category: 'EVENT', action: 'event.publish', summary: `${staff.displayName} menerbitkan event ${e.title}`, entityType: 'event', entityId: id }, tx);
    });
    return this.events.detail(id, staff);
  }

  async close(id: string, staff: AuthUser): Promise<EventDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const e = await this.events.lockEvent(tx, id);
      if (e.status !== 'PUBLISHED') throw Errors.conflict('NOT_PUBLISHED', 'Hanya event terbit yang bisa ditutup');
      await tx.event.update({ where: { id }, data: { status: 'CLOSED' } });
      await this.audit.log({ category: 'EVENT', action: 'event.close', summary: `${staff.displayName} menutup registrasi ${e.title}`, entityType: 'event', entityId: id }, tx);
    });
    return this.events.detail(id, staff);
  }

  /**
   * Batalkan event: semua registrasi dibatalkan, order lunas → refund,
   * order belum dibayar → dibatalkan. Order yang sedang diverifikasi akan
   * otomatis direfund saat admin menyetujuinya.
   */
  async cancel(id: string, reason: string, staff: AuthUser): Promise<{ event: EventDetailView; refundsCreated: number; pendingVerification: number }> {
    let refundsCreated = 0;
    let pendingVerification = 0;
    const affected: string[] = [];
    let title = '';
    await this.prisma.$transaction(async (tx) => {
      const e = await this.events.lockEvent(tx, id);
      if (e.status === 'CANCELLED' || e.status === 'COMPLETED') throw Errors.conflict('EVENT_LOCKED', 'Event sudah selesai atau dibatalkan');
      title = e.title;
      await tx.event.update({ where: { id }, data: { status: 'CANCELLED', cancelReason: reason } });
      const regs = await tx.eventRegistration.findMany({
        where: { eventId: id, status: { in: ['PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED'] } },
        include: { order: true },
      });
      for (const r of regs) {
        affected.push(r.userId);
        if (r.order?.status === 'PAID') {
          await this.refunds.createForOrder(tx, r.order, 'EVENT_CANCELLED');
          refundsCreated++;
        } else if (r.order?.status === 'AWAITING_PAYMENT') {
          await tx.order.update({ where: { id: r.order.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
        } else if (r.order?.status === 'AWAITING_VERIFICATION') {
          pendingVerification++;
        }
        await tx.eventRegistration.update({ where: { id: r.id }, data: { status: 'CANCELLED', cancelledAt: new Date(), holdExpiresAt: null } });
      }
      await this.audit.log(
        {
          category: 'EVENT',
          action: 'event.cancel',
          summary: `${staff.displayName} membatalkan event ${e.title}: ${reason}`,
          entityType: 'event',
          entityId: id,
          metadata: { reason, registrations: regs.length, refundsCreated, pendingVerification },
        },
        tx,
      );
    });
    void this.notifications.notifyMany(affected, {
      type: 'EVENT',
      title: 'Event dibatalkan',
      body: `${title} dibatalkan: ${reason}.${refundsCreated ? ' Jika Anda sudah membayar, silakan isi rekening untuk refund.' : ''}`,
      data: { eventId: id, href: '/profile/payments' },
    });
    return { event: await this.events.detail(id, staff), refundsCreated, pendingVerification };
  }

  async registrations(id: string): Promise<AdminRegistrationRow[]> {
    const rows = await this.prisma.eventRegistration.findMany({
      where: { eventId: id },
      include: { user: { select: userSummaryWithEmailSelect }, order: { select: { invoiceNo: true } } },
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((r) => ({
      id: r.id,
      user: toUserSummaryWithEmail(r.user),
      status: r.status as RegistrationStatus,
      checkInCode: r.checkInCode,
      checkedInAt: r.checkedInAt?.toISOString() ?? null,
      orderId: r.orderId,
      invoiceNo: r.order?.invoiceNo ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async checkIn(id: string, code: string, staff: AuthUser): Promise<AdminRegistrationRow> {
    const reg = await this.prisma.eventRegistration.findFirst({
      where: { eventId: id, checkInCode: code },
      include: { event: true, user: { select: userSummaryWithEmailSelect } },
    });
    if (!reg) throw Errors.notFound('Kode check-in');
    if (reg.status === 'ATTENDED') throw Errors.conflict('ALREADY_CHECKED_IN', `Sudah check-in pada ${formatWib(reg.checkedInAt!)}`);
    if (reg.status !== 'CONFIRMED') throw Errors.conflict('NOT_CONFIRMED', 'Registrasi belum terkonfirmasi');
    await this.prisma.$transaction(async (tx) => {
      await tx.eventRegistration.update({ where: { id: reg.id }, data: { status: 'ATTENDED', checkedInAt: new Date(), checkedInById: staff.id } });
      await this.audit.log(
        {
          category: 'EVENT',
          action: 'event.check_in',
          summary: `${reg.user.profile?.displayName ?? reg.userId} check-in di ${reg.event.title} (oleh ${staff.displayName})`,
          entityType: 'event',
          entityId: id,
          metadata: { userId: reg.userId, registrationId: reg.id },
        },
        tx,
      );
    });
    return (await this.registrations(id)).find((r) => r.id === reg.id)!;
  }

  /** Job per jam: tutup registrasi yang lewat batas, tandai event selesai & no-show. */
  async runLifecycle(now = new Date()): Promise<{ closed: number; completed: number }> {
    const closed = await this.prisma.event.updateMany({
      where: { status: 'PUBLISHED', OR: [{ registrationClosesAt: { lt: now } }, { startsAt: { lt: now } }] },
      data: { status: 'CLOSED' },
    });
    const ended = await this.prisma.event.findMany({ where: { status: { in: ['PUBLISHED', 'CLOSED'] }, endsAt: { lt: now } }, select: { id: true, title: true } });
    for (const e of ended) {
      await this.prisma.$transaction(async (tx) => {
        await tx.event.update({ where: { id: e.id }, data: { status: 'COMPLETED' } });
        const noShow = await tx.eventRegistration.updateMany({ where: { eventId: e.id, status: 'CONFIRMED' }, data: { status: 'NO_SHOW' } });
        await tx.eventRegistration.updateMany({ where: { eventId: e.id, status: 'WAITLISTED' }, data: { status: 'EXPIRED' } });
        await this.audit.log(
          { category: 'SYSTEM', action: 'event.complete', summary: `Event ${e.title} selesai (${noShow.count} tidak hadir)`, entityType: 'event', entityId: e.id, actor: null },
          tx,
        );
      });
    }
    return { closed: closed.count, completed: ended.length };
  }
}

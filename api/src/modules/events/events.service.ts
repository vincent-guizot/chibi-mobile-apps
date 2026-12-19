import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  BUSINESS_RULES,
  type EventCardView,
  type EventDetailView,
  type EventListQuery,
  type MyEventsQuery,
  type Paged,
  type RegisterEventResult,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { NotificationsService, type NotifyInput } from '../notifications/notifications.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { FulfillmentRegistry } from '../billing/fulfillment.registry';
import { OrdersService } from '../billing/orders.service';
import { RefundsService } from '../billing/refunds.service';
import {
  ACTIVE_REG_STATUSES,
  SEAT_STATUSES,
  eventCardInclude,
  registrationState,
  toEventCard,
  toEventDetail,
  toMyRegistration,
} from './events.presenter';
import { addHours, formatRupiah, formatWib, randomCode } from '../../common/utils';
import type { Event, EventRegistration, Order, Prisma } from '../../generated/prisma/client';

type PendingNotice = { userId: string; input: NotifyInput };

@Injectable()
export class EventsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly entitlements: EntitlementsService,
    private readonly fulfillment: FulfillmentRegistry,
    private readonly orders: OrdersService,
    private readonly refunds: RefundsService,
  ) {}

  onModuleInit(): void {
    this.fulfillment.register('EVENT_TICKET', {
      onPaid: (order, tx) => this.onTicketPaid(order, tx),
      onClosed: (order, reason, tx) => this.onTicketClosed(order, reason, tx),
      paidMessage: (order) => ({
        title: 'Tiket event terkonfirmasi',
        body: `Pembayaran ${order.invoiceNo} diterima. Sampai jumpa di acara!`,
        data: { href: '/events/my' },
      }),
    });
  }

  // ------------------------------------------------------------------- read
  async list(q: EventListQuery, viewer: AuthUser | null): Promise<Paged<EventCardView>> {
    const now = new Date();
    const where: Prisma.EventWhereInput =
      q.when === 'upcoming'
        ? { status: { in: ['PUBLISHED', 'CLOSED'] }, endsAt: { gte: now }, category: q.category, deletedAt: null }
        : { status: { in: ['PUBLISHED', 'CLOSED', 'COMPLETED'] }, endsAt: { lt: now }, category: q.category, deletedAt: null };
    const [rows, total, premium] = await Promise.all([
      this.prisma.event.findMany({
        where,
        include: eventCardInclude(viewer?.id ?? null),
        orderBy: { startsAt: q.when === 'upcoming' ? 'asc' : 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.event.count({ where }),
      viewer ? this.entitlements.isPremium(viewer.id) : false,
    ]);
    const mine = await this.myRegistrations(viewer?.id, rows.map((r) => r.id));
    return paged(rows.map((e) => toEventCard(e, premium, toMyRegistration(mine.get(e.id)))), total, q);
  }

  async detail(idOrSlug: string, viewer: AuthUser | null): Promise<EventDetailView> {
    const e = await this.prisma.event.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], deletedAt: null },
      include: eventCardInclude(viewer?.id ?? null),
    });
    if (!e || (e.status === 'DRAFT' && !viewer?.isStaff)) throw Errors.notFound('Event');
    const [premium, mine, waitlistCount] = await Promise.all([
      viewer ? this.entitlements.isPremium(viewer.id) : false,
      this.myRegistrations(viewer?.id, [e.id]),
      this.prisma.eventRegistration.count({ where: { eventId: e.id, status: 'WAITLISTED' } }),
    ]);
    const reg = mine.get(e.id);
    const position = reg?.status === 'WAITLISTED' ? await this.waitlistPosition(reg) : null;
    return toEventDetail(e, premium, toMyRegistration(reg, position), waitlistCount);
  }

  async myEvents(user: AuthUser, q: MyEventsQuery): Promise<EventCardView[]> {
    const now = new Date();
    let where: Prisma.EventWhereInput;
    if (q.tab === 'saved') {
      where = { saves: { some: { userId: user.id } }, deletedAt: null, status: { not: 'DRAFT' } };
    } else if (q.tab === 'upcoming') {
      where = { endsAt: { gte: now }, registrations: { some: { userId: user.id, status: { in: ACTIVE_REG_STATUSES } } } };
    } else {
      where = { endsAt: { lt: now }, registrations: { some: { userId: user.id, status: { in: ['CONFIRMED', 'ATTENDED', 'NO_SHOW'] } } } };
    }
    const [rows, premium] = await Promise.all([
      this.prisma.event.findMany({ where, include: eventCardInclude(user.id), orderBy: { startsAt: q.tab === 'past' ? 'desc' : 'asc' }, take: 100 }),
      this.entitlements.isPremium(user.id),
    ]);
    const mine = await this.myRegistrations(user.id, rows.map((r) => r.id));
    return rows.map((e) => toEventCard(e, premium, toMyRegistration(mine.get(e.id))));
  }

  private async myRegistrations(userId: string | undefined, eventIds: string[]): Promise<Map<string, EventRegistration>> {
    if (!userId || !eventIds.length) return new Map();
    const regs = await this.prisma.eventRegistration.findMany({ where: { userId, eventId: { in: eventIds } } });
    return new Map(regs.map((r) => [r.eventId, r]));
  }

  private async waitlistPosition(reg: EventRegistration): Promise<number> {
    const ahead = await this.prisma.eventRegistration.count({
      where: { eventId: reg.eventId, status: 'WAITLISTED', waitlistedAt: { lt: reg.waitlistedAt ?? reg.createdAt } },
    });
    return ahead + 1;
  }

  // ---------------------------------------------------------------- register
  async register(eventId: string, user: AuthUser): Promise<RegisterEventResult> {
    const premium = await this.entitlements.isPremium(user.id);
    const notices: PendingNotice[] = [];
    const { registration, order } = await this.prisma.$transaction(async (tx) => {
      const event = await this.lockEvent(tx, eventId);
      const taken = await this.takenSeats(tx, eventId);
      const state = registrationState(event, taken, premium);
      if (state === 'PREMIUM_ONLY') throw Errors.premiumRequired();
      if (state === 'NOT_YET_OPEN') throw Errors.conflict('REGISTRATION_NOT_OPEN', 'Registrasi belum dibuka');
      if (state === 'CLOSED' || state === 'PAST' || state === 'CANCELLED') {
        throw Errors.conflict('REGISTRATION_CLOSED', 'Registrasi event ini sudah ditutup');
      }

      const existing = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: user.id } } });
      if (existing && ACTIVE_REG_STATUSES.includes(existing.status)) {
        throw Errors.conflict('ALREADY_REGISTERED', 'Anda sudah terdaftar di event ini');
      }

      let reg: EventRegistration;
      let order: Order | null = null;
      if (state === 'FULL_WAITLIST') {
        reg = await this.upsertRegistration(tx, eventId, user.id, existing, { status: 'WAITLISTED', waitlistedAt: new Date() });
        await this.audit.log(
          { category: 'EVENT', action: 'event.waitlist', summary: `${user.displayName} masuk waitlist ${event.title}`, entityType: 'event', entityId: eventId },
          tx,
        );
      } else if (event.price > 0) {
        ({ reg, order } = await this.holdPaidSeat(tx, event, user.id, existing));
        await this.audit.log(
          {
            category: 'EVENT',
            action: 'event.register',
            summary: `${user.displayName} mendaftar ${event.title} (menunggu pembayaran ${formatRupiah(event.price)})`,
            entityType: 'event',
            entityId: eventId,
            metadata: { orderId: order.id },
          },
          tx,
        );
      } else {
        reg = await this.upsertRegistration(tx, eventId, user.id, existing, { status: 'CONFIRMED', checkInCode: await this.newCheckInCode(tx) });
        await this.audit.log(
          { category: 'EVENT', action: 'event.register', summary: `${user.displayName} mendaftar ${event.title}`, entityType: 'event', entityId: eventId },
          tx,
        );
        notices.push({
          userId: user.id,
          input: { type: 'EVENT', title: 'Pendaftaran berhasil', body: `Sampai jumpa di ${event.title}, ${formatWib(event.startsAt)}.`, data: { eventId } },
        });
      }
      return { registration: reg, order };
    });
    for (const n of notices) void this.notifications.notify(n.userId, n.input);
    return {
      registration: toMyRegistration(registration, registration.status === 'WAITLISTED' ? await this.waitlistPosition(registration) : null)!,
      order: order ? await this.orders.view(order.id, user) : null,
    };
  }

  async cancel(eventId: string, user: AuthUser): Promise<EventDetailView> {
    const notices: PendingNotice[] = [];
    await this.prisma.$transaction(async (tx) => {
      const event = await this.lockEvent(tx, eventId);
      const reg = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: user.id } }, include: { order: true } });
      if (!reg || !['PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED'].includes(reg.status)) {
        throw Errors.conflict('NOT_REGISTERED', 'Anda tidak terdaftar di event ini');
      }
      if (event.startsAt < new Date()) throw Errors.conflict('EVENT_STARTED', 'Event sudah dimulai');
      if (reg.order?.status === 'AWAITING_VERIFICATION') {
        throw Errors.conflict('PAYMENT_UNDER_REVIEW', 'Pembayaran Anda sedang diverifikasi admin. Hubungi admin untuk membatalkan.');
      }
      if (reg.order?.status === 'AWAITING_PAYMENT') {
        await tx.order.update({ where: { id: reg.order.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
      }
      const freedSeat = SEAT_STATUSES.includes(reg.status);
      await tx.eventRegistration.update({ where: { id: reg.id }, data: { status: 'CANCELLED', cancelledAt: new Date(), holdExpiresAt: null } });
      await this.audit.log(
        {
          category: 'EVENT',
          action: 'event.cancel_registration',
          summary: `${user.displayName} membatalkan pendaftaran ${event.title}${reg.order?.status === 'PAID' ? ' (tanpa refund)' : ''}`,
          entityType: 'event',
          entityId: eventId,
          metadata: { previousStatus: reg.status, orderStatus: reg.order?.status ?? null },
        },
        tx,
      );
      if (freedSeat) notices.push(...(await this.promoteWaitlist(tx, event)));
    });
    for (const n of notices) void this.notifications.notify(n.userId, n.input);
    return this.detail(eventId, user);
  }

  async toggleSave(eventId: string, user: AuthUser, save: boolean): Promise<{ saved: boolean }> {
    const exists = await this.prisma.event.findFirst({ where: { id: eventId, deletedAt: null, status: { not: 'DRAFT' } }, select: { id: true } });
    if (!exists) throw Errors.notFound('Event');
    if (save) {
      await this.prisma.savedEvent.upsert({ where: { userId_eventId: { userId: user.id, eventId } }, create: { userId: user.id, eventId }, update: {} });
    } else {
      await this.prisma.savedEvent.deleteMany({ where: { userId: user.id, eventId } });
    }
    return { saved: save };
  }

  // ---------------------------------------------------------------- helpers
  async lockEvent(tx: Tx, eventId: string): Promise<Event> {
    // Kunci baris event agar kuota tidak terlampaui saat banyak yang mendaftar bersamaan.
    await tx.$executeRaw`SELECT 1 FROM "events" WHERE "id" = ${eventId} FOR UPDATE`;
    const e = await tx.event.findUnique({ where: { id: eventId } });
    if (!e || e.deletedAt) throw Errors.notFound('Event');
    return e;
  }

  takenSeats(tx: Tx, eventId: string): Promise<number> {
    return tx.eventRegistration.count({ where: { eventId, status: { in: SEAT_STATUSES } } });
  }

  private upsertRegistration(
    tx: Tx,
    eventId: string,
    userId: string,
    existing: EventRegistration | null,
    data: Prisma.EventRegistrationUncheckedUpdateInput,
  ): Promise<EventRegistration> {
    const reset = { orderId: null, holdExpiresAt: null, cancelledAt: null, checkedInAt: null, checkedInById: null, waitlistedAt: null, checkInCode: null };
    if (existing) return tx.eventRegistration.update({ where: { id: existing.id }, data: { ...reset, ...data } });
    return tx.eventRegistration.create({ data: { ...(data as Prisma.EventRegistrationUncheckedCreateInput), eventId, userId } });
  }

  private async newCheckInCode(tx: Tx): Promise<string> {
    for (let i = 0; i < 5; i++) {
      const code = randomCode(6);
      if (!(await tx.eventRegistration.findUnique({ where: { checkInCode: code }, select: { id: true } }))) return code;
    }
    throw new Error('Gagal membuat kode check-in');
  }

  /** Tahan kursi + buat invoice. Batas bayar tidak melewati penutupan registrasi/mulai event. */
  private async holdPaidSeat(tx: Tx, event: Event, userId: string, existing: EventRegistration | null) {
    const deadlineCandidates = [addHours(new Date(), BUSINESS_RULES.INVOICE_TTL_HOURS), event.registrationClosesAt ?? event.startsAt];
    const expiresAt = new Date(Math.min(...deadlineCandidates.map((d) => d.getTime())));
    const order = await this.orders.create(tx, {
      userId,
      productType: 'EVENT_TICKET',
      itemName: `Tiket ${event.title}`,
      baseAmount: event.price,
      expiresAt,
    });
    const reg = await this.upsertRegistration(tx, event.id, userId, existing, {
      status: 'PENDING_PAYMENT',
      orderId: order.id,
      holdExpiresAt: expiresAt,
    });
    return { reg, order };
  }

  /** Isi kursi kosong dari waitlist (paling lama menunggu lebih dulu). */
  async promoteWaitlist(tx: Tx, event: Event): Promise<PendingNotice[]> {
    const notices: PendingNotice[] = [];
    if (event.status !== 'PUBLISHED' || event.startsAt < new Date()) return notices;
    let free = event.capacity === null ? Infinity : event.capacity - (await this.takenSeats(tx, event.id));
    while (free > 0) {
      const next = await tx.eventRegistration.findFirst({ where: { eventId: event.id, status: 'WAITLISTED' }, orderBy: { waitlistedAt: 'asc' } });
      if (!next) break;
      if (event.price > 0) {
        const { order } = await this.holdPaidSeat(tx, event, next.userId, next);
        notices.push({
          userId: next.userId,
          input: {
            type: 'EVENT',
            title: 'Kursi tersedia!',
            body: `Kursi ${event.title} untuk Anda. Selesaikan pembayaran ${order.invoiceNo} sebelum ${formatWib(order.expiresAt)}.`,
            data: { eventId: event.id, orderId: order.id },
          },
        });
      } else {
        await tx.eventRegistration.update({ where: { id: next.id }, data: { status: 'CONFIRMED', checkInCode: await this.newCheckInCode(tx), waitlistedAt: null } });
        notices.push({
          userId: next.userId,
          input: { type: 'EVENT', title: 'Anda dapat kursi!', body: `Anda sekarang terdaftar di ${event.title}.`, data: { eventId: event.id } },
        });
      }
      await this.audit.log(
        { category: 'EVENT', action: 'event.waitlist_promote', summary: `Waitlist ${event.title}: kursi diberikan ke user ${next.userId}`, entityType: 'event', entityId: event.id, actor: null, metadata: { userId: next.userId } },
        tx,
      );
      free--;
    }
    return notices;
  }

  // ------------------------------------------------------------ fulfillment
  private async onTicketPaid(order: Order, tx: Tx): Promise<void> {
    const reg = await tx.eventRegistration.findUnique({ where: { orderId: order.id }, include: { event: true } });
    if (!reg) throw new Error(`Registrasi untuk order ${order.id} tidak ditemukan`);
    if (reg.event.status === 'CANCELLED') {
      // Event dibatalkan sementara pembayaran sedang diverifikasi → otomatis refund.
      await this.refunds.createForOrder(tx, order, 'EVENT_CANCELLED');
      return;
    }
    await tx.eventRegistration.update({
      where: { id: reg.id },
      data: { status: 'CONFIRMED', holdExpiresAt: null, checkInCode: reg.checkInCode ?? (await this.newCheckInCode(tx)) },
    });
    await this.audit.log(
      { category: 'EVENT', action: 'event.ticket_confirmed', summary: `Tiket ${reg.event.title} terkonfirmasi (${order.invoiceNo})`, entityType: 'event', entityId: reg.eventId, actor: { id: order.userId } },
      tx,
    );
  }

  private async onTicketClosed(order: Order, reason: 'EXPIRED' | 'CANCELLED', tx: Tx): Promise<void> {
    const reg = await tx.eventRegistration.findUnique({ where: { orderId: order.id } });
    if (!reg || reg.status !== 'PENDING_PAYMENT') return;
    await tx.eventRegistration.update({ where: { id: reg.id }, data: { status: reason, holdExpiresAt: null, cancelledAt: new Date() } });
    const event = await this.lockEvent(tx, reg.eventId);
    const notices = await this.promoteWaitlist(tx, event);
    // Notifikasi waitlist dikirim setelah transaksi selesai.
    setImmediate(() => notices.forEach((n) => void this.notifications.notify(n.userId, n.input)));
  }
}

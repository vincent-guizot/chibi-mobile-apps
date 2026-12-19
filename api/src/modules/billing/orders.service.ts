import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  BUSINESS_RULES,
  DOCUMENT_PREFIX,
  Permission,
  type AdminOrderListQuery,
  type AdminOrderRow,
  type AdminProofListQuery,
  type AdminProofRow,
  type OrderView,
  type ProductType,
  type SubmitProofInput,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import type { Paged } from '../../contracts';
import { NotificationsService } from '../notifications/notifications.service';
import { MediaService } from '../media/media.service';
import { DocumentSequenceService } from './document-sequence.service';
import { FulfillmentRegistry } from './fulfillment.registry';
import { BillingPresenter, orderInclude, type OrderRow } from './billing.presenter';
import { lockPremiumUser } from './billing-locks';
import { addHours, formatRupiah } from '../../common/utils';
import { toUserSummaryWithEmail, userSummaryWithEmailSelect } from '../../common/presenters';
import type { Order, Prisma } from '../../generated/prisma/client';

export interface CreateOrderParams {
  userId: string;
  productType: ProductType;
  productId?: string | null;
  itemName: string;
  baseAmount: number;
  /** Batas bayar khusus (mis. tidak boleh melewati penutupan registrasi event). */
  expiresAt?: Date;
}

const OPEN_STATUSES = ['AWAITING_PAYMENT', 'AWAITING_VERIFICATION'] as const;

/**
 * Invoice + verifikasi transfer manual.
 * Alur: AWAITING_PAYMENT → (upload bukti) AWAITING_VERIFICATION → (admin setuju) PAID
 *                                         ↘ (admin tolak) AWAITING_PAYMENT (+24 jam)
 *       AWAITING_PAYMENT → EXPIRED (24 jam) / CANCELLED (user)
 */
@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
    private readonly sequences: DocumentSequenceService,
    private readonly fulfillment: FulfillmentRegistry,
    private readonly presenter: BillingPresenter,
  ) {}

  // ------------------------------------------------------------------ create
  /** Membuat invoice di dalam transaksi pemanggil. Nominal = harga + kode unik 1–999. */
  async create(tx: Tx, p: CreateOrderParams): Promise<Order> {
    if (p.baseAmount <= 0) throw new Error('Order hanya untuk produk berbayar');
    // Serialisasi pemilihan kode unik agar tidak ada dua invoice terbuka bernominal sama.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('chibi:order-amount'))`;
    const taken = await tx.order.findMany({
      where: {
        status: { in: [...OPEN_STATUSES] },
        totalAmount: { gte: p.baseAmount + BUSINESS_RULES.UNIQUE_CODE_MIN, lte: p.baseAmount + BUSINESS_RULES.UNIQUE_CODE_MAX },
      },
      select: { totalAmount: true },
    });
    const used = new Set(taken.map((t) => t.totalAmount - p.baseAmount));
    const free: number[] = [];
    for (let c = BUSINESS_RULES.UNIQUE_CODE_MIN; c <= BUSINESS_RULES.UNIQUE_CODE_MAX; c++) if (!used.has(c)) free.push(c);
    if (!free.length) throw Errors.conflict('UNIQUE_CODE_EXHAUSTED', 'Sedang banyak transaksi. Silakan coba beberapa menit lagi.');
    const uniqueCode = free[randomInt(free.length)];

    const banks = await tx.bankAccount.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    if (!banks.length) throw Errors.conflict('NO_BANK_ACCOUNT', 'Rekening tujuan belum diatur. Hubungi admin Chibi.');

    const prefix = DOCUMENT_PREFIX[p.productType];
    const invoiceNo = await this.sequences.next(tx, prefix);
    const order = await tx.order.create({
      data: {
        invoiceNo,
        userId: p.userId,
        productType: p.productType,
        productId: p.productId ?? null,
        itemName: p.itemName,
        baseAmount: p.baseAmount,
        uniqueCode,
        totalAmount: p.baseAmount + uniqueCode,
        bankSnapshot: banks.map((b) => ({ bankName: b.bankName, accountNumber: b.accountNumber, accountHolder: b.accountHolder })),
        expiresAt: p.expiresAt ?? addHours(new Date(), BUSINESS_RULES.INVOICE_TTL_HOURS),
      },
    });
    await this.audit.log(
      {
        category: 'BILLING',
        action: 'order.create',
        summary: `Invoice ${invoiceNo} dibuat untuk ${p.itemName} (${formatRupiah(order.totalAmount)})`,
        entityType: 'order',
        entityId: order.id,
        metadata: { productType: p.productType, totalAmount: order.totalAmount },
        actor: { id: p.userId },
      },
      tx,
    );
    return order;
  }

  // ------------------------------------------------------------------- read
  async findForViewer(orderId: string, viewer: AuthUser): Promise<OrderRow> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
    if (!order) throw Errors.notFound('Invoice');
    if (order.userId !== viewer.id && !viewer.permissions.includes(Permission.ORDERS_VIEW)) throw Errors.notFound('Invoice');
    return order;
  }

  async view(orderId: string, viewer: AuthUser): Promise<OrderView> {
    return this.presenter.order(await this.findForViewer(orderId, viewer), viewer.id);
  }

  async listMine(user: AuthUser): Promise<OrderView[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId: user.id },
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((o) => this.presenter.order(o, user.id));
  }

  /**
   * Lock the owning business object before the invoice row. Event and
   * matchmaking cancellation take the same parent lock before editing orders.
   */
  private async lockOrder(tx: Tx, id: string): Promise<Order | null> {
    const link = await tx.order.findUnique({
      where: { id },
      select: { productType: true, userId: true, registration: { select: { eventId: true } }, engagement: { select: { id: true } } },
    });
    if (!link) return null;
    if (link.productType === 'PREMIUM') {
      await lockPremiumUser(tx, link.userId);
    } else if (link.registration) {
      await tx.$executeRaw`SELECT 1 FROM "events" WHERE "id" = ${link.registration.eventId} FOR UPDATE`;
    } else if (link.engagement) {
      await tx.$executeRaw`SELECT 1 FROM "matchmaking_engagements" WHERE "id" = ${link.engagement.id} FOR UPDATE`;
    }
    await tx.$executeRaw`SELECT 1 FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
    return tx.order.findUnique({ where: { id } });
  }

  private async lockProof(tx: Tx, id: string) {
    const selected = await tx.paymentProof.findUnique({ where: { id }, select: { orderId: true } });
    if (!selected) throw Errors.notFound('Bukti transfer');
    await this.lockOrder(tx, selected.orderId);
    const proof = await tx.paymentProof.findUnique({ where: { id }, include: { order: true } });
    if (!proof) throw Errors.notFound('Bukti transfer');
    if (proof.status !== 'PENDING' || proof.order.status !== 'AWAITING_VERIFICATION') {
      throw Errors.conflict('PROOF_ALREADY_REVIEWED', 'Bukti ini sudah ditinjau');
    }
    return proof;
  }

  // ----------------------------------------------------------------- cancel
  async cancel(orderId: string, user: AuthUser): Promise<OrderView> {
    await this.prisma.$transaction(async (tx) => {
      const order = await this.lockOrder(tx, orderId);
      if (!order || order.userId !== user.id) throw Errors.notFound('Invoice');
      if (order.status !== 'AWAITING_PAYMENT') {
        throw Errors.conflict('ORDER_NOT_CANCELLABLE', 'Invoice yang sudah dikirim buktinya atau sudah selesai tidak bisa dibatalkan');
      }
      await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
      await this.fulfillment.get(order.productType as ProductType).onClosed?.(order, 'CANCELLED', tx);
      await this.audit.log(
        { category: 'BILLING', action: 'order.cancel', summary: `Invoice ${order.invoiceNo} dibatalkan oleh user`, entityType: 'order', entityId: order.id },
        tx,
      );
    });
    return this.view(orderId, user);
  }

  // ------------------------------------------------------------ submit proof
  async submitProof(orderId: string, user: AuthUser, input: SubmitProofInput): Promise<OrderView> {
    await this.media.assertOwned(input.proofMediaId, user.id, ['PAYMENT_PROOF']);
    const order = await this.prisma.$transaction(async (tx) => {
      const order = await this.lockOrder(tx, orderId);
      if (!order || order.userId !== user.id) throw Errors.notFound('Invoice');
      if (order.status !== 'AWAITING_PAYMENT') {
        throw Errors.conflict('ORDER_NOT_AWAITING_PAYMENT', 'Invoice ini tidak sedang menunggu pembayaran');
      }
      if (order.expiresAt < new Date()) throw Errors.conflict('ORDER_EXPIRED', 'Invoice sudah kedaluwarsa. Silakan buat pesanan baru.');
      await tx.paymentProof.create({
        data: {
          orderId: order.id,
          senderBank: input.senderBank,
          senderName: input.senderName,
          transferredAmount: input.transferredAmount,
          transferredAt: new Date(input.transferredAt),
          proofMediaId: input.proofMediaId,
        },
      });
      const updated = await tx.order.update({ where: { id: order.id }, data: { status: 'AWAITING_VERIFICATION' } });
      await this.audit.log(
        {
          category: 'BILLING',
          action: 'payment.proof_submit',
          summary: `Bukti transfer ${formatRupiah(input.transferredAmount)} dikirim untuk ${order.invoiceNo}`,
          entityType: 'order',
          entityId: order.id,
          metadata: { senderBank: input.senderBank, transferredAmount: input.transferredAmount, expected: order.totalAmount },
        },
        tx,
      );
      return updated;
    });
    void this.notifyStaff(`Bukti transfer baru: ${order.invoiceNo}`, `${formatRupiah(input.transferredAmount)} menunggu verifikasi`, {
      orderId: order.id,
    });
    return this.view(orderId, user);
  }

  // ------------------------------------------------------------ admin review
  async approveProof(proofId: string, staff: AuthUser): Promise<OrderView> {
    const order = await this.prisma.$transaction(async (tx) => {
      const proof = await this.lockProof(tx, proofId);
      const now = new Date();
      await tx.paymentProof.update({ where: { id: proof.id }, data: { status: 'APPROVED', reviewedById: staff.id, reviewedAt: now } });
      const paid = await tx.order.update({ where: { id: proof.orderId }, data: { status: 'PAID', paidAt: now } });
      await this.fulfillment.get(paid.productType as ProductType).onPaid(paid, tx);
      await this.audit.log(
        {
          category: 'BILLING',
          action: 'payment.approve',
          summary: `${staff.displayName} menyetujui pembayaran ${paid.invoiceNo} (${formatRupiah(proof.transferredAmount)})`,
          entityType: 'order',
          entityId: paid.id,
          changes: { status: { from: 'AWAITING_VERIFICATION', to: 'PAID' } },
          metadata: { proofId: proof.id, transferredAmount: proof.transferredAmount, expected: paid.totalAmount },
        },
        tx,
      );
      return paid;
    });
    const msg = this.fulfillment.get(order.productType as ProductType).paidMessage?.(order) ?? {
      title: 'Pembayaran diterima',
      body: `Pembayaran ${order.invoiceNo} sudah kami verifikasi. Terima kasih!`,
    };
    void this.notifications.notify(order.userId, { type: 'PAYMENT', ...msg, data: { orderId: order.id, ...(msg.data ?? {}) } });
    return this.view(order.id, staff);
  }

  async rejectProof(proofId: string, staff: AuthUser, reason: string): Promise<OrderView> {
    const order = await this.prisma.$transaction(async (tx) => {
      const proof = await this.lockProof(tx, proofId);
      const registration = proof.order.productType === 'EVENT_TICKET'
        ? await tx.eventRegistration.findUnique({ where: { orderId: proof.orderId }, select: { event: { select: { status: true } } } })
        : null;
      const eventCancelled = registration?.event.status === 'CANCELLED';
      await tx.paymentProof.update({
        where: { id: proof.id },
        data: { status: 'REJECTED', reviewedById: staff.id, reviewedAt: new Date(), rejectReason: reason },
      });
      const o = await tx.order.update({
        where: { id: proof.orderId },
        data: eventCancelled
          ? { status: 'CANCELLED', cancelledAt: new Date() }
          : { status: 'AWAITING_PAYMENT', expiresAt: addHours(new Date(), BUSINESS_RULES.INVOICE_TTL_HOURS) },
      });
      await this.audit.log(
        {
          category: 'BILLING',
          action: 'payment.reject',
          summary: `${staff.displayName} menolak bukti transfer ${o.invoiceNo}: ${reason}`,
          entityType: 'order',
          entityId: o.id,
          changes: { status: { from: 'AWAITING_VERIFICATION', to: o.status } },
          metadata: { proofId: proof.id, reason },
        },
        tx,
      );
      return o;
    });
    void this.notifications.notify(order.userId, {
      type: 'PAYMENT',
      title: 'Bukti transfer ditolak',
      body: order.status === 'CANCELLED'
        ? `${reason}. Event telah dibatalkan; invoice ${order.invoiceNo} ditutup.`
        : `${reason}. Silakan unggah ulang bukti untuk ${order.invoiceNo} dalam 24 jam.`,
      data: { orderId: order.id },
    });
    return this.view(order.id, staff);
  }

  // ------------------------------------------------------------------- jobs
  /** Job: invoice yang lewat batas bayar → EXPIRED. */
  async expireDue(now = new Date()): Promise<number> {
    const due = await this.prisma.order.findMany({
      where: { status: 'AWAITING_PAYMENT', expiresAt: { lt: now } },
      select: { id: true },
      take: 500,
    });
    let count = 0;
    for (const { id } of due) {
      const expired = await this.prisma.$transaction(async (tx) => {
        const order = await this.lockOrder(tx, id);
        if (!order || order.status !== 'AWAITING_PAYMENT' || order.expiresAt >= now) return null;
        const o = await tx.order.update({ where: { id }, data: { status: 'EXPIRED' } });
        await this.fulfillment.get(o.productType as ProductType).onClosed?.(o, 'EXPIRED', tx);
        await this.audit.log(
          { category: 'BILLING', action: 'order.expire', summary: `Invoice ${o.invoiceNo} kedaluwarsa (lewat 24 jam)`, entityType: 'order', entityId: o.id, actor: null },
          tx,
        );
        return o;
      });
      if (expired) {
        count++;
        void this.notifications.notify(expired.userId, {
          type: 'PAYMENT',
          title: 'Invoice kedaluwarsa',
          body: `${expired.invoiceNo} untuk ${expired.itemName} melewati batas pembayaran.`,
          data: { orderId: expired.id },
        });
      }
    }
    return count;
  }

  // ------------------------------------------------------------------ admin
  async adminListProofs(q: AdminProofListQuery, staff: AuthUser): Promise<Paged<AdminProofRow>> {
    const where: Prisma.PaymentProofWhereInput = { status: q.status };
    const [rows, total] = await Promise.all([
      this.prisma.paymentProof.findMany({
        where,
        include: {
          proofMedia: true,
          reviewedBy: { select: { profile: { select: { displayName: true } } } },
          order: { include: { ...orderInclude, user: { select: userSummaryWithEmailSelect } } },
        },
        orderBy: { createdAt: q.status === 'PENDING' ? 'asc' : 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.paymentProof.count({ where }),
    ]);
    return paged(
      rows.map((r) => ({
        proof: this.presenter.proof(r, staff.id),
        order: this.presenter.order(r.order, staff.id),
        user: toUserSummaryWithEmail(r.order.user),
      })),
      total,
      q,
    );
  }

  async adminListOrders(q: AdminOrderListQuery, staff: AuthUser): Promise<Paged<AdminOrderRow>> {
    const where: Prisma.OrderWhereInput = {
      status: q.status,
      productType: q.productType,
      ...(q.q
        ? {
            OR: [
              { invoiceNo: { contains: q.q, mode: 'insensitive' } },
              { user: { email: { contains: q.q, mode: 'insensitive' } } },
              { user: { profile: { displayName: { contains: q.q, mode: 'insensitive' } } } },
              ...(/^\d+$/.test(q.q) ? [{ totalAmount: Number(q.q) }] : []),
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { ...orderInclude, user: { select: userSummaryWithEmailSelect } },
        orderBy: { createdAt: 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.order.count({ where }),
    ]);
    return paged(
      rows.map((o) => ({ ...this.presenter.order(o, staff.id), user: toUserSummaryWithEmail(o.user) })),
      total,
      q,
    );
  }

  private async notifyStaff(title: string, body: string, data: Record<string, unknown>): Promise<void> {
    const staff = await this.prisma.user.findMany({
      where: { status: 'ACTIVE', roles: { some: { role: { code: { in: ['ADMIN', 'SUPER_ADMIN'] } } } } },
      select: { id: true },
    });
    await this.notifications.notifyMany(
      staff.map((s) => s.id),
      { type: 'PAYMENT', title, body, data: { ...data, admin: true } },
    );
  }
}

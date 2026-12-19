import { Injectable } from '@nestjs/common';
import {
  DOCUMENT_PREFIX,
  type AdminRefundListQuery,
  type AdminRefundRow,
  type Paged,
  type RefundAccountInput,
  type RefundReason,
  type RefundView,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { pageArgs, paged } from '../../common/http/paging';
import { NotificationsService } from '../notifications/notifications.service';
import { MediaService } from '../media/media.service';
import { DocumentSequenceService } from './document-sequence.service';
import { BillingPresenter, refundInclude } from './billing.presenter';
import { formatRupiah } from '../../common/utils';
import { toUserSummaryWithEmail, userSummaryWithEmailSelect } from '../../common/presenters';
import type { Order } from '../../generated/prisma/client';

/**
 * Refund manual. Hanya terjadi kalau admin membatalkan event berbayar
 * (user yang membatalkan sendiri tidak mendapat refund).
 * AWAITING_ACCOUNT → (user isi rekening) READY → (admin transfer + bukti) PROCESSED
 */
@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
    private readonly sequences: DocumentSequenceService,
    private readonly presenter: BillingPresenter,
  ) {}

  /** Dipanggil di dalam transaksi pembatalan event. */
  async createForOrder(tx: Tx, order: Order, reason: RefundReason): Promise<void> {
    if (order.status !== 'PAID') return;
    const existing = await tx.refund.findUnique({ where: { orderId: order.id } });
    if (existing) return;
    const refundNo = await this.sequences.next(tx, DOCUMENT_PREFIX.REFUND);
    const refund = await tx.refund.create({ data: { refundNo, orderId: order.id, amount: order.totalAmount, reason } });
    await this.audit.log(
      {
        category: 'BILLING',
        action: 'refund.create',
        summary: `Refund ${refundNo} dibuat untuk ${order.invoiceNo} (${formatRupiah(order.totalAmount)})`,
        entityType: 'refund',
        entityId: refund.id,
        metadata: { orderId: order.id, reason },
      },
      tx,
    );
  }

  async listMine(user: AuthUser): Promise<RefundView[]> {
    const rows = await this.prisma.refund.findMany({
      where: { order: { userId: user.id } },
      include: refundInclude,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.presenter.refund(r, user.id));
  }

  async setAccount(refundId: string, user: AuthUser, input: RefundAccountInput): Promise<RefundView> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "refunds" WHERE "id" = ${refundId} FOR UPDATE`;
      const refund = await tx.refund.findUnique({ where: { id: refundId }, include: refundInclude });
      if (!refund || refund.order.userId !== user.id) throw Errors.notFound('Refund');
      if (refund.status === 'PROCESSED') throw Errors.conflict('REFUND_PROCESSED', 'Refund ini sudah diproses');
      const r = await tx.refund.update({ where: { id: refundId }, data: { ...input, status: 'READY' }, include: refundInclude });
      await this.audit.log(
        {
          category: 'BILLING',
          action: 'refund.account_set',
          summary: `Rekening tujuan refund ${r.refundNo} diisi (${input.destinationBank})`,
          entityType: 'refund',
          entityId: r.id,
          metadata: { destinationBank: input.destinationBank, destinationAccount: input.destinationAccount },
        },
        tx,
      );
      return r;
    });
    return this.presenter.refund(updated, user.id);
  }

  async process(refundId: string, staff: AuthUser, proofMediaId: string): Promise<RefundView> {
    await this.media.assertOwned(proofMediaId, staff.id, ['REFUND_PROOF']);
    const refund = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "refunds" WHERE "id" = ${refundId} FOR UPDATE`;
      const r = await tx.refund.findUnique({ where: { id: refundId }, include: { order: true } });
      if (!r) throw Errors.notFound('Refund');
      if (r.status !== 'READY') throw Errors.conflict('REFUND_NOT_READY', 'Refund belum siap (rekening belum diisi) atau sudah diproses');
      const updated = await tx.refund.update({
        where: { id: refundId },
        data: { status: 'PROCESSED', proofMediaId, processedById: staff.id, processedAt: new Date() },
        include: refundInclude,
      });
      await tx.order.update({ where: { id: r.orderId }, data: { status: 'REFUNDED' } });
      await this.audit.log(
        {
          category: 'BILLING',
          action: 'refund.process',
          summary: `${staff.displayName} memproses refund ${r.refundNo} (${formatRupiah(r.amount)})`,
          entityType: 'refund',
          entityId: r.id,
          changes: { status: { from: 'READY', to: 'PROCESSED' } },
        },
        tx,
      );
      return updated;
    });
    void this.notifications.notify(refund.order.userId, {
      type: 'PAYMENT',
      title: 'Refund sudah ditransfer',
      body: `${formatRupiah(refund.amount)} untuk ${refund.order.invoiceNo} sudah kami kirim ke rekening Anda.`,
      data: { refundId: refund.id },
    });
    return this.presenter.refund(refund, staff.id);
  }

  async adminList(q: AdminRefundListQuery, staff: AuthUser): Promise<Paged<AdminRefundRow>> {
    const where = { status: q.status };
    const [rows, total] = await Promise.all([
      this.prisma.refund.findMany({
        where,
        include: { ...refundInclude, order: { select: { invoiceNo: true, itemName: true, userId: true, user: { select: userSummaryWithEmailSelect } } } },
        orderBy: { createdAt: 'desc' },
        ...pageArgs(q),
      }),
      this.prisma.refund.count({ where }),
    ]);
    return paged(
      rows.map((r) => ({
        ...this.presenter.refund(r, staff.id),
        user: toUserSummaryWithEmail(r.order.user),
        destinationAccount: r.destinationAccount,
      })),
      total,
      q,
    );
  }
}

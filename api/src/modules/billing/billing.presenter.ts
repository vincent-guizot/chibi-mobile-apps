import { Injectable } from '@nestjs/common';
import type {
  OrderStatus,
  OrderView,
  PaymentProofStatus,
  ProductType,
  ProductView,
  ProofView,
  RefundReason,
  RefundStatus,
  RefundView,
} from '../../contracts';
import type { Prisma, Product } from '../../generated/prisma/client';
import { MediaService } from '../media/media.service';
import { maskAccount } from '../../common/utils';

export const refundInclude = {
  proofMedia: true,
  order: { select: { invoiceNo: true, itemName: true, userId: true } },
} satisfies Prisma.RefundInclude;
export type RefundRow = Prisma.RefundGetPayload<{ include: typeof refundInclude }>;

export const orderInclude = {
  proofs: {
    include: { proofMedia: true, reviewedBy: { select: { profile: { select: { displayName: true } } } } },
    orderBy: { createdAt: 'desc' },
  },
  refund: { include: refundInclude },
  registration: { select: { eventId: true, event: { select: { title: true } } } },
  engagement: { select: { id: true } },
} satisfies Prisma.OrderInclude;
export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function toProductView(p: Product): ProductView {
  return {
    id: p.id,
    type: p.type as ProductType,
    code: p.code,
    name: p.name,
    description: p.description,
    price: p.price,
    durationDays: p.durationDays,
    introQuota: p.introQuota,
    features: p.features,
    isActive: p.isActive,
  };
}

@Injectable()
export class BillingPresenter {
  constructor(private readonly media: MediaService) {}

  proof(p: OrderRow['proofs'][number], viewerId: string): ProofView {
    return {
      id: p.id,
      senderBank: p.senderBank,
      senderName: p.senderName,
      transferredAmount: p.transferredAmount,
      transferredAt: p.transferredAt.toISOString(),
      proofUrl: this.media.urlFor(p.proofMedia, viewerId),
      status: p.status as PaymentProofStatus,
      rejectReason: p.rejectReason,
      reviewedAt: p.reviewedAt?.toISOString() ?? null,
      reviewedBy: p.reviewedBy?.profile?.displayName ?? null,
      createdAt: p.createdAt.toISOString(),
    };
  }

  refund(r: RefundRow, viewerId: string): RefundView {
    return {
      id: r.id,
      refundNo: r.refundNo,
      orderId: r.orderId,
      invoiceNo: r.order.invoiceNo,
      itemName: r.order.itemName,
      amount: r.amount,
      reason: r.reason as RefundReason,
      status: r.status as RefundStatus,
      destinationBank: r.destinationBank,
      destinationAccountMasked: maskAccount(r.destinationAccount),
      destinationName: r.destinationName,
      proofUrl: r.proofMedia ? this.media.urlFor(r.proofMedia, viewerId) : null,
      processedAt: r.processedAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    };
  }

  order(o: OrderRow, viewerId: string): OrderView {
    const banks = (o.bankSnapshot as { bankName: string; accountNumber: string; accountHolder: string }[]) ?? [];
    return {
      id: o.id,
      invoiceNo: o.invoiceNo,
      productType: o.productType as ProductType,
      itemName: o.itemName,
      baseAmount: o.baseAmount,
      uniqueCode: o.uniqueCode,
      totalAmount: o.totalAmount,
      status: o.status as OrderStatus,
      expiresAt: o.expiresAt.toISOString(),
      paidAt: o.paidAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      banks,
      proofs: o.proofs.map((p) => this.proof(p, viewerId)),
      link: {
        eventId: o.registration?.eventId ?? null,
        eventTitle: o.registration?.event.title ?? null,
        engagementId: o.engagement?.id ?? null,
      },
      refund: o.refund ? this.refund(o.refund, viewerId) : null,
    };
  }
}

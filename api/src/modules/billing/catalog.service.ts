import { Injectable } from '@nestjs/common';
import type {
  BankAccountView,
  OrderView,
  ProductType,
  ProductView,
  UpdateProductInput,
  UpsertBankAccountInput,
} from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { OrdersService } from './orders.service';
import { SubscriptionsService } from './subscriptions.service';
import { toProductView } from './billing.presenter';
import { lockPremiumUser } from './billing-locks';
import type { BankAccount } from '../../generated/prisma/client';

const toBankView = (b: BankAccount): BankAccountView => ({
  id: b.id,
  bankName: b.bankName,
  accountNumber: b.accountNumber,
  accountHolder: b.accountHolder,
  isActive: b.isActive,
  sortOrder: b.sortOrder,
});

/** Produk (Premium & paket matchmaking), rekening tujuan, dan checkout Premium. */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly orders: OrdersService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  async listProducts(type?: ProductType, includeInactive = false): Promise<ProductView[]> {
    const rows = await this.prisma.product.findMany({
      where: { type, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
    });
    return rows.map(toProductView);
  }

  async updateProduct(id: string, input: UpdateProductInput, staff: AuthUser): Promise<ProductView> {
    const before = await this.prisma.product.findUnique({ where: { id } });
    if (!before) throw Errors.notFound('Produk');
    const after = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.update({ where: { id }, data: input });
      await this.audit.log(
        {
          category: 'ADMIN',
          action: 'product.update',
          summary: `${staff.displayName} mengubah produk ${p.name}`,
          entityType: 'product',
          entityId: id,
          changes: Object.fromEntries(
            Object.keys(input).map((k) => [k, { from: before[k as keyof typeof before], to: p[k as keyof typeof p] }]),
          ),
        },
        tx,
      );
      return p;
    });
    return toProductView(after);
  }

  async listBanks(includeInactive = false): Promise<BankAccountView[]> {
    const rows = await this.prisma.bankAccount.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map(toBankView);
  }

  async upsertBank(id: string | null, input: UpsertBankAccountInput, staff: AuthUser): Promise<BankAccountView> {
    return this.prisma.$transaction(async (tx) => {
      const before = id ? await tx.bankAccount.findUnique({ where: { id } }) : null;
      if (id && !before) throw Errors.notFound('Rekening');
      const b = id ? await tx.bankAccount.update({ where: { id }, data: input }) : await tx.bankAccount.create({ data: input });
      await this.audit.log(
        {
          category: 'ADMIN',
          action: id ? 'bank_account.update' : 'bank_account.create',
          summary: `${staff.displayName} ${id ? 'mengubah' : 'menambah'} rekening ${b.bankName} a.n. ${b.accountHolder}`,
          entityType: 'bank_account',
          entityId: b.id,
          changes: before ? { before, after: b } : { after: b },
        },
        tx,
      );
      return toBankView(b);
    });
  }

  /** Checkout Premium bulanan: membuat invoice transfer manual. */
  async checkoutPremium(user: AuthUser, productId: string): Promise<OrderView> {
    const order = await this.prisma.$transaction(async (tx) => {
      await lockPremiumUser(tx, user.id);
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product || product.type !== 'PREMIUM' || !product.isActive) throw Errors.notFound('Paket Premium');
      await this.subscriptions.assertNoOpenPremiumOrder(user.id, tx);
      return this.orders.create(tx, {
        userId: user.id,
        productType: 'PREMIUM',
        productId: product.id,
        itemName: `${product.name} (${product.durationDays ?? 30} hari)`,
        baseAmount: product.price,
      });
    });
    return this.orders.view(order.id, user);
  }
}

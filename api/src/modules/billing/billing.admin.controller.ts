import { Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AdminOrderListQuery,
  AdminProofListQuery,
  AdminRefundListQuery,
  Permission,
  ProcessRefundInput,
  RejectProofInput,
  UpdateProductInput,
  UpsertBankAccountInput,
  type AdminOrderRow,
  type AdminProofRow,
  type AdminRefundRow,
  type BankAccountView,
  type OrderView,
  type Paged,
  type ProductView,
  type RefundView,
} from '../../contracts';
import { CurrentUser, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { OrdersService } from './orders.service';
import { RefundsService } from './refunds.service';
import { CatalogService } from './catalog.service';

@ApiTags('Admin · Billing')
@Controller('admin')
export class BillingAdminController {
  constructor(
    private readonly orders: OrdersService,
    private readonly refunds: RefundsService,
    private readonly catalog: CatalogService,
  ) {}

  @Get('payments')
  @RequirePermissions(Permission.PAYMENTS_VERIFY)
  @ApiZodQuery(AdminProofListQuery)
  proofs(@CurrentUser() staff: AuthUser, @ZodQuery(AdminProofListQuery) q: AdminProofListQuery): Promise<Paged<AdminProofRow>> {
    return this.orders.adminListProofs(q, staff);
  }

  @Post('payments/:proofId/approve')
  @HttpCode(200)
  @RequirePermissions(Permission.PAYMENTS_VERIFY)
  approve(@CurrentUser() staff: AuthUser, @Param('proofId') proofId: string): Promise<OrderView> {
    return this.orders.approveProof(proofId, staff);
  }

  @Post('payments/:proofId/reject')
  @HttpCode(200)
  @RequirePermissions(Permission.PAYMENTS_VERIFY)
  @ApiZodBody(RejectProofInput)
  reject(
    @CurrentUser() staff: AuthUser,
    @Param('proofId') proofId: string,
    @ZodBody(RejectProofInput) body: RejectProofInput,
  ): Promise<OrderView> {
    return this.orders.rejectProof(proofId, staff, body.reason);
  }

  @Get('orders')
  @RequirePermissions(Permission.ORDERS_VIEW)
  @ApiZodQuery(AdminOrderListQuery)
  orderList(@CurrentUser() staff: AuthUser, @ZodQuery(AdminOrderListQuery) q: AdminOrderListQuery): Promise<Paged<AdminOrderRow>> {
    return this.orders.adminListOrders(q, staff);
  }

  @Get('refunds')
  @RequirePermissions(Permission.REFUNDS_PROCESS)
  @ApiZodQuery(AdminRefundListQuery)
  refundList(@CurrentUser() staff: AuthUser, @ZodQuery(AdminRefundListQuery) q: AdminRefundListQuery): Promise<Paged<AdminRefundRow>> {
    return this.refunds.adminList(q, staff);
  }

  @Post('refunds/:id/process')
  @HttpCode(200)
  @RequirePermissions(Permission.REFUNDS_PROCESS)
  @ApiZodBody(ProcessRefundInput)
  processRefund(
    @CurrentUser() staff: AuthUser,
    @Param('id') id: string,
    @ZodBody(ProcessRefundInput) body: ProcessRefundInput,
  ): Promise<RefundView> {
    return this.refunds.process(id, staff, body.proofMediaId);
  }

  @Get('products')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  products(): Promise<ProductView[]> {
    return this.catalog.listProducts(undefined, true);
  }

  @Patch('products/:id')
  @RequirePermissions(Permission.PRODUCTS_MANAGE)
  @ApiZodBody(UpdateProductInput)
  updateProduct(
    @CurrentUser() staff: AuthUser,
    @Param('id') id: string,
    @ZodBody(UpdateProductInput) body: UpdateProductInput,
  ): Promise<ProductView> {
    return this.catalog.updateProduct(id, body, staff);
  }

  @Get('bank-accounts')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  banks(): Promise<BankAccountView[]> {
    return this.catalog.listBanks(true);
  }

  @Post('bank-accounts')
  @RequirePermissions(Permission.BANK_ACCOUNTS_MANAGE)
  @ApiZodBody(UpsertBankAccountInput)
  createBank(@CurrentUser() staff: AuthUser, @ZodBody(UpsertBankAccountInput) body: UpsertBankAccountInput): Promise<BankAccountView> {
    return this.catalog.upsertBank(null, body, staff);
  }

  @Patch('bank-accounts/:id')
  @RequirePermissions(Permission.BANK_ACCOUNTS_MANAGE)
  @ApiZodBody(UpsertBankAccountInput)
  updateBank(
    @CurrentUser() staff: AuthUser,
    @Param('id') id: string,
    @ZodBody(UpsertBankAccountInput) body: UpsertBankAccountInput,
  ): Promise<BankAccountView> {
    return this.catalog.upsertBank(id, body, staff);
  }
}

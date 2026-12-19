import { Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CreateOrderInput,
  ProductType,
  RefundAccountInput,
  SubmitProofInput,
  type BankAccountView,
  type OrderView,
  type ProductView,
  type RefundView,
  type SubscriptionView,
} from '../../contracts';
import { z } from 'zod';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ZodBody, ZodPipe } from '../../common/http/zod';
import { Errors } from '../../common/http/app-exception';
import { CatalogService } from './catalog.service';
import { OrdersService } from './orders.service';
import { SubscriptionsService } from './subscriptions.service';
import { RefundsService } from './refunds.service';

@ApiTags('Billing')
@ApiBearerAuth('access-token')
@Controller()
export class BillingController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly orders: OrdersService,
    private readonly subscriptions: SubscriptionsService,
    private readonly refunds: RefundsService,
  ) {}

  @Public()
  @Get('products')
  products(@Query('type', new ZodPipe(z.enum(ProductType).optional())) type?: ProductType): Promise<ProductView[]> {
    return this.catalog.listProducts(type);
  }

  @Get('bank-accounts')
  banks(): Promise<BankAccountView[]> {
    return this.catalog.listBanks();
  }

  @Post('orders')
  @ApiZodBody(CreateOrderInput)
  createOrder(@CurrentUser() user: AuthUser, @ZodBody(CreateOrderInput) body: CreateOrderInput): Promise<OrderView> {
    if (body.productType !== 'PREMIUM') {
      throw Errors.badRequest('USE_MATCHMAKING_FLOW', 'Paket matchmaking dibeli melalui halaman Matchmaking');
    }
    return this.catalog.checkoutPremium(user, body.productId);
  }

  @Get('me/orders')
  myOrders(@CurrentUser() user: AuthUser): Promise<OrderView[]> {
    return this.orders.listMine(user);
  }

  @Get('orders/:id')
  order(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<OrderView> {
    return this.orders.view(id, user);
  }

  @Post('orders/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<OrderView> {
    return this.orders.cancel(id, user);
  }

  @Post('orders/:id/proofs')
  @ApiZodBody(SubmitProofInput)
  submitProof(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZodBody(SubmitProofInput) body: SubmitProofInput,
  ): Promise<OrderView> {
    return this.orders.submitProof(id, user, body);
  }

  @Get('me/subscription')
  subscription(@CurrentUser() user: AuthUser): Promise<SubscriptionView | null> {
    return this.subscriptions.getMine(user.id);
  }

  @Get('me/refunds')
  myRefunds(@CurrentUser() user: AuthUser): Promise<RefundView[]> {
    return this.refunds.listMine(user);
  }

  @Patch('refunds/:id/account')
  @ApiZodBody(RefundAccountInput)
  refundAccount(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @ZodBody(RefundAccountInput) body: RefundAccountInput,
  ): Promise<RefundView> {
    return this.refunds.setAccount(id, user, body);
  }
}


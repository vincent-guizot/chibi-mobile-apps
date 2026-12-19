import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingAdminController } from './billing.admin.controller';
import { BillingPresenter } from './billing.presenter';
import { CatalogService } from './catalog.service';
import { DocumentSequenceService } from './document-sequence.service';
import { EntitlementsService } from './entitlements.service';
import { FulfillmentRegistry } from './fulfillment.registry';
import { OrdersService } from './orders.service';
import { RefundsService } from './refunds.service';
import { SubscriptionsService } from './subscriptions.service';

/**
 * Billing = pusat sistem. Tidak bergantung pada modul domain lain;
 * Events & Matchmaking mendaftar ke FulfillmentRegistry.
 */
@Module({
  controllers: [BillingController, BillingAdminController],
  providers: [
    BillingPresenter,
    CatalogService,
    DocumentSequenceService,
    EntitlementsService,
    FulfillmentRegistry,
    OrdersService,
    RefundsService,
    SubscriptionsService,
  ],
  exports: [EntitlementsService, FulfillmentRegistry, OrdersService, RefundsService, SubscriptionsService, BillingPresenter],
})
export class BillingModule {}

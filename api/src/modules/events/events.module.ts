import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { EventsAdminController, EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventsAdminService } from './events-admin.service';

@Module({
  imports: [BillingModule],
  controllers: [EventsController, EventsAdminController],
  providers: [EventsService, EventsAdminService],
  exports: [EventsService, EventsAdminService],
})
export class EventsModule {}

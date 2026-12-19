import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { GroupsAdminController, GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';

@Module({
  imports: [BillingModule],
  controllers: [GroupsController, GroupsAdminController],
  providers: [GroupsService],
  exports: [GroupsService],
})
export class GroupsModule {}

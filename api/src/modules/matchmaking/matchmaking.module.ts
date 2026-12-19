import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { MatchmakingAdminController, MatchmakingController } from './matchmaking.controller';
import { MatchmakingService } from './matchmaking.service';
import { MatchmakingAdminService } from './matchmaking-admin.service';

@Module({
  imports: [BillingModule],
  controllers: [MatchmakingController, MatchmakingAdminController],
  providers: [MatchmakingService, MatchmakingAdminService],
  exports: [MatchmakingService, MatchmakingAdminService],
})
export class MatchmakingModule {}

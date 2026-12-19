import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { BillingModule } from '../billing/billing.module';
import { EventsModule } from '../events/events.module';
import { MessagingModule } from '../messaging/messaging.module';
import { MatchmakingModule } from '../matchmaking/matchmaking.module';
import { JobsService } from './jobs.service';

@Module({
  imports: [ScheduleModule.forRoot(), BillingModule, EventsModule, MessagingModule, MatchmakingModule],
  providers: [JobsService],
})
export class JobsModule {}

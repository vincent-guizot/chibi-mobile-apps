import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { CommonModule } from './common/common.module';
import { RequestContextMiddleware } from './common/context/request-context.middleware';
import { HealthController } from './health.controller';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { BillingModule } from './modules/billing/billing.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { IdentityModule } from './modules/identity/identity.module';
import { EventsModule } from './modules/events/events.module';
import { GroupsModule } from './modules/groups/groups.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { MatchmakingModule } from './modules/matchmaking/matchmaking.module';
import { BackofficeModule } from './modules/backoffice/backoffice.module';
import { JobsModule } from './modules/jobs/jobs.module';

@Module({
  imports: [
    // Infrastruktur
    CommonModule,
    MediaModule,
    NotificationsModule,
    // Domain
    BillingModule,
    ProfilesModule,
    IdentityModule,
    EventsModule,
    GroupsModule,
    MessagingModule,
    ModerationModule,
    MatchmakingModule,
    BackofficeModule,
    JobsModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*path');
  }
}

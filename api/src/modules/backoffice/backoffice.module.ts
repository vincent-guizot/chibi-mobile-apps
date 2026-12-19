import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { BackofficeController } from './backoffice.controller';
import { BackofficeService } from './backoffice.service';

/** Back-office lintas domain: user, staf, statistik, audit log. */
@Module({
  imports: [BillingModule, ProfilesModule],
  controllers: [BackofficeController],
  providers: [BackofficeService],
})
export class BackofficeModule {}

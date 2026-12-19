import { Module } from '@nestjs/common';
import { ProfilesModule } from '../profiles/profiles.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RbacSyncService } from './rbac-sync.service';

@Module({
  imports: [ProfilesModule],
  controllers: [AuthController],
  providers: [AuthService, RbacSyncService],
  exports: [AuthService, RbacSyncService],
})
export class IdentityModule {}

import { Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AdminReportListQuery,
  CreateReportInput,
  ModerateUserInput,
  Permission,
  ResolveReportInput,
  type AdminReportRow,
  type BlockedUserView,
  type Paged,
} from '../../contracts';
import { CurrentUser, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { ModerationService } from './moderation.service';

@ApiTags('Safety')
@ApiBearerAuth('access-token')
@Controller()
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('me/blocks')
  blocked(@CurrentUser() user: AuthUser): Promise<BlockedUserView[]> {
    return this.moderation.blocked(user);
  }

  @Post('blocks/:userId')
  @HttpCode(200)
  block(@CurrentUser() user: AuthUser, @Param('userId') userId: string) {
    return this.moderation.block(user, userId);
  }

  @Delete('blocks/:userId')
  unblock(@CurrentUser() user: AuthUser, @Param('userId') userId: string) {
    return this.moderation.unblock(user, userId);
  }

  @Post('reports')
  @ApiZodBody(CreateReportInput)
  report(@CurrentUser() user: AuthUser, @ZodBody(CreateReportInput) body: CreateReportInput) {
    return this.moderation.report(user, body);
  }
}

@ApiTags('Admin · Moderation')
@Controller('admin')
export class ModerationAdminController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('reports')
  @RequirePermissions(Permission.REPORTS_MANAGE)
  @ApiZodQuery(AdminReportListQuery)
  reports(@ZodQuery(AdminReportListQuery) q: AdminReportListQuery): Promise<Paged<AdminReportRow>> {
    return this.moderation.adminReports(q);
  }

  @Post('reports/:id/resolve')
  @HttpCode(200)
  @RequirePermissions(Permission.REPORTS_MANAGE, Permission.MODERATION_ACT)
  @ApiZodBody(ResolveReportInput)
  resolve(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(ResolveReportInput) body: ResolveReportInput) {
    return this.moderation.resolveReport(id, staff, body);
  }

  @Post('users/:id/moderation')
  @HttpCode(200)
  @RequirePermissions(Permission.MODERATION_ACT)
  @ApiZodBody(ModerateUserInput)
  moderate(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(ModerateUserInput) body: ModerateUserInput) {
    return this.moderation.moderateUser(id, staff, body);
  }
}

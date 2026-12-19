import { Controller, Get, Header, HttpCode, Param, Post, Put, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AdminUserListQuery,
  AuditLogQuery,
  CreateStaffInput,
  Permission,
  SetRolesInput,
  VerifyBadgeInput,
} from '../../contracts';
import { CurrentUser, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { BackofficeService } from './backoffice.service';

@ApiTags('Admin · Backoffice')
@Controller('admin')
export class BackofficeController {
  constructor(private readonly backoffice: BackofficeService) {}

  @Get('stats')
  @RequirePermissions(Permission.STATS_VIEW)
  stats() {
    return this.backoffice.stats();
  }

  @Get('users')
  @RequirePermissions(Permission.USERS_VIEW)
  @ApiZodQuery(AdminUserListQuery)
  users(@ZodQuery(AdminUserListQuery) q: AdminUserListQuery) {
    return this.backoffice.users(q);
  }

  @Get('users/:id')
  @RequirePermissions(Permission.USERS_VIEW)
  user(@CurrentUser() staff: AuthUser, @Param('id') id: string) {
    return this.backoffice.user(id, staff);
  }

  @Get('users/:id/activity')
  @RequirePermissions(Permission.AUDIT_VIEW)
  @ApiZodQuery(AuditLogQuery)
  activity(@Param('id') id: string, @ZodQuery(AuditLogQuery) q: AuditLogQuery) {
    return this.backoffice.userTimeline(id, q);
  }

  @Put('users/:id/roles')
  @RequirePermissions(Permission.USERS_MANAGE)
  @ApiZodBody(SetRolesInput)
  roles(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(SetRolesInput) body: SetRolesInput) {
    return this.backoffice.setRoles(id, body.roles, staff);
  }

  @Post('users/:id/verify')
  @HttpCode(200)
  @RequirePermissions(Permission.USERS_MANAGE)
  @ApiZodBody(VerifyBadgeInput)
  verify(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(VerifyBadgeInput) body: VerifyBadgeInput) {
    return this.backoffice.setVerified(id, body.verified, staff);
  }

  @Post('staff')
  @RequirePermissions(Permission.STAFF_MANAGE)
  @ApiZodBody(CreateStaffInput)
  createStaff(@CurrentUser() staff: AuthUser, @ZodBody(CreateStaffInput) body: CreateStaffInput) {
    return this.backoffice.createStaff(body, staff);
  }

  @Get('audit-logs')
  @RequirePermissions(Permission.AUDIT_VIEW)
  @ApiZodQuery(AuditLogQuery)
  audit(@ZodQuery(AuditLogQuery) q: AuditLogQuery) {
    return this.backoffice.auditLogs(q);
  }

  @Get('audit-logs/export')
  @RequirePermissions(Permission.AUDIT_EXPORT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="chibi-audit-log.csv"')
  async export(@CurrentUser() staff: AuthUser, @ZodQuery(AuditLogQuery) q: AuditLogQuery): Promise<StreamableFile> {
    const csv = await this.backoffice.exportAudit(q, staff);
    return new StreamableFile(Buffer.from(String.fromCharCode(0xfeff) + csv, 'utf8'));
  }
}

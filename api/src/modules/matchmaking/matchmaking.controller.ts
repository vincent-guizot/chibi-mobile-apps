import { Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  AdminEngagementListQuery,
  AssignMatchmakerInput,
  CandidateSearchQuery,
  ConsentInput,
  ConsentType,
  CreateProposalInput,
  IntroductionStatus,
  IntroFeedbackInput,
  MatchmakerNoteInput,
  MatchmakingProfileInput,
  MatchPreferencesInput,
  Permission,
  ProposalDecisionInput,
  ScheduleIntroInput,
  StartEngagementInput,
} from '../../contracts';
import { CurrentUser, Public, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodPipe, ZodQuery } from '../../common/http/zod';
import { Errors } from '../../common/http/app-exception';
import { MatchmakingService } from './matchmaking.service';
import { MatchmakingAdminService } from './matchmaking-admin.service';

@ApiTags('Matchmaking')
@ApiBearerAuth('access-token')
@Controller()
export class MatchmakingController {
  constructor(private readonly mm: MatchmakingService) {}

  @Public()
  @Get('matchmaking/packages')
  packages() {
    return this.mm.packages();
  }

  @Get('me/matchmaking')
  mine(@CurrentUser() user: AuthUser) {
    return this.mm.mine(user);
  }

  @Post('me/consents')
  @ApiZodBody(ConsentInput)
  grant(@CurrentUser() user: AuthUser, @ZodBody(ConsentInput) body: ConsentInput) {
    return this.mm.grantConsent(user, body.type);
  }

  @Delete('me/consents/:type')
  revoke(@CurrentUser() user: AuthUser, @Param('type', new ZodPipe(z.enum(ConsentType))) type: ConsentType) {
    return this.mm.revokeConsent(user, type);
  }

  @Put('me/matchmaking-profile')
  @ApiZodBody(MatchmakingProfileInput)
  profile(@CurrentUser() user: AuthUser, @ZodBody(MatchmakingProfileInput) body: MatchmakingProfileInput) {
    return this.mm.upsertProfile(user, body);
  }

  @Post('matchmaking/engagements')
  @ApiZodBody(StartEngagementInput)
  start(@CurrentUser() user: AuthUser, @ZodBody(StartEngagementInput) body: StartEngagementInput) {
    return this.mm.start(user, body);
  }

  @Post('matchmaking/engagements/:id/checkout')
  checkout(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.mm.checkout(id, user);
  }

  @Post('matchmaking/engagements/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.mm.cancelEngagement(id, user);
  }

  @Put('matchmaking/engagements/:id/preferences')
  @ApiZodBody(MatchPreferencesInput)
  preferences(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(MatchPreferencesInput) body: MatchPreferencesInput) {
    return this.mm.setPreferences(id, user, body);
  }

  @Post('matchmaking/proposals/:id/decision')
  @HttpCode(200)
  @ApiZodBody(ProposalDecisionInput)
  decide(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(ProposalDecisionInput) body: ProposalDecisionInput) {
    return this.mm.decide(id, user, body.accept);
  }

  @Post('matchmaking/introductions/:id/feedback')
  @ApiZodBody(IntroFeedbackInput)
  feedback(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(IntroFeedbackInput) body: IntroFeedbackInput) {
    return this.mm.feedback(id, user, body);
  }
}

const IntroStatusInput = z.object({ status: z.enum(IntroductionStatus).exclude(['SCHEDULING', 'SCHEDULED']) });
const EngagementStatusInput = z.object({ status: z.enum(['PAUSED', 'ACTIVE', 'COMPLETED']) });

@ApiTags('Admin · Matchmaking')
@Controller('admin/matchmaking')
export class MatchmakingAdminController {
  constructor(private readonly admin: MatchmakingAdminService) {}

  private ensure(staff: AuthUser): void {
    if (!staff.permissions.includes(Permission.MATCHMAKING_VIEW_ALL) && !staff.permissions.includes(Permission.MATCHMAKING_WORK)) {
      throw Errors.forbidden('Akses ditolak', 'PERMISSION_DENIED');
    }
  }

  @Get('engagements')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodQuery(AdminEngagementListQuery)
  list(@CurrentUser() staff: AuthUser, @ZodQuery(AdminEngagementListQuery) q: AdminEngagementListQuery) {
    this.ensure(staff);
    return this.admin.list(q, staff);
  }

  @Get('matchmakers')
  @RequirePermissions(Permission.MATCHMAKING_ASSIGN)
  matchmakers() {
    return this.admin.matchmakers();
  }

  @Get('engagements/:id')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  detail(@CurrentUser() staff: AuthUser, @Param('id') id: string) {
    this.ensure(staff);
    return this.admin.detail(id, staff);
  }

  @Post('engagements/:id/assign')
  @HttpCode(200)
  @RequirePermissions(Permission.MATCHMAKING_ASSIGN)
  @ApiZodBody(AssignMatchmakerInput)
  assign(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(AssignMatchmakerInput) body: AssignMatchmakerInput) {
    return this.admin.assign(id, body.matchmakerId, staff);
  }

  @Get('engagements/:id/candidates')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodQuery(CandidateSearchQuery)
  candidates(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodQuery(CandidateSearchQuery) q: CandidateSearchQuery) {
    this.ensure(staff);
    return this.admin.candidates(id, q, staff);
  }

  @Post('engagements/:id/proposals')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodBody(CreateProposalInput)
  propose(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(CreateProposalInput) body: CreateProposalInput) {
    this.ensure(staff);
    return this.admin.propose(id, body, staff);
  }

  @Post('engagements/:id/notes')
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodBody(MatchmakerNoteInput)
  note(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(MatchmakerNoteInput) body: MatchmakerNoteInput) {
    this.ensure(staff);
    return this.admin.addNote(id, body.body, staff);
  }

  @Post('engagements/:id/status')
  @HttpCode(200)
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodBody(EngagementStatusInput)
  status(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(EngagementStatusInput) body: z.infer<typeof EngagementStatusInput>) {
    this.ensure(staff);
    return this.admin.setEngagementStatus(id, body.status, staff);
  }

  @Post('introductions/:id/schedule')
  @HttpCode(200)
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodBody(ScheduleIntroInput)
  schedule(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(ScheduleIntroInput) body: ScheduleIntroInput) {
    this.ensure(staff);
    return this.admin.schedule(id, body, staff);
  }

  @Post('introductions/:id/status')
  @HttpCode(200)
  @RequirePermissions(Permission.ADMIN_ACCESS)
  @ApiZodBody(IntroStatusInput)
  introStatus(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(IntroStatusInput) body: z.infer<typeof IntroStatusInput>) {
    this.ensure(staff);
    return this.admin.setIntroStatus(id, body.status, staff);
  }
}

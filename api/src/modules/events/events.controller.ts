import { Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AdminEventListQuery,
  CancelEventInput,
  CheckInInput,
  EventListQuery,
  MyEventsQuery,
  Permission,
  UpsertEventInput,
  type AdminEventRow,
  type AdminRegistrationRow,
  type EventCardView,
  type EventDetailView,
  type Paged,
  type RegisterEventResult,
} from '../../contracts';
import { CurrentUser, OptionalUser, Public, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { EventsService } from './events.service';
import { EventsAdminService } from './events-admin.service';

@ApiTags('Events')
@ApiBearerAuth('access-token')
@Controller()
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Public()
  @Get('events')
  @ApiZodQuery(EventListQuery)
  list(@OptionalUser() user: AuthUser | null, @ZodQuery(EventListQuery) q: EventListQuery): Promise<Paged<EventCardView>> {
    return this.events.list(q, user);
  }

  @Get('me/events')
  @ApiZodQuery(MyEventsQuery)
  mine(@CurrentUser() user: AuthUser, @ZodQuery(MyEventsQuery) q: MyEventsQuery): Promise<EventCardView[]> {
    return this.events.myEvents(user, q);
  }

  @Public()
  @Get('events/:idOrSlug')
  detail(@OptionalUser() user: AuthUser | null, @Param('idOrSlug') idOrSlug: string): Promise<EventDetailView> {
    return this.events.detail(idOrSlug, user);
  }

  @Post('events/:id/register')
  register(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<RegisterEventResult> {
    return this.events.register(id, user);
  }

  @Post('events/:id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<EventDetailView> {
    return this.events.cancel(id, user);
  }

  @Post('events/:id/save')
  @HttpCode(200)
  save(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ saved: boolean }> {
    return this.events.toggleSave(id, user, true);
  }

  @Delete('events/:id/save')
  unsave(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ saved: boolean }> {
    return this.events.toggleSave(id, user, false);
  }
}

@ApiTags('Admin · Events')
@Controller('admin/events')
export class EventsAdminController {
  constructor(private readonly admin: EventsAdminService) {}

  @Get()
  @RequirePermissions(Permission.EVENTS_MANAGE)
  @ApiZodQuery(AdminEventListQuery)
  list(@ZodQuery(AdminEventListQuery) q: AdminEventListQuery): Promise<Paged<AdminEventRow>> {
    return this.admin.list(q);
  }

  @Post()
  @RequirePermissions(Permission.EVENTS_MANAGE)
  @ApiZodBody(UpsertEventInput)
  create(@CurrentUser() staff: AuthUser, @ZodBody(UpsertEventInput) body: UpsertEventInput): Promise<EventDetailView> {
    return this.admin.create(body, staff);
  }

  @Patch(':id')
  @RequirePermissions(Permission.EVENTS_MANAGE)
  @ApiZodBody(UpsertEventInput)
  update(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(UpsertEventInput) body: UpsertEventInput): Promise<EventDetailView> {
    return this.admin.update(id, body, staff);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermissions(Permission.EVENTS_MANAGE)
  publish(@CurrentUser() staff: AuthUser, @Param('id') id: string): Promise<EventDetailView> {
    return this.admin.publish(id, staff);
  }

  @Post(':id/close')
  @HttpCode(200)
  @RequirePermissions(Permission.EVENTS_MANAGE)
  close(@CurrentUser() staff: AuthUser, @Param('id') id: string): Promise<EventDetailView> {
    return this.admin.close(id, staff);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @RequirePermissions(Permission.EVENTS_MANAGE)
  @ApiZodBody(CancelEventInput)
  cancel(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(CancelEventInput) body: CancelEventInput) {
    return this.admin.cancel(id, body.reason, staff);
  }

  @Get(':id/registrations')
  @RequirePermissions(Permission.EVENTS_MANAGE)
  registrations(@Param('id') id: string): Promise<AdminRegistrationRow[]> {
    return this.admin.registrations(id);
  }

  @Post(':id/check-in')
  @HttpCode(200)
  @RequirePermissions(Permission.EVENTS_MANAGE)
  @ApiZodBody(CheckInInput)
  checkIn(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(CheckInInput) body: CheckInInput): Promise<AdminRegistrationRow> {
    return this.admin.checkIn(id, body.code, staff);
  }
}

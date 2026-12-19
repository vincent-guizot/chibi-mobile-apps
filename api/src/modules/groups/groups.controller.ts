import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CreateCommentInput,
  CreatePostInput,
  GroupListQuery,
  Permission,
  UpsertGroupInput,
  type GroupCardView,
  type GroupCommentView,
  type GroupDetailView,
  type GroupPostView,
  type Paged,
} from '../../contracts';
import { CurrentUser, OptionalUser, Public, RequirePermissions } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { GroupsService } from './groups.service';

@ApiTags('Groups')
@ApiBearerAuth('access-token')
@Controller()
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Public()
  @Get('groups')
  @ApiZodQuery(GroupListQuery)
  list(@OptionalUser() user: AuthUser | null, @ZodQuery(GroupListQuery) q: GroupListQuery): Promise<Paged<GroupCardView>> {
    return this.groups.list(q, user);
  }

  @Get('me/groups')
  mine(@CurrentUser() user: AuthUser): Promise<GroupCardView[]> {
    return this.groups.mine(user);
  }

  @Public()
  @Get('groups/:idOrSlug')
  detail(@OptionalUser() user: AuthUser | null, @Param('idOrSlug') id: string): Promise<GroupDetailView> {
    return this.groups.detail(id, user);
  }

  @Post('groups/:id/join')
  @HttpCode(200)
  join(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<GroupDetailView> {
    return this.groups.join(id, user);
  }

  @Post('groups/:id/leave')
  @HttpCode(200)
  leave(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<GroupDetailView> {
    return this.groups.leave(id, user);
  }

  @Get('groups/:id/members')
  members(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.groups.members(id, user);
  }

  @Get('groups/:id/posts')
  posts(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('before') before?: string): Promise<GroupPostView[]> {
    return this.groups.posts(id, user, before);
  }

  @Post('groups/:id/posts')
  @ApiZodBody(CreatePostInput)
  createPost(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(CreatePostInput) body: CreatePostInput): Promise<GroupPostView> {
    return this.groups.createPost(id, user, body);
  }

  @Delete('group-posts/:postId')
  deletePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.groups.deletePost(postId, user);
  }

  @Get('group-posts/:postId/comments')
  comments(@CurrentUser() user: AuthUser, @Param('postId') postId: string): Promise<GroupCommentView[]> {
    return this.groups.comments(postId, user);
  }

  @Post('group-posts/:postId/comments')
  @ApiZodBody(CreateCommentInput)
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('postId') postId: string,
    @ZodBody(CreateCommentInput) body: CreateCommentInput,
  ): Promise<GroupCommentView[]> {
    return this.groups.addComment(postId, user, body);
  }
}

@ApiTags('Admin · Groups')
@Controller('admin/groups')
export class GroupsAdminController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @RequirePermissions(Permission.GROUPS_MANAGE)
  @ApiZodQuery(GroupListQuery)
  list(@ZodQuery(GroupListQuery) q: GroupListQuery) {
    return this.groups.adminList(q);
  }

  @Post()
  @RequirePermissions(Permission.GROUPS_MANAGE)
  @ApiZodBody(UpsertGroupInput)
  create(@CurrentUser() staff: AuthUser, @ZodBody(UpsertGroupInput) body: UpsertGroupInput): Promise<GroupDetailView> {
    return this.groups.create(body, staff);
  }

  @Patch(':id')
  @RequirePermissions(Permission.GROUPS_MANAGE)
  @ApiZodBody(UpsertGroupInput)
  update(@CurrentUser() staff: AuthUser, @Param('id') id: string, @ZodBody(UpsertGroupInput) body: UpsertGroupInput): Promise<GroupDetailView> {
    return this.groups.update(id, body, staff);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @RequirePermissions(Permission.GROUPS_MANAGE)
  archive(@CurrentUser() staff: AuthUser, @Param('id') id: string): Promise<GroupDetailView> {
    return this.groups.setArchived(id, true, staff);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @RequirePermissions(Permission.GROUPS_MANAGE)
  restore(@CurrentUser() staff: AuthUser, @Param('id') id: string): Promise<GroupDetailView> {
    return this.groups.setArchived(id, false, staff);
  }
}

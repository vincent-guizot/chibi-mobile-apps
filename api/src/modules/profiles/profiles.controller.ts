import { Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  AddPhotoInput,
  DiscoverQuery,
  UpdateProfileInput,
  UpdateSettingsInput,
  type DiscoverMemberView,
  type InterestView,
  type MemberView,
  type MeView,
  type Paged,
  type ProfileView,
  type SettingsView,
} from '../../contracts';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodQuery } from '../../common/http/zod';
import { ProfilesService } from './profiles.service';

@ApiTags('Profile & Members')
@ApiBearerAuth('access-token')
@Controller()
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<MeView> {
    return this.profiles.me(user);
  }

  @Patch('me/profile')
  @ApiZodBody(UpdateProfileInput)
  updateProfile(@CurrentUser() user: AuthUser, @ZodBody(UpdateProfileInput) body: UpdateProfileInput): Promise<ProfileView> {
    return this.profiles.updateProfile(user, body);
  }

  @Post('me/photos')
  @ApiZodBody(AddPhotoInput)
  addPhoto(@CurrentUser() user: AuthUser, @ZodBody(AddPhotoInput) body: AddPhotoInput): Promise<ProfileView> {
    return this.profiles.addPhoto(user, body.mediaId);
  }

  @Delete('me/photos/:id')
  removePhoto(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<ProfileView> {
    return this.profiles.removePhoto(user, id);
  }

  @Get('me/settings')
  settings(@CurrentUser() user: AuthUser): Promise<SettingsView> {
    return this.profiles.settingsView(user.id);
  }

  @Patch('me/settings')
  @ApiZodBody(UpdateSettingsInput)
  updateSettings(@CurrentUser() user: AuthUser, @ZodBody(UpdateSettingsInput) body: UpdateSettingsInput): Promise<SettingsView> {
    return this.profiles.updateSettings(user, body);
  }

  @Public()
  @Get('interests')
  interests(): Promise<InterestView[]> {
    return this.profiles.listInterests();
  }

  @Get('discover')
  @ApiZodQuery(DiscoverQuery)
  discover(@CurrentUser() user: AuthUser, @ZodQuery(DiscoverQuery) q: DiscoverQuery): Promise<Paged<DiscoverMemberView>> {
    return this.profiles.discover(user, q);
  }

  @Get('members/:id')
  member(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<MemberView> {
    return this.profiles.memberView(user, id);
  }
}

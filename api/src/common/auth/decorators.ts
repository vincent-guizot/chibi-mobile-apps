import { createParamDecorator, ExecutionContext, SetMetadata, applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse } from '@nestjs/swagger';
import type { Permission } from '../../contracts';
import type { AuthUser } from './auth-user';

export const IS_PUBLIC = 'chibi:isPublic';
export const REQUIRED_PERMISSIONS = 'chibi:permissions';

/** Endpoint tanpa login. Kalau token ada dan valid, user tetap dikenali (opsional). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Wajib punya SEMUA permission yang disebut. */
export const RequirePermissions = (...permissions: Permission[]) =>
  applyDecorators(
    SetMetadata(REQUIRED_PERMISSIONS, permissions),
    ApiBearerAuth('access-token'),
    ApiForbiddenResponse({ description: `Butuh permission: ${permissions.join(', ')}` }),
  );

/** User yang login (wajib ada di endpoint non-public). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user as AuthUser;
});

/** User yang login atau null (untuk endpoint @Public). */
export const OptionalUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser | null => {
  return (ctx.switchToHttp().getRequest().user as AuthUser | undefined) ?? null;
});

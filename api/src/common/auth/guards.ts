import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Permission } from '../../contracts';
import { RequestContext } from '../context/request-context';
import { Errors } from '../http/app-exception';
import { AuthUserLoader } from './auth-user.loader';
import { IS_PUBLIC, REQUIRED_PERMISSIONS } from './decorators';
import type { AuthUser } from './auth-user';

function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice(7).trim() || null;
}

/** Guard global: semua endpoint wajib login kecuali yang ditandai @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly loader: AuthUserLoader,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const token = bearer(req);

    if (isPublic) {
      if (token) {
        try {
          req.user = await this.loader.fromToken(token);
          RequestContext.setUser(req.user);
        } catch {
          // Token tidak valid di endpoint publik = perlakukan sebagai tamu.
        }
      }
      return true;
    }

    if (!token) throw Errors.unauthorized('Silakan login terlebih dahulu', 'AUTH_REQUIRED');
    req.user = await this.loader.fromToken(token);
    RequestContext.setUser(req.user);
    return true;
  }
}

/** Guard global: memeriksa @RequirePermissions(). */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.getType() !== 'http') return true;
    const required = this.reflector.getAllAndOverride<Permission[]>(REQUIRED_PERMISSIONS, [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) throw Errors.unauthorized();
    const missing = required.filter((p) => !user.permissions.includes(p));
    if (missing.length) throw Errors.forbidden(`Akses ditolak. Butuh izin: ${missing.join(', ')}`, 'PERMISSION_DENIED');
    return true;
  }
}

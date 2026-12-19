import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { permissionsForRoles, type RoleCode } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { Errors } from '../http/app-exception';
import type { AuthUser } from './auth-user';

export interface AccessTokenPayload {
  sub: string;
  sid: string;
}

/**
 * Memverifikasi access token lalu memuat user + role dari database.
 * Status akun dan sesi dicek di setiap request, sehingga ban/logout langsung berlaku.
 */
@Injectable()
export class AuthUserLoader {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async fromToken(token: string): Promise<AuthUser> {
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw Errors.unauthorized('Sesi Anda berakhir, silakan login kembali', 'TOKEN_INVALID');
    }
    return this.load(payload.sub, payload.sid);
  }

  async load(userId: string, sessionId: string): Promise<AuthUser> {
    const [user, session] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          status: true,
          suspendedUntil: true,
          deletedAt: true,
          profile: { select: { displayName: true } },
          roles: { select: { role: { select: { code: true } } } },
        },
      }),
      this.prisma.session.findUnique({ where: { id: sessionId }, select: { userId: true, revokedAt: true, expiresAt: true } }),
    ]);

    if (!user || user.deletedAt || user.status === 'DELETED') throw Errors.unauthorized('Akun tidak ditemukan', 'ACCOUNT_NOT_FOUND');
    if (!session || session.userId !== user.id || session.revokedAt || session.expiresAt < new Date()) {
      throw Errors.unauthorized('Sesi Anda berakhir, silakan login kembali', 'SESSION_REVOKED');
    }
    if (user.status === 'BANNED') throw Errors.forbidden('Akun Anda diblokir karena melanggar pedoman komunitas', 'ACCOUNT_BANNED');
    if (user.status === 'SUSPENDED') {
      if (user.suspendedUntil && user.suspendedUntil <= new Date()) {
        await this.prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE', suspendedUntil: null } });
      } else {
        throw Errors.forbidden('Akun Anda sedang ditangguhkan sementara', 'ACCOUNT_SUSPENDED');
      }
    }

    const roles = user.roles.map((r) => r.role.code as RoleCode);
    if (!roles.includes('USER')) roles.push('USER');
    return {
      id: user.id,
      email: user.email,
      displayName: user.profile?.displayName ?? user.email,
      roles,
      permissions: permissionsForRoles(roles),
      sessionId,
      isStaff: roles.some((r) => r !== 'USER'),
    };
  }
}

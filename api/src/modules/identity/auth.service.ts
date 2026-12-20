import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  BUSINESS_RULES,
  type AuthSession,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type RoleCode,
} from '../../contracts';
import { PrismaService, type Tx } from '../../prisma/prisma.service';
import { AppConfig } from '../../common/config/app-config.service';
import { AuditService } from '../../common/audit/audit.service';
import { MailService } from '../../common/mail/mail.service';
import { AuthUserLoader } from '../../common/auth/auth-user.loader';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { RequestContext } from '../../common/context/request-context';
import { Errors } from '../../common/http/app-exception';
import type { AuthUser } from '../../common/auth/auth-user';
import { ProfilesService } from '../profiles/profiles.service';
import { addDays, addHours, randomToken, sha256 } from '../../common/utils';

const BCRYPT_ROUNDS = 12;
/** Refresh token lama masih diterima sebentar (dua tab refresh bersamaan). */
const REFRESH_REUSE_GRACE_MS = 30_000;

export interface IssuedSession extends AuthSession {
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly loader: AuthUserLoader,
    private readonly realtime: RealtimeService,
    private readonly profiles: ProfilesService,
  ) {}

  // ---------------------------------------------------------------- register
  async register(input: RegisterInput): Promise<IssuedSession> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw Errors.conflict('EMAIL_TAKEN', 'Email sudah terdaftar. Silakan login.');
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const ip = RequestContext.get()?.ip ?? null;

    const user = await this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { code: 'USER' } });
      const u = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          profile: { create: { displayName: input.displayName, city: input.city, occupation: input.occupation } },
          settings: { create: {} },
          roles: { create: { roleId: role.id } },
          consents: {
            create: [
              { type: 'TERMS', version: BUSINESS_RULES.CONSENT_VERSION, ip },
              { type: 'PRIVACY', version: BUSINESS_RULES.CONSENT_VERSION, ip },
            ],
          },
        },
      });
      await this.audit.log(
        {
          category: 'AUTH',
          action: 'auth.register',
          summary: `${input.displayName} mendaftar akun baru`,
          entityType: 'user',
          entityId: u.id,
          actor: { id: u.id, roles: ['USER'] },
        },
        tx,
      );
      return u;
    });
    await this.sendVerification(user.id, user.email);
    return this.issueSession(user.id, 'register');
  }

  // ------------------------------------------------------------------- login
  async login(input: LoginInput): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, passwordHash: true, status: true, suspendedUntil: true, deletedAt: true, roles: { select: { role: { select: { code: true } } } } },
    });
    const ok = !!user?.passwordHash && (await bcrypt.compare(input.password, user.passwordHash));
    if (!user || !ok || user.deletedAt) {
      await this.audit.logDurable({
        category: 'AUTH',
        action: 'auth.login_failed',
        summary: `Login gagal untuk ${input.email}`,
        entityType: user ? 'user' : undefined,
        entityId: user?.id,
        actor: user ? { id: user.id, roles: user.roles.map((r) => r.role.code) } : null,
        metadata: { email: input.email, reason: user ? 'wrong_password' : 'unknown_email' },
      });
      throw Errors.unauthorized('Email atau password salah', 'INVALID_CREDENTIALS');
    }
    if (user.status === 'BANNED') throw Errors.forbidden('Akun Anda diblokir karena melanggar pedoman komunitas', 'ACCOUNT_BANNED');
    if (user.status === 'SUSPENDED' && user.suspendedUntil && user.suspendedUntil > new Date()) {
      throw Errors.forbidden('Akun Anda sedang ditangguhkan sementara', 'ACCOUNT_SUSPENDED');
    }
    return this.issueSession(user.id, 'login');
  }

  // ---------------------------------------------------------------- sessions
  private async createSessionRow(userId: string, tx: Tx | PrismaService = this.prisma) {
    const refreshToken = randomToken();
    const ctx = RequestContext.get();
    const session = await tx.session.create({
      data: {
        userId,
        refreshTokenHash: sha256(refreshToken),
        expiresAt: addDays(new Date(), this.config.get('REFRESH_TOKEN_TTL_DAYS')),
        ip: ctx?.ip ?? null,
        userAgent: ctx?.userAgent ?? null,
      },
    });
    return { session, refreshToken };
  }

  private async buildSession(userId: string, sessionId: string, refreshToken: string, refreshExpiresAt: Date): Promise<IssuedSession> {
    const authUser = await this.loader.load(userId, sessionId);
    RequestContext.setUser(authUser);
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: sessionId });
    const decoded = this.jwt.decode<{ exp: number; iat: number }>(accessToken);
    return {
      accessToken,
      expiresIn: decoded.exp - decoded.iat,
      me: await this.profiles.me(authUser),
      refreshToken,
      refreshExpiresAt,
    };
  }

  private async issueSession(userId: string, via: 'login' | 'register'): Promise<IssuedSession> {
    const { session, refreshToken } = await this.createSessionRow(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    const result = await this.buildSession(userId, session.id, refreshToken, session.expiresAt);
    if (via === 'login') {
      await this.audit.log({
        category: 'AUTH',
        action: 'auth.login',
        summary: `${result.me.profile.displayName} login`,
        entityType: 'user',
        entityId: userId,
        metadata: { sessionId: session.id },
      });
    }
    return result;
  }

  /** Rotasi refresh token. Pemakaian ulang token lama (di luar 30 detik) = indikasi pencurian → semua sesi dicabut. */
  async refresh(rawToken: string | undefined): Promise<IssuedSession> {
    if (!rawToken) throw Errors.unauthorized('Silakan login kembali', 'REFRESH_MISSING');
    const current = await this.prisma.session.findUnique({ where: { refreshTokenHash: sha256(rawToken) } });
    if (!current) throw Errors.unauthorized('Silakan login kembali', 'REFRESH_INVALID');
    const now = new Date();
    if (current.expiresAt < now) throw Errors.unauthorized('Sesi berakhir, silakan login kembali', 'REFRESH_EXPIRED');

    if (current.revokedAt) {
      const withinGrace = current.replacedById && now.getTime() - current.revokedAt.getTime() < REFRESH_REUSE_GRACE_MS;
      if (!withinGrace) {
        await this.prisma.session.updateMany({ where: { userId: current.userId, revokedAt: null }, data: { revokedAt: now } });
        this.realtime.disconnectUser(current.userId);
        await this.audit.log({
          category: 'AUTH',
          action: 'auth.refresh_reuse',
          summary: 'Refresh token lama dipakai ulang; semua sesi dicabut demi keamanan',
          entityType: 'user',
          entityId: current.userId,
          actor: { id: current.userId },
          metadata: { sessionId: current.id },
        });
        throw Errors.unauthorized('Sesi Anda dicabut demi keamanan. Silakan login kembali.', 'REFRESH_REUSED');
      }
    }

    const { session, refreshToken } = await this.prisma.$transaction(async (tx) => {
      const next = await this.createSessionRow(current.userId, tx);
      if (!current.revokedAt) {
        await tx.session.update({ where: { id: current.id }, data: { revokedAt: now, replacedById: next.session.id, lastUsedAt: now } });
      }
      return next;
    });
    this.realtime.disconnectSession(current.id);
    return this.buildSession(current.userId, session.id, refreshToken, session.expiresAt);
  }

  async logout(user: AuthUser, everywhere = false): Promise<void> {
    const now = new Date();
    if (everywhere) {
      await this.prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: now } });
      this.realtime.disconnectUser(user.id);
    } else {
      await this.prisma.session.updateMany({ where: { id: user.sessionId, revokedAt: null }, data: { revokedAt: now } });
      this.realtime.disconnectSession(user.sessionId);
    }
    await this.audit.log({
      category: 'AUTH',
      action: everywhere ? 'auth.logout_all' : 'auth.logout',
      summary: `${user.displayName} logout${everywhere ? ' dari semua perangkat' : ''}`,
      entityType: 'user',
      entityId: user.id,
    });
  }

  // ------------------------------------------------------- email & password
  private async createToken(userId: string, type: 'EMAIL_VERIFY' | 'PASSWORD_RESET', hours: number): Promise<string> {
    const raw = randomToken();
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'chibi:verification:' + userId + ':' + type}))`;
      await tx.verificationToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } });
      await tx.verificationToken.create({ data: { userId, type, tokenHash: sha256(raw), expiresAt: addHours(new Date(), hours) } });
    });
    return raw;
  }

  private async consumeToken(tx: Tx, raw: string, type: 'EMAIL_VERIFY' | 'PASSWORD_RESET'): Promise<string> {
    const now = new Date();
    const [t] = await tx.verificationToken.updateManyAndReturn({
      where: { tokenHash: sha256(raw), type, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
      select: { userId: true },
    });
    if (!t) {
      throw Errors.badRequest('TOKEN_INVALID', 'Tautan tidak valid atau sudah kedaluwarsa');
    }
    return t.userId;
  }

  async sendVerification(userId: string, email: string): Promise<boolean> {
    const token = await this.createToken(userId, 'EMAIL_VERIFY', 48);
    return this.mail.send({
      to: email,
      subject: 'Verifikasi email Chibi',
      text: `Halo! Klik tautan berikut untuk memverifikasi email Anda:\n${this.mail.webUrl(`/verify-email?token=${token}`)}\n\nTautan berlaku 48 jam.`,
    });
  }

  async resendVerification(user: AuthUser): Promise<void> {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { email: true, emailVerifiedAt: true } });
    if (u.emailVerifiedAt) throw Errors.conflict('ALREADY_VERIFIED', 'Email sudah terverifikasi');
    if (!(await this.sendVerification(user.id, u.email))) {
      throw new ServiceUnavailableException('Email belum dapat dikirim. Silakan coba lagi nanti.');
    }
  }

  async verifyEmail(token: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const userId = await this.consumeToken(tx, token, 'EMAIL_VERIFY');
      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
      await this.audit.log({ category: 'AUTH', action: 'auth.verify_email', summary: 'Email terverifikasi', entityType: 'user', entityId: userId, actor: { id: userId } }, tx);
    });
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email }, select: { id: true, status: true } });
    // Respons selalu sama agar tidak bisa dipakai menebak email terdaftar.
    if (!user || user.status === 'DELETED') return;
    const token = await this.createToken(user.id, 'PASSWORD_RESET', 2);
    await this.mail.send({
      to: email,
      subject: 'Reset password Chibi',
      text: `Klik tautan berikut untuk membuat password baru:\n${this.mail.webUrl(`/reset-password?token=${token}`)}\n\nTautan berlaku 2 jam. Abaikan email ini jika Anda tidak memintanya.`,
    });
    await this.audit.log({ category: 'AUTH', action: 'auth.password_reset_request', summary: `Permintaan reset password untuk ${email}`, entityType: 'user', entityId: user.id, actor: { id: user.id } });
  }

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const userId = await this.prisma.$transaction(async (tx) => {
      const id = await this.consumeToken(tx, input.token, 'PASSWORD_RESET');
      await tx.user.update({ where: { id }, data: { passwordHash } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.log({ category: 'AUTH', action: 'auth.password_reset', summary: 'Password direset; semua sesi dicabut', entityType: 'user', entityId: id, actor: { id } }, tx);
      return id;
    });
    this.realtime.disconnectUser(userId);
  }

  async changePassword(user: AuthUser, input: ChangePasswordInput): Promise<void> {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
    if (!u.passwordHash || !(await bcrypt.compare(input.currentPassword, u.passwordHash))) {
      throw Errors.badRequest('WRONG_PASSWORD', 'Password saat ini salah');
    }
    const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({ where: { id: user.id, passwordHash: u.passwordHash }, data: { passwordHash } });
      if (updated.count !== 1) throw Errors.badRequest('WRONG_PASSWORD', 'Password saat ini salah');
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null, NOT: { id: user.sessionId } }, data: { revokedAt: new Date() } });
      await this.audit.log({ category: 'AUTH', action: 'auth.password_change', summary: `${user.displayName} mengganti password`, entityType: 'user', entityId: user.id }, tx);
    });
    this.realtime.disconnectOtherSessions(user.id, user.sessionId);
  }

  /** Dipakai seed & backoffice. */
  static hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  static roleCodes(rows: { role: { code: string } }[]): RoleCode[] {
    return rows.map((r) => r.role.code as RoleCode);
  }
}

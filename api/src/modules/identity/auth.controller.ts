import { Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  ChangePasswordInput,
  EmailInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  TokenInput,
  type AuthSession,
} from '../../contracts';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ZodBody } from '../../common/http/zod';
import { AppConfig } from '../../common/config/app-config.service';
import { AuthService, type IssuedSession } from './auth.service';

export const REFRESH_COOKIE = 'chibi_rt';

/** Batas ketat untuk endpoint sensitif (login, register, reset). Dilonggarkan saat test. */
const STRICT = { default: { ttl: 60_000, limit: process.env.NODE_ENV === 'test' ? 10_000 : 10 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  /** Refresh token hanya dikirim lewat cookie httpOnly, tidak pernah lewat body. */
  private respond(res: Response, s: IssuedSession): AuthSession {
    res.cookie(REFRESH_COOKIE, s.refreshToken, {
      httpOnly: true,
      secure: this.config.get('COOKIE_SECURE'),
      sameSite: 'lax',
      path: '/',
      expires: s.refreshExpiresAt,
    });
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, me: s.me };
  }

  private clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure: this.config.get('COOKIE_SECURE') });
  }

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @ApiZodBody(RegisterInput)
  async register(@ZodBody(RegisterInput) body: RegisterInput, @Res({ passthrough: true }) res: Response): Promise<AuthSession> {
    return this.respond(res, await this.auth.register(body));
  }

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  @ApiZodBody(LoginInput)
  async login(@ZodBody(LoginInput) body: LoginInput, @Res({ passthrough: true }) res: Response): Promise<AuthSession> {
    return this.respond(res, await this.auth.login(body));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthSession> {
    try {
      return this.respond(res, await this.auth.refresh(req.cookies?.[REFRESH_COOKIE]));
    } catch (err) {
      this.clear(res);
      throw err;
    }
  }

  @ApiBearerAuth('access-token')
  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.auth.logout(user);
    this.clear(res);
    return { ok: true };
  }

  @ApiBearerAuth('access-token')
  @Post('logout-all')
  @HttpCode(200)
  async logoutAll(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.auth.logout(user, true);
    this.clear(res);
    return { ok: true };
  }

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @ApiZodBody(TokenInput)
  async verifyEmail(@ZodBody(TokenInput) body: TokenInput): Promise<{ ok: true }> {
    await this.auth.verifyEmail(body.token);
    return { ok: true };
  }

  @ApiBearerAuth('access-token')
  @Throttle(STRICT)
  @Post('resend-verification')
  @HttpCode(200)
  async resend(@CurrentUser() user: AuthUser): Promise<{ ok: true }> {
    await this.auth.resendVerification(user);
    return { ok: true };
  }

  @Public()
  @Throttle(STRICT)
  @Post('forgot-password')
  @HttpCode(200)
  @ApiZodBody(EmailInput)
  async forgot(@ZodBody(EmailInput) body: EmailInput): Promise<{ ok: true }> {
    await this.auth.forgotPassword(body.email);
    return { ok: true };
  }

  @Public()
  @Throttle(STRICT)
  @Post('reset-password')
  @HttpCode(200)
  @ApiZodBody(ResetPasswordInput)
  async reset(@ZodBody(ResetPasswordInput) body: ResetPasswordInput): Promise<{ ok: true }> {
    await this.auth.resetPassword(body);
    return { ok: true };
  }

  @ApiBearerAuth('access-token')
  @Post('change-password')
  @HttpCode(200)
  @ApiZodBody(ChangePasswordInput)
  async change(@CurrentUser() user: AuthUser, @ZodBody(ChangePasswordInput) body: ChangePasswordInput): Promise<{ ok: true }> {
    await this.auth.changePassword(user, body);
    return { ok: true };
  }
}

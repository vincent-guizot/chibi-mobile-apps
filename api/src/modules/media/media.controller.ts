import { Controller, Get, Param, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { BUSINESS_RULES, UploadMediaInput, type MediaPurpose, type MediaView } from '../../contracts';
import { CurrentUser, Public } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ZodBody } from '../../common/http/zod';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../common/audit/audit.service';
import { Errors } from '../../common/http/app-exception';
import { MediaService, type UploadedFile as MediaFile } from './media.service';

@ApiTags('Media')
@Controller('media')
export class MediaController {
  constructor(
    private readonly media: MediaService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'purpose'],
      properties: { file: { type: 'string', format: 'binary' }, purpose: { type: 'string' } },
    },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: BUSINESS_RULES.MAX_UPLOAD_BYTES } }))
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: MediaFile,
    @ZodBody(UploadMediaInput) body: UploadMediaInput,
  ): Promise<MediaView> {
    const m = await this.media.upload(file, body.purpose, user.id);
    return { id: m.id, url: this.media.urlFor(m, user.id), purpose: m.purpose as MediaPurpose, mimeType: m.mimeType };
  }

  /** Menyajikan file (driver lokal) atau mengalihkan ke penyedia. File privat butuh tanda tangan. */
  @Public()
  @Get(':id')
  async serve(
    @Param('id') id: string,
    @Query('exp') exp: string,
    @Query('v') viewerId: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ): Promise<void> {
    const media = await this.prisma.media.findUnique({ where: { id } });
    if (!media || media.storageKey === 'pending') throw Errors.notFound('File');

    if (media.visibility === 'PRIVATE') {
      if (!this.media.verifySignature(id, Number(exp), viewerId, sig)) {
        throw Errors.forbidden('Tautan file sudah kedaluwarsa atau tidak valid', 'MEDIA_SIGNATURE');
      }
      if (viewerId !== media.ownerId) {
        const viewer = await this.prisma.user.findUnique({
          where: { id: viewerId },
          select: { id: true, profile: { select: { displayName: true } }, roles: { select: { role: { select: { code: true } } } } },
        });
        await this.audit.logDurable({
          category: 'ADMIN',
          action: 'media.view_private',
          summary: `${viewer?.profile?.displayName ?? viewerId} membuka file privat (${media.purpose})`,
          entityType: 'media',
          entityId: media.id,
          actor: viewer ? { id: viewer.id, roles: viewer.roles.map((r) => r.role.code), isStaff: true } : null,
        });
      }
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }

    if (media.driver === 'local') {
      res.type(media.mimeType);
      res.sendFile(media.storageKey, { root: this.media.localDir });
      return;
    }
    if (media.driver === 'cloudinary') {
      res.redirect(media.visibility === 'PRIVATE' ? this.media.cloudinaryPrivateUrl(media) : media.url!);
      return;
    }
    // driver "external" (data seed): URL eksternal publik
    if (!media.url) throw Errors.notFound('File');
    res.redirect(this.media.externalUrl(media.url));
  }
}

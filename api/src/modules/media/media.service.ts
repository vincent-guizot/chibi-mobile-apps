import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { BUSINESS_RULES, type MediaPurpose } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { AppConfig } from '../../common/config/app-config.service';
import { Errors } from '../../common/http/app-exception';
import type { Media } from '../../generated/prisma/client';

const PRIVATE_PURPOSES: MediaPurpose[] = ['PAYMENT_PROOF', 'REFUND_PROOF'];
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};
const PDF_ALLOWED: MediaPurpose[] = ['PAYMENT_PROOF', 'REFUND_PROOF'];
const SIGNED_URL_TTL_SEC = 10 * 60;

export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname?: string;
}

/**
 * Penyimpanan media dengan dua driver:
 * - `local`: file di disk, disajikan oleh GET /media/:id (dev & self-host).
 * - `cloudinary`: file di Cloudinary.
 * File privat (bukti transfer) hanya bisa dibuka lewat URL bertanda tangan
 * berumur 10 menit; setiap kali staf membukanya tercatat di audit log.
 */
@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {
    if (config.get('MEDIA_DRIVER') === 'cloudinary') {
      cloudinary.config({
        cloud_name: config.get('CLOUDINARY_CLOUD_NAME'),
        api_key: config.get('CLOUDINARY_API_KEY'),
        api_secret: config.get('CLOUDINARY_API_SECRET'),
        secure: true,
      });
    }
  }

  get localDir(): string {
    return resolve(process.cwd(), this.config.get('MEDIA_LOCAL_DIR'));
  }

  async upload(file: UploadedFile | undefined, purpose: MediaPurpose, ownerId: string): Promise<Media> {
    if (!file?.buffer?.length) throw Errors.badRequest('FILE_REQUIRED', 'File wajib diunggah');
    const ext = ALLOWED_MIME[file.mimetype];
    if (!ext || (ext === 'pdf' && !PDF_ALLOWED.includes(purpose))) {
      throw Errors.badRequest('FILE_TYPE', 'Format file harus JPG, PNG, atau WEBP');
    }
    if (file.size > BUSINESS_RULES.MAX_UPLOAD_BYTES) {
      throw Errors.badRequest('FILE_TOO_LARGE', 'Ukuran file maksimal 5 MB');
    }
    const visibility = PRIVATE_PURPOSES.includes(purpose) ? 'PRIVATE' : 'PUBLIC';
    const driver = this.config.get('MEDIA_DRIVER');

    const media = await this.prisma.media.create({
      data: { ownerId, purpose, driver, storageKey: 'pending', mimeType: file.mimetype, sizeBytes: file.size, visibility },
    });

    let storageKey: string;
    let url: string | null = null;
    if (driver === 'local') {
      const folder = new Date().toISOString().slice(0, 7);
      storageKey = `${folder}/${media.id}.${ext}`;
      await mkdir(join(this.localDir, folder), { recursive: true });
      await writeFile(join(this.localDir, storageKey), file.buffer);
      if (visibility === 'PUBLIC') url = `${this.config.get('PUBLIC_API_URL')}/media/${media.id}`;
    } else {
      const result = await new Promise<{ public_id: string; secure_url: string }>((ok, fail) => {
        cloudinary.uploader
          .upload_stream(
            {
              folder: `${this.config.get('CLOUDINARY_FOLDER')}/${purpose.toLowerCase()}`,
              public_id: media.id,
              type: visibility === 'PRIVATE' ? 'private' : 'upload',
              resource_type: ext === 'pdf' ? 'raw' : 'image',
            },
            (err, res) => (err || !res ? fail(err ?? new Error('Upload gagal')) : ok(res)),
          )
          .end(file.buffer);
      });
      storageKey = result.public_id;
      if (visibility === 'PUBLIC') url = result.secure_url;
    }

    return this.prisma.media.update({ where: { id: media.id }, data: { storageKey, url } });
  }

  /** Pastikan media milik user dan tujuan penggunaannya sesuai. */
  async assertOwned(mediaId: string, ownerId: string, purposes: MediaPurpose[]): Promise<Media> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.ownerId !== ownerId || !purposes.includes(media.purpose as MediaPurpose)) {
      throw Errors.badRequest('MEDIA_INVALID', 'File tidak valid atau bukan milik Anda');
    }
    return media;
  }

  /** URL publik, atau URL bertanda tangan untuk file privat. */
  urlFor(media: Pick<Media, 'id' | 'url' | 'visibility'>, viewerId: string): string {
    if (media.visibility === 'PUBLIC' && media.url) return media.url;
    const exp = Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_SEC;
    const sig = this.sign(media.id, exp, viewerId);
    return `${this.config.get('PUBLIC_API_URL')}/media/${media.id}?exp=${exp}&v=${viewerId}&sig=${sig}`;
  }

  verifySignature(mediaId: string, exp: number, viewerId: string, sig: string): boolean {
    if (!exp || exp < Math.floor(Date.now() / 1000)) return false;
    const expected = Buffer.from(this.sign(mediaId, exp, viewerId));
    const given = Buffer.from(sig ?? '');
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  cloudinaryPrivateUrl(media: Media): string {
    const format = media.mimeType === 'application/pdf' ? 'pdf' : media.mimeType.split('/')[1];
    return cloudinary.utils.private_download_url(media.storageKey, format, { expires_at: Math.floor(Date.now() / 1000) + 60 });
  }

  private sign(mediaId: string, exp: number, viewerId: string): string {
    return createHmac('sha256', this.config.get('JWT_ACCESS_SECRET')).update(`media:${mediaId}:${exp}:${viewerId}`).digest('base64url');
  }
}

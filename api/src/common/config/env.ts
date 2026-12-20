import { z } from 'zod';

/**
 * Validasi environment saat start. Aplikasi menolak start kalau nilai wajib
 * kosong atau tidak valid, supaya tidak ada "default secret" diam-diam.
 */
const bool = z
  .enum(['true', 'false', '1', '0'])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(3100),
    HOST: z.string().trim().min(1).optional(),
    CORS_ORIGINS: z.string().default('http://localhost:3105'),
    PUBLIC_API_URL: z.url().default('http://localhost:3100'),
    APP_WEB_URL: z.url().default('http://localhost:3105'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi'),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET minimal 32 karakter'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    COOKIE_SECURE: bool,

    MEDIA_DRIVER: z.enum(['local', 'cloudinary']).default('local'),
    MEDIA_LOCAL_DIR: z.string().default('uploads'),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    CLOUDINARY_FOLDER: z.string().default('chibi'),

    MAIL_DRIVER: z.enum(['log', 'smtp']).default('log'),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().trim().optional(),

    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    VAPID_SUBJECT: z.string().default('mailto:tech@chibi.id'),

    JOBS_ENABLED: bool.default(true),
  })
  .superRefine((env, ctx) => {
    if (env.MAIL_DRIVER === 'smtp') {
      for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} wajib saat MAIL_DRIVER=smtp` });
      }
      if (!z.email().safeParse(env.MAIL_FROM).success) {
        ctx.addIssue({ code: 'custom', path: ['MAIL_FROM'], message: 'Isi MAIL_FROM dengan alamat email pengirim' });
      }
    } else if (env.NODE_ENV === 'production') {
      ctx.addIssue({ code: 'custom', path: ['MAIL_DRIVER'], message: 'Gunakan smtp agar tautan privat tidak dicetak ke log produksi' });
    }
    if (env.MEDIA_DRIVER === 'cloudinary') {
      for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `${key} wajib saat MEDIA_DRIVER=cloudinary` });
      }
    }
    if (env.NODE_ENV === 'production' && !env.COOKIE_SECURE) {
      ctx.addIssue({ code: 'custom', path: ['COOKIE_SECURE'], message: 'COOKIE_SECURE harus true di production' });
    }
    if (env.NODE_ENV === 'production') {
      for (const key of ['PUBLIC_API_URL', 'APP_WEB_URL'] as const) {
        if (!URL.canParse(env[key])) continue;
        const url = new URL(env[key]);
        if (url.protocol !== 'https:' || url.username || url.password) {
          ctx.addIssue({ code: 'custom', path: [key], message: `${key} harus berupa URL HTTPS publik` });
        }
      }
      const origins = env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean);
      if (!origins.length || origins.some((origin) => {
        try {
          const url = new URL(origin);
          return url.protocol !== 'https:' || url.origin !== origin;
        } catch {
          return true;
        }
      })) {
        ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'Gunakan origin HTTPS yang tepat untuk frontend production' });
      }
      if (env.JWT_ACCESS_SECRET === 'chibi-super-secret-jwt-key-development-2026') {
        ctx.addIssue({ code: 'custom', path: ['JWT_ACCESS_SECRET'], message: 'Ganti secret development dengan secret production yang unik' });
      }
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Konfigurasi environment tidak valid:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

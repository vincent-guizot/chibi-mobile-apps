import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { AppConfig } from '../config/app-config.service';
import { validateEnv } from '../config/env';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const smtp = {
  DATABASE_URL: 'postgresql://localhost/chibi_test',
  JWT_ACCESS_SECRET: 'x'.repeat(48),
  MAIL_DRIVER: 'smtp',
  SMTP_HOST: 'mail.example.org',
  SMTP_USER: 'test',
  SMTP_PASSWORD: 'test-password',
  MAIL_FROM: 'chibi@example.org',
};

describe('Email Chibi', () => {
  it('menolak pengaturan SMTP tidak lengkap dan log email produksi', () => {
    expect(() => validateEnv({ ...smtp, SMTP_PASSWORD: '' })).toThrow(/SMTP_PASSWORD/);
    expect(() => validateEnv({ ...smtp, MAIL_DRIVER: 'log', NODE_ENV: 'production', COOKIE_SECURE: 'true' })).toThrow(/MAIL_DRIVER/);
  });

  it.each([[465, true], [587, false]] as const)('mengirim via TLS pada port %i tanpa menyimpan isi email', async (port, secure) => {
    const sendMail = jest.fn().mockResolvedValue({});
    (createTransport as jest.Mock).mockReturnValue({ sendMail });
    const service = new MailService(new AppConfig(new ConfigService(validateEnv({ ...smtp, SMTP_PORT: port }))));
    const message = { to: 'member@example.org', subject: 'Verifikasi', text: 'Tautan privat' };
    expect(await service.send(message)).toBe(true);
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ port, secure, requireTLS: true }));
    expect(sendMail).toHaveBeenCalledWith({ ...message, from: smtp.MAIL_FROM });
    expect(service.outbox).toHaveLength(0);
  });
});

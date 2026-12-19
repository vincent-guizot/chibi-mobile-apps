import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { AppConfig } from '../config/app-config.service';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly transport?: Transporter;
  readonly outbox: MailMessage[] = [];

  constructor(private readonly config: AppConfig) {
    if (config.get('MAIL_DRIVER') === 'smtp') {
      const port = config.get('SMTP_PORT');
      this.transport = createTransport({
        host: config.get('SMTP_HOST'),
        port,
        secure: port === 465,
        requireTLS: true,
        auth: { user: config.get('SMTP_USER'), pass: config.get('SMTP_PASSWORD') },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
    }
  }

  async send(msg: MailMessage): Promise<boolean> {
    if (this.transport) {
      try {
        await this.transport.sendMail({ from: this.config.get('MAIL_FROM'), ...msg });
      } catch (err) {
        this.logger.error(`Pengiriman SMTP gagal (${(err as NodeJS.ErrnoException)?.code ?? 'SMTP_ERROR'})`);
        return false;
      }
    } else if (this.config.isTest) {
      this.outbox.push(msg);
      if (this.outbox.length > 50) this.outbox.shift();
    } else {
      this.logger.log(`\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n`);
    }
    return true;
  }

  webUrl(path: string): string {
    return `${this.config.get('APP_WEB_URL')}${path}`;
  }
}

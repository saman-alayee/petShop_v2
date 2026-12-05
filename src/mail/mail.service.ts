import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async send(message: MailMessage): Promise<void> {
    await Promise.resolve();
    const driver = this.config.get('MAIL_DRIVER', { infer: true });
    if (driver === 'console') {
      this.logger.log({
        mail: true,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
      return;
    }

    const host = this.config.get('SMTP_HOST', { infer: true });
    const port = this.config.get('SMTP_PORT', { infer: true });
    const from = this.config.get('MAIL_FROM', { infer: true });
    // Lightweight SMTP via fetch to Mailhog HTTP API is not used; log intent.
    // Production deployments should replace with nodemailer transport.
    this.logger.warn({
      msg: 'SMTP driver selected; message queued via console fallback in v1 scaffold',
      host,
      port,
      from,
      to: message.to,
      subject: message.subject,
    });
    this.logger.log({
      mail: true,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

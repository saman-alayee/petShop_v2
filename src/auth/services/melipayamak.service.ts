import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.schema';

@Injectable()
export class MelipayamakService {
  private readonly logger = new Logger(MelipayamakService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  getSettings() {
    const apiKey = this.config.get('MELIPAYAMAK_API_KEY', { infer: true });
    const bodyId = this.config.get('MELIPAYAMAK_OTP_BODY_ID', { infer: true });
    if (!apiKey || !bodyId) {
      throw new ServiceUnavailableException('SMS sign-in is unavailable.');
    }
    return { apiKey, bodyId };
  }

  async sendCode(to: string, code: string): Promise<void> {
    const { apiKey, bodyId } = this.getSettings();
    const username = this.config.get('MELIPAYAMAK_USERNAME', { infer: true });
    const url = username
      ? 'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber'
      : `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(apiKey)}`;
    const body = username
      ? new URLSearchParams({
          username,
          password: apiKey,
          text: code,
          to,
          bodyId: String(bodyId),
        })
      : JSON.stringify({ bodyId, to, args: [code] });

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': username
            ? 'application/x-www-form-urlencoded'
            : 'application/json',
        },
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) {
        const result = (await response.json()) as {
          recId?: string | number;
          Value?: string | number;
        } | null;
        const record = String(username ? result?.Value : result?.recId);
        const recordPattern = username ? /^[1-9]\d{15,}$/ : /^[1-9]\d*$/;
        if (recordPattern.test(record)) {
          return;
        }
        if (username && /^-?\d{1,3}$/.test(record)) {
          this.logger.warn(`SMS panel rejected a request (code ${record}).`);
        }
      }
      this.logger.warn(
        `SMS provider rejected a request (HTTP ${response.status}).`,
      );
    } catch {
      this.logger.warn('SMS provider request failed.');
    }
    throw new ServiceUnavailableException('SMS sign-in is unavailable.');
  }
}

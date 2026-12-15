import { createHmac, randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountStatus, type User } from '@prisma/client';
import { type Env } from '../../config/env.schema';
import { verifyPassword } from '../../common/crypto/password';
import {
  conflict,
  rateLimited,
  unauthenticated,
} from '../../common/problems/problem';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AuthService } from './auth.service';
import { MelipayamakService } from './melipayamak.service';

const CODE_TTL_SECONDS = 300;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;

const CONSUME_CODE = `
  local value = redis.call('GET', KEYS[1])
  if not value then return 0 end
  local digest, remaining = string.match(value, '^([a-f0-9]+):(%d+)$')
  if digest == ARGV[1] then
    redis.call('DEL', KEYS[1])
    return 1
  end
  local ttl = redis.call('PTTL', KEYS[1])
  if not remaining or tonumber(remaining) <= 1 or ttl <= 0 then
    redis.call('DEL', KEYS[1])
  else
    redis.call('SET', KEYS[1], digest .. ':' .. (tonumber(remaining) - 1), 'PX', ttl)
  end
  return 0
`;

type Purpose = 'login' | 'link';

@Injectable()
export class PhoneAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly auth: AuthService,
    private readonly sms: MelipayamakService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async requestSignIn(phoneNumber: string) {
    await this.claimSendSlot(phoneNumber);
    const user = await this.findByPhone(phoneNumber);
    if (user?.status === AccountStatus.active) {
      await this.sendCode('login', user, phoneNumber);
    }
    return { accepted: true } as const;
  }

  async verifySignIn(
    phoneNumber: string,
    code: string,
    meta?: { ip?: string; requestId?: string },
  ) {
    const user = await this.findByPhone(phoneNumber);
    if (!user || user.status !== AccountStatus.active) {
      throw unauthenticated();
    }
    await this.consumeCode('login', user, phoneNumber, code);
    return this.auth.issueSignInSession(user, meta);
  }

  async requestLink(userId: string, phoneNumber: string, password: string) {
    const user = await this.findActiveUser(userId);
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw unauthenticated();
    }
    const owner = await this.prisma.user.findUnique({
      where: { phoneNumber },
      select: { id: true },
    });
    if (owner && owner.id !== userId) {
      throw conflict('This phone number is already linked.');
    }
    await this.claimSendSlot(phoneNumber);
    await this.sendCode('link', user, phoneNumber);
    return { accepted: true } as const;
  }

  async verifyLink(userId: string, phoneNumber: string, code: string) {
    const user = await this.findActiveUser(userId);
    await this.consumeCode('link', user, phoneNumber, code);
    const updated = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        deletedAt: null,
        status: AccountStatus.active,
        passwordHash: user.passwordHash,
        phoneNumber: user.phoneNumber,
      },
      data: { phoneNumber },
    });
    if (updated.count !== 1) {
      throw conflict('The account changed. Request a new code.');
    }
    return { phoneNumber };
  }

  private findByPhone(phoneNumber: string) {
    return this.prisma.user.findFirst({
      where: { phoneNumber, deletedAt: null },
    });
  }

  private async findActiveUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: AccountStatus.active },
    });
    if (!user) {
      throw unauthenticated();
    }
    return user;
  }

  private async claimSendSlot(phoneNumber: string) {
    this.sms.getSettings();
    const result = await this.redis.client.set(
      `auth:sms:resend:${this.digest(phoneNumber)}`,
      '1',
      'EX',
      RESEND_SECONDS,
      'NX',
    );
    if (!result) {
      throw rateLimited(RESEND_SECONDS);
    }
  }

  private async sendCode(purpose: Purpose, user: User, phoneNumber: string) {
    const key = this.challengeKey(purpose, user.id, phoneNumber);
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await this.sms.sendCode(phoneNumber, code);
    await this.redis.client.set(
      key,
      `${this.codeDigest(key, user, code)}:${MAX_ATTEMPTS}`,
      'EX',
      CODE_TTL_SECONDS,
    );
  }

  private async consumeCode(
    purpose: Purpose,
    user: User,
    phoneNumber: string,
    code: string,
  ) {
    const key = this.challengeKey(purpose, user.id, phoneNumber);
    const result = await this.redis.client.eval(
      CONSUME_CODE,
      1,
      key,
      this.codeDigest(key, user, code),
    );
    if (result !== 1) {
      throw unauthenticated();
    }
  }

  private challengeKey(purpose: Purpose, userId: string, phoneNumber: string) {
    return `auth:sms:code:${this.digest(purpose, userId, phoneNumber)}`;
  }

  private codeDigest(key: string, user: User, code: string) {
    return this.digest(key, user.passwordHash, user.phoneNumber, code);
  }

  private digest(...values: Array<string | null>) {
    const secret = this.config.get('JWT_SECRET', { infer: true });
    return createHmac('sha256', secret)
      .update(JSON.stringify(values))
      .digest('hex');
  }
}

import { createHmac, randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountStatus, type User } from '@prisma/client';
import { type Env } from '../../config/env.schema';
import {
  hashPassword,
  validatePasswordPolicy,
  verifyPassword,
} from '../../common/crypto/password';
import { randomToken } from '../../common/crypto/tokens';
import { AuditService } from '../../audit/audit.service';
import {
  conflict,
  rateLimited,
  unauthenticated,
  validation,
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
  local digest, remaining, extra = string.match(value, '^([a-f0-9]+):(%d+)(.*)$')
  if digest == ARGV[1] then
    redis.call('DEL', KEYS[1])
    if extra ~= '' then return string.sub(extra, 2) end
    return 1
  end
  local ttl = redis.call('PTTL', KEYS[1])
  if not remaining or tonumber(remaining) <= 1 or ttl <= 0 then
    redis.call('DEL', KEYS[1])
  else
    redis.call('SET', KEYS[1], digest .. ':' .. (tonumber(remaining) - 1) .. extra, 'PX', ttl)
  end
  return 0
`;

type Purpose = 'login' | 'link' | 'signup';

@Injectable()
export class PhoneAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly auth: AuthService,
    private readonly sms: MelipayamakService,
    private readonly config: ConfigService<Env, true>,
    private readonly audit: AuditService,
  ) {}

  async requestSignUp(phoneNumber: string, password: string) {
    const minLength = this.config.get('PASSWORD_MIN_LENGTH', { infer: true });
    const errors = validatePasswordPolicy(password, { minLength });
    if (errors.length) {
      throw validation(errors);
    }
    const existing = await this.prisma.user.findUnique({
      where: { phoneNumber },
      select: { id: true },
    });
    if (existing) {
      throw conflict('This phone number is already registered.');
    }
    await this.claimSendSlot(phoneNumber);
    const passwordHash = await hashPassword(password);
    const registrationToken = randomToken(32);
    await this.sendCode(
      this.challengeKey('signup', '', phoneNumber),
      phoneNumber,
      [registrationToken],
      passwordHash,
    );
    return { accepted: true, registrationToken } as const;
  }

  async verifySignUp(
    phoneNumber: string,
    code: string,
    registrationToken: string,
    meta?: { ip?: string; requestId?: string },
  ) {
    const passwordHash = await this.consumeCode(
      this.challengeKey('signup', '', phoneNumber),
      code,
      [registrationToken],
    );
    if (typeof passwordHash !== 'string') {
      throw unauthenticated();
    }
    const user = await this.prisma.user.create({
      data: { phoneNumber, passwordHash },
    });
    await this.audit.record({
      action: 'auth.register',
      actorUserId: user.id,
      entityType: 'user',
      entityId: user.id,
      ...meta,
    });
    return this.auth.issueSignInSession(user, meta);
  }

  async signInWithPassword(
    phoneNumber: string,
    password: string,
    meta?: { ip?: string; requestId?: string },
  ) {
    const user = await this.findByPhone(phoneNumber);
    return this.auth.signInWithPassword(user, password, meta);
  }

  async requestSignIn(phoneNumber: string) {
    await this.claimSendSlot(phoneNumber);
    const user = await this.findByPhone(phoneNumber);
    if (user?.status === AccountStatus.active) {
      await this.sendCode(
        this.challengeKey('login', user.id, phoneNumber),
        phoneNumber,
        [user.passwordHash, user.phoneNumber],
      );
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
    await this.consumeCode(
      this.challengeKey('login', user.id, phoneNumber),
      code,
      [user.passwordHash, user.phoneNumber],
    );
    return this.auth.issueSignInSession(user, meta);
  }

  async requestLink(userId: string, phoneNumber: string, password: string) {
    const user = await this.findActiveUser(userId);
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw unauthenticated();
    }
    if (user.phoneNumber) {
      throw conflict('This account already has a verified phone number.');
    }
    const owner = await this.prisma.user.findUnique({
      where: { phoneNumber },
      select: { id: true },
    });
    if (owner && owner.id !== userId) {
      throw conflict('This phone number is already linked.');
    }
    await this.claimSendSlot(phoneNumber);
    await this.sendCode(
      this.challengeKey('link', user.id, phoneNumber),
      phoneNumber,
      [user.passwordHash, user.phoneNumber],
    );
    return { accepted: true } as const;
  }

  async verifyLink(userId: string, phoneNumber: string, code: string) {
    const user = await this.findActiveUser(userId);
    if (user.phoneNumber) {
      throw conflict('This account already has a verified phone number.');
    }
    await this.consumeCode(
      this.challengeKey('link', user.id, phoneNumber),
      code,
      [user.passwordHash, user.phoneNumber],
    );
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

  private async sendCode(
    key: string,
    phoneNumber: string,
    proof: Array<string | null>,
    payload?: string,
  ) {
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await this.sms.sendCode(phoneNumber, code);
    await this.redis.client.set(
      key,
      `${this.digest(key, ...proof, code)}:${MAX_ATTEMPTS}${payload ? `:${payload}` : ''}`,
      'EX',
      CODE_TTL_SECONDS,
    );
  }

  private async consumeCode(
    key: string,
    code: string,
    proof: Array<string | null>,
  ) {
    const result = await this.redis.client.eval(
      CONSUME_CODE,
      1,
      key,
      this.digest(key, ...proof, code),
    );
    if (result !== 1 && typeof result !== 'string') {
      throw unauthenticated();
    }
    return result;
  }

  private challengeKey(purpose: Purpose, userId: string, phoneNumber: string) {
    return `auth:sms:code:${this.digest(purpose, userId, phoneNumber)}`;
  }

  private digest(...values: Array<string | null>) {
    const secret = this.config.get('JWT_SECRET', { infer: true });
    return createHmac('sha256', secret)
      .update(JSON.stringify(values))
      .digest('hex');
  }
}

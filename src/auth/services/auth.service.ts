import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccountStatus, type User } from '@prisma/client';
import type { Env } from '../../config/env.schema';
import {
  forbidden,
  unauthenticated,
  validation,
} from '../../common/problems/problem';
import {
  dummyPasswordVerify,
  hashPassword,
  validatePasswordPolicy,
  verifyPassword,
} from '../../common/crypto/password';
import { randomToken, sha256 } from '../../common/crypto/tokens';
import {
  intersectWithRoleCeiling,
  PROVIDER_ROLES,
  type Permission,
} from '../../common/permissions/catalog';
import { omitNullish, toIso } from '../../common/utils/omit-nullish';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { AuditService } from '../../audit/audit.service';
import { MailService } from '../../mail/mail.service';
import type {
  CredentialInput,
  RecoveryInput,
  RefreshInput,
  ProfileInput,
  ResetInput,
  Role,
  TokenInput,
} from '../dto/auth.schemas';
import { TokenService } from './token.service';

export interface AuthSessionDto {
  userId: string;
  role: Role;
  providerId?: string;
  status: 'active' | 'suspended';
  expiresAt: string;
  permissions?: Permission[];
}

export interface SignInResponseDto extends AuthSessionDto {
  status: 'active';
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface TokenEnvelopeDto {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  session?: AuthSessionDto;
}

export interface CurrentUserDto {
  userId: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  firstName?: string;
  lastName?: string;
  address?: string;
  role: Role;
  providerId?: string;
  status: 'active' | 'suspended';
  expiresAt: string;
  emailVerified?: boolean;
}

export interface EffectivePermissionsDto {
  role: Role;
  permissions: Permission[];
  updatedAt: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private sessionShape(
    userId: string,
    role: Role,
    providerId: string | null | undefined,
    status: 'active' | 'suspended',
    expiresAt: Date,
  ): AuthSessionDto {
    return omitNullish({
      userId,
      role,
      providerId: PROVIDER_ROLES.has(role)
        ? (providerId ?? undefined)
        : undefined,
      status,
      expiresAt: toIso(expiresAt),
    }) as AuthSessionDto;
  }

  async signIn(
    input: CredentialInput,
    meta?: { ip?: string; requestId?: string },
  ): Promise<SignInResponseDto> {
    const identifier = input.identifier.trim();
    const emailNormalized = this.normalizeEmail(identifier);
    const user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        phoneNumber: null,
        OR: [{ emailNormalized }, { email: identifier }],
      },
    });

    return this.signInWithPassword(user, input.password, meta);
  }

  async signInWithPassword(
    user: User | null,
    password: string,
    meta?: { ip?: string; requestId?: string },
  ): Promise<SignInResponseDto> {
    if (!user) {
      await dummyPasswordVerify();
      throw unauthenticated();
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      throw unauthenticated();
    }

    return this.issueSignInSession(user, meta);
  }

  private assertSignInAllowed(user: User): void {
    if (user.status === AccountStatus.suspended) {
      throw forbidden('Account is suspended.');
    }

    const requireVerify = this.config.get('EMAIL_VERIFICATION_REQUIRED', {
      infer: true,
    });
    if (requireVerify && !user.phoneNumber && !user.emailVerifiedAt) {
      throw forbidden('Email verification required.');
    }

    if (PROVIDER_ROLES.has(user.role) && !user.providerId) {
      throw forbidden('Provider account is misconfigured.');
    }
  }

  async issueSignInSession(
    user: User,
    meta?: { ip?: string; requestId?: string },
  ): Promise<SignInResponseDto> {
    this.assertSignInAllowed(user);
    const now = new Date();
    const loginAt = now;
    const absoluteExpiresAt = this.tokens.computeAbsoluteExpiresAt(loginAt);
    const identity = {
      userId: user.id,
      role: user.role,
      ...(user.providerId ? { providerId: user.providerId } : {}),
    };

    const family = await this.prisma.tokenFamily.create({
      data: {
        userId: user.id,
        role: user.role,
        providerId: user.providerId,
        loginAt,
        absoluteExpiresAt,
      },
    });

    const access = await this.tokens.issueAccessToken(
      identity,
      family.id,
      loginAt,
      absoluteExpiresAt,
      now,
    );
    const refresh = this.tokens.issueRefreshToken(now, absoluteExpiresAt);

    await this.prisma.$transaction([
      this.prisma.accessToken.create({
        data: {
          familyId: family.id,
          jti: access.jti,
          expiresAt: access.expiresAt,
        },
      }),
      this.prisma.refreshToken.create({
        data: {
          familyId: family.id,
          tokenHash: refresh.hash,
          expiresAt: refresh.expiresAt,
        },
      }),
    ]);

    const expiresAt = this.tokens.computeSessionExpiresAt(
      loginAt,
      access.expiresAt,
    );

    await this.audit.record({
      action: 'auth.sign_in',
      actorUserId: user.id,
      entityType: 'token_family',
      entityId: family.id,
      ip: meta?.ip,
      requestId: meta?.requestId,
    });

    const session = this.sessionShape(
      user.id,
      user.role,
      user.providerId,
      'active',
      expiresAt,
    );

    return {
      ...session,
      status: 'active',
      accessToken: access.token,
      accessTokenExpiresAt: toIso(access.expiresAt),
      refreshToken: refresh.token,
      refreshTokenExpiresAt: toIso(refresh.expiresAt),
    };
  }

  async signOut(authorizationHeader?: string): Promise<void> {
    const token = this.extractBearer(authorizationHeader);
    if (!token) {
      throw unauthenticated();
    }

    let claims;
    try {
      claims = await this.tokens.verifyAccessToken(token);
    } catch {
      claims = this.tokens.decodeAccessTokenUnsafe(token);
      if (!claims) {
        throw unauthenticated();
      }
    }

    await this.prisma.tokenFamily.updateMany({
      where: { id: claims.familyId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: 'sign_out' },
    });

    await this.audit.record({
      action: 'auth.sign_out',
      actorUserId: claims.userId,
      entityType: 'token_family',
      entityId: claims.familyId,
    });
  }

  async getSession(authorizationHeader?: string): Promise<AuthSessionDto> {
    const ctx = await this.requireLiveSession(authorizationHeader);
    return this.sessionShape(
      ctx.user.id,
      ctx.user.role,
      ctx.user.providerId,
      ctx.user.status,
      ctx.expiresAt,
    );
  }

  async getMe(authorizationHeader?: string): Promise<CurrentUserDto> {
    const { user, expiresAt } =
      await this.requireLiveSession(authorizationHeader);
    return this.profileShape(user, expiresAt);
  }

  async updateProfile(input: ProfileInput, authorizationHeader?: string) {
    const { user, expiresAt } =
      await this.requireLiveSession(authorizationHeader);
    const updatesName =
      input.firstName !== undefined || input.lastName !== undefined;
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        name: updatesName
          ? [
              input.firstName === undefined ? user.firstName : input.firstName,
              input.lastName === undefined ? user.lastName : input.lastName,
            ]
              .filter(Boolean)
              .join(' ')
          : undefined,
        profileEmail: input.email,
        address: input.address,
      },
    });
    return this.profileShape(updated, expiresAt);
  }

  private profileShape(user: User, expiresAt: Date): CurrentUserDto {
    const email = user.profileEmail ?? user.email;
    const requireVerify = this.config.get('EMAIL_VERIFICATION_REQUIRED', {
      infer: true,
    });
    return omitNullish({
      userId: user.id,
      name: user.name || undefined,
      email,
      phoneNumber: user.phoneNumber,
      firstName: user.firstName,
      lastName: user.lastName,
      address: user.address,
      role: user.role,
      providerId: PROVIDER_ROLES.has(user.role) ? user.providerId : undefined,
      status: user.status,
      expiresAt: toIso(expiresAt),
      emailVerified:
        requireVerify && email
          ? Boolean(user.emailVerifiedAt && email === user.email)
          : undefined,
    }) as CurrentUserDto;
  }

  async getPermissions(
    authorizationHeader?: string,
  ): Promise<EffectivePermissionsDto> {
    const ctx = await this.requireLiveSession(authorizationHeader);
    const grants = await this.prisma.userPermission.findMany({
      where: { userId: ctx.user.id },
      select: { permission: true },
    });
    const permissions = intersectWithRoleCeiling(
      ctx.user.role,
      grants.map((g) => g.permission),
    );
    return {
      role: ctx.user.role,
      permissions,
      updatedAt: toIso(new Date()),
    };
  }

  async refresh(input: RefreshInput): Promise<TokenEnvelopeDto> {
    const hash = this.tokens.hashRefreshToken(input.refreshToken);
    const lockKey = `auth:refresh:${hash}`;
    const lock = await this.redis.acquireLock(lockKey, 5_000);
    if (!lock) {
      throw unauthenticated();
    }

    try {
      const existing = await this.prisma.refreshToken.findUnique({
        where: { tokenHash: hash },
        include: { family: true },
      });

      if (!existing) {
        throw unauthenticated();
      }

      if (existing.consumedAt) {
        await this.prisma.tokenFamily.update({
          where: { id: existing.familyId },
          data: { revokedAt: new Date(), revokeReason: 'refresh_replay' },
        });
        await this.audit.record({
          action: 'auth.refresh_replay',
          actorUserId: existing.family.userId,
          entityType: 'token_family',
          entityId: existing.familyId,
        });
        throw unauthenticated();
      }

      if (existing.family.revokedAt || existing.expiresAt <= new Date()) {
        throw unauthenticated();
      }

      if (existing.family.absoluteExpiresAt <= new Date()) {
        throw unauthenticated();
      }

      const user = await this.prisma.user.findFirst({
        where: { id: existing.family.userId, deletedAt: null },
      });
      if (!user || user.status !== AccountStatus.active) {
        throw forbidden();
      }

      if (
        user.role !== existing.family.role ||
        (user.providerId ?? null) !== (existing.family.providerId ?? null)
      ) {
        throw unauthenticated();
      }

      const now = new Date();
      const identity = {
        userId: user.id,
        role: user.role,
        ...(user.providerId ? { providerId: user.providerId } : {}),
      };

      const access = await this.tokens.issueAccessToken(
        identity,
        existing.familyId,
        existing.family.loginAt,
        existing.family.absoluteExpiresAt,
        now,
      );
      const refresh = this.tokens.issueRefreshToken(
        now,
        existing.family.absoluteExpiresAt,
      );

      await this.prisma.$transaction([
        this.prisma.refreshToken.update({
          where: { id: existing.id },
          data: { consumedAt: now },
        }),
        this.prisma.refreshToken.create({
          data: {
            familyId: existing.familyId,
            tokenHash: refresh.hash,
            expiresAt: refresh.expiresAt,
          },
        }),
        this.prisma.accessToken.create({
          data: {
            familyId: existing.familyId,
            jti: access.jti,
            expiresAt: access.expiresAt,
          },
        }),
      ]);

      const expiresAt = this.tokens.computeSessionExpiresAt(
        existing.family.loginAt,
        access.expiresAt,
      );

      return {
        accessToken: access.token,
        accessTokenExpiresAt: toIso(access.expiresAt),
        refreshToken: refresh.token,
        refreshTokenExpiresAt: toIso(refresh.expiresAt),
        session: this.sessionShape(
          user.id,
          user.role,
          user.providerId,
          'active',
          expiresAt,
        ),
      };
    } finally {
      await this.redis.releaseLock(lockKey, lock);
    }
  }

  async recovery(input: RecoveryInput): Promise<{ accepted: true }> {
    const identifier = input.identifier.trim();
    const emailNormalized = this.normalizeEmail(identifier);
    const user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ emailNormalized }, { email: identifier }],
      },
    });

    // Uniform timing/shape regardless of existence.
    if (user?.email) {
      await this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      const raw = randomToken(32);
      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(raw),
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      await this.mail.send({
        to: user.email,
        subject: 'Password reset',
        text: `Your password reset token is single-use and expires in 15 minutes.\n\nToken: ${raw}\n`,
      });
      await this.audit.record({
        action: 'auth.recovery_requested',
        actorUserId: user.id,
        entityType: 'user',
        entityId: user.id,
      });
    } else {
      await dummyPasswordVerify();
    }

    return { accepted: true };
  }

  async reset(input: ResetInput): Promise<{ accepted: boolean }> {
    const minLength = this.config.get('PASSWORD_MIN_LENGTH', { infer: true });
    const policyErrors = validatePasswordPolicy(input.password, { minLength });
    if (policyErrors.length) {
      throw validation(policyErrors);
    }

    const tokenHash = sha256(input.token);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });
    if (!record || record.consumedAt || record.expiresAt <= new Date()) {
      throw unauthenticated();
    }

    const passwordHash = await hashPassword(input.password);
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.tokenFamily.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'password_reset' },
      }),
    ]);

    await this.audit.record({
      action: 'auth.password_reset',
      actorUserId: record.userId,
      entityType: 'user',
      entityId: record.userId,
    });

    return { accepted: true };
  }

  async verify(input: TokenInput): Promise<{ accepted: boolean }> {
    const tokenHash = sha256(input.token);
    const record = await this.prisma.emailVerifyToken.findUnique({
      where: { tokenHash },
    });
    if (!record || record.consumedAt || record.expiresAt <= new Date()) {
      throw unauthenticated();
    }

    await this.prisma.$transaction([
      this.prisma.emailVerifyToken.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    await this.audit.record({
      action: 'auth.email_verified',
      actorUserId: record.userId,
      entityType: 'user',
      entityId: record.userId,
    });

    return { accepted: true };
  }

  async resendVerification(input: RecoveryInput): Promise<{ accepted: true }> {
    const identifier = input.identifier.trim();
    const emailNormalized = this.normalizeEmail(identifier);
    const user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ emailNormalized }, { email: identifier }],
      },
    });

    if (user?.email && !user.emailVerifiedAt) {
      const cooldownKey = `auth:verify-resend:${user.id}`;
      const ok = await this.redis.acquireLock(cooldownKey, 60_000);
      if (ok) {
        await this.prisma.emailVerifyToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        const raw = randomToken(32);
        await this.prisma.emailVerifyToken.create({
          data: {
            userId: user.id,
            tokenHash: sha256(raw),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        await this.mail.send({
          to: user.email,
          subject: 'Verify your email',
          text: `Your verification token (valid ≤ 24h):\n\n${raw}\n`,
        });
      }
    } else {
      await dummyPasswordVerify();
    }

    return { accepted: true };
  }

  async revokeAllFamiliesForUser(
    userId: string,
    reason: string,
  ): Promise<void> {
    await this.prisma.tokenFamily.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason },
    });
  }

  private extractBearer(authorizationHeader?: string): string | null {
    if (!authorizationHeader) return null;
    const [scheme, token] = authorizationHeader.split(' ');
    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
    return token.trim();
  }

  private async requireLiveSession(authorizationHeader?: string): Promise<{
    user: User;
    familyId: string;
    expiresAt: Date;
  }> {
    const token = this.extractBearer(authorizationHeader);
    if (!token) {
      throw unauthenticated();
    }

    let claims;
    try {
      claims = await this.tokens.verifyAccessToken(token);
    } catch {
      throw unauthenticated();
    }

    const family = await this.prisma.tokenFamily.findUnique({
      where: { id: claims.familyId },
    });
    if (!family || family.revokedAt) {
      throw unauthenticated();
    }
    if (family.absoluteExpiresAt <= new Date()) {
      throw unauthenticated();
    }

    const access = await this.prisma.accessToken.findUnique({
      where: { jti: claims.jti },
    });
    if (!access || access.revokedAt) {
      throw unauthenticated();
    }

    const user = await this.prisma.user.findFirst({
      where: { id: claims.userId, deletedAt: null },
    });
    if (!user) {
      throw unauthenticated();
    }
    if (user.status === AccountStatus.suspended) {
      throw forbidden('Account is suspended.');
    }
    if (user.status !== AccountStatus.active) {
      throw forbidden();
    }

    if (
      user.role !== family.role ||
      (user.providerId ?? null) !== (family.providerId ?? null) ||
      user.role !== claims.role ||
      (user.providerId ?? undefined) !== (claims.providerId ?? undefined)
    ) {
      throw unauthenticated();
    }

    const accessExpiry = access.expiresAt;
    const expiresAt = this.tokens.computeSessionExpiresAt(
      family.loginAt,
      accessExpiry,
    );

    return { user, familyId: family.id, expiresAt };
  }
}

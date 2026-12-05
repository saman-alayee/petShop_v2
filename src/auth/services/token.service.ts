import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify, decodeJwt } from 'jose';
import type { Env } from '../../config/env.schema';
import { randomToken, sha256 } from '../../common/crypto/tokens';
import { toIso } from '../../common/utils/omit-nullish';
import type { Role } from '../dto/auth.schemas';
import { PROVIDER_ROLES } from '../../common/permissions/catalog';
import {
  computeAbsoluteExpiresAt as absoluteDeadlineFromLogin,
  computeCappedExpiry,
  computeSessionExpiresAt as sessionDeadlineFromAccess,
} from './token-deadlines';

export interface TokenIdentity {
  userId: string;
  role: Role;
  providerId?: string;
}

export interface IssuedTokens {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
  jti: string;
  refreshTokenHash: string;
  absoluteExpiresAt: Date;
  loginAt: Date;
  expiresAt: Date;
}

export interface AccessClaims extends TokenIdentity {
  jti: string;
  familyId: string;
  loginAt: string;
  absoluteExpiresAt: string;
}

function jwtStringClaim(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

@Injectable()
export class TokenService {
  private readonly secret: Uint8Array;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.secret = new TextEncoder().encode(
      config.get('JWT_SECRET', { infer: true }),
    );
  }

  computeAbsoluteExpiresAt(loginAt: Date): Date {
    const ttl = this.config.get('SESSION_ABSOLUTE_TTL_SECONDS', {
      infer: true,
    });
    return absoluteDeadlineFromLogin(loginAt, ttl);
  }

  computeAccessExpiresAt(now: Date, absoluteExpiresAt: Date): Date {
    const ttl = this.config.get('ACCESS_TOKEN_TTL_SECONDS', { infer: true });
    return computeCappedExpiry(now, ttl, absoluteExpiresAt);
  }

  computeRefreshExpiresAt(now: Date, absoluteExpiresAt: Date): Date {
    const ttl = this.config.get('REFRESH_TOKEN_TTL_SECONDS', { infer: true });
    return computeCappedExpiry(now, ttl, absoluteExpiresAt);
  }

  /** Application session expiry: min(login+24h, access expiry). */
  computeSessionExpiresAt(loginAt: Date, accessTokenExpiresAt: Date): Date {
    const ttl = this.config.get('SESSION_ABSOLUTE_TTL_SECONDS', {
      infer: true,
    });
    return sessionDeadlineFromAccess(loginAt, accessTokenExpiresAt, ttl);
  }

  async issueAccessToken(
    identity: TokenIdentity,
    familyId: string,
    loginAt: Date,
    absoluteExpiresAt: Date,
    now = new Date(),
  ): Promise<{ token: string; expiresAt: Date; jti: string }> {
    const expiresAt = this.computeAccessExpiresAt(now, absoluteExpiresAt);
    const jti = randomToken(16);
    const payload: Record<string, unknown> = {
      sub: identity.userId,
      role: identity.role,
      familyId,
      loginAt: toIso(loginAt),
      absoluteExpiresAt: toIso(absoluteExpiresAt),
    };
    if (identity.providerId && PROVIDER_ROLES.has(identity.role)) {
      payload.providerId = identity.providerId;
    }
    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(Math.floor(now.getTime() / 1000))
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
      .setJti(jti)
      .sign(this.secret);
    return { token, expiresAt, jti };
  }

  issueRefreshToken(
    now: Date,
    absoluteExpiresAt: Date,
  ): {
    token: string;
    hash: string;
    expiresAt: Date;
  } {
    const token = `rt_${randomToken(32)}`;
    return {
      token,
      hash: sha256(token),
      expiresAt: this.computeRefreshExpiresAt(now, absoluteExpiresAt),
    };
  }

  async verifyAccessToken(token: string): Promise<AccessClaims> {
    const { payload } = await jwtVerify(token, this.secret, {
      algorithms: ['HS256'],
    });
    const userId = jwtStringClaim(payload.sub);
    const role = payload.role as Role;
    const familyId = jwtStringClaim(payload.familyId);
    const jti = jwtStringClaim(payload.jti);
    if (!userId || !role || !familyId || !jti) {
      throw new Error('invalid_access_token');
    }
    const claims: AccessClaims = {
      userId,
      role,
      familyId,
      jti,
      loginAt: jwtStringClaim(payload.loginAt),
      absoluteExpiresAt: jwtStringClaim(payload.absoluteExpiresAt),
    };
    if (
      typeof payload.providerId === 'string' &&
      payload.providerId.length > 0
    ) {
      claims.providerId = payload.providerId;
    }
    return claims;
  }

  /** Decode without verifying expiry — only for sign-out family binding. */
  decodeAccessTokenUnsafe(token: string): AccessClaims | null {
    try {
      const payload = decodeJwt(token);
      const userId = jwtStringClaim(payload.sub);
      const role = payload.role as Role;
      const familyId = jwtStringClaim(payload.familyId);
      const jti = jwtStringClaim(payload.jti);
      if (!userId || !role || !familyId || !jti) return null;
      const claims: AccessClaims = {
        userId,
        role,
        familyId,
        jti,
        loginAt: jwtStringClaim(payload.loginAt),
        absoluteExpiresAt: jwtStringClaim(payload.absoluteExpiresAt),
      };
      if (
        typeof payload.providerId === 'string' &&
        payload.providerId.length > 0
      ) {
        claims.providerId = payload.providerId;
      }
      return claims;
    } catch {
      return null;
    }
  }

  hashRefreshToken(token: string): string {
    return sha256(token);
  }
}

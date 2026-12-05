import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { unauthenticated } from '../../common/problems/problem';
import {
  IS_PUBLIC_KEY,
  type AuthenticatedRequest,
} from '../decorators/auth.decorators';
import { TokenService } from '../services/token.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountStatus } from '@prisma/client';
import { forbidden } from '../../common/problems/problem';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    const raw = Array.isArray(header) ? header[0] : header;
    if (!raw?.toLowerCase().startsWith('bearer ')) {
      throw unauthenticated();
    }
    const token = raw.slice(7).trim();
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
    if (!family || family.revokedAt || family.absoluteExpiresAt <= new Date()) {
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
    if (
      user.role !== family.role ||
      (user.providerId ?? null) !== (family.providerId ?? null) ||
      user.role !== claims.role
    ) {
      throw unauthenticated();
    }

    request.user = claims;
    return true;
  }
}

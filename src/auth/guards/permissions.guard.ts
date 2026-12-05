import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { forbidden, unauthenticated } from '../../common/problems/problem';
import {
  intersectWithRoleCeiling,
  type Permission,
} from '../../common/permissions/catalog';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PERMISSIONS_KEY,
  type AuthenticatedRequest,
} from '../decorators/auth.decorators';
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw unauthenticated();
    }

    const grants = await this.prisma.userPermission.findMany({
      where: { userId: request.user.userId },
      select: { permission: true },
    });
    const effective = intersectWithRoleCeiling(
      request.user.role,
      grants.map((g) => g.permission),
    );
    request.user.permissions = effective;

    const missing = required.filter((p) => !effective.includes(p));
    if (missing.length) {
      throw forbidden('Missing required permission.');
    }
    return true;
  }
}

import { Injectable } from '@nestjs/common';
import { Prisma, ProviderKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from '../auth/services/auth.service';
import { notFound, validation } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import {
  intersectWithRoleCeiling,
  PROVIDER_ROLES,
} from '../common/permissions/catalog';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import { patchUserSchema, userListQuerySchema } from './dto/users.schemas';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async listUsers(rawQuery: unknown) {
    const query = userListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { permissions: true, provider: true },
      }),
      this.prisma.user.count({ where }),
    ]);
    return toPageEnvelope(
      items.map((u) => this.mapUser(u)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async patchUser(id: string, body: unknown) {
    const input = patchUserSchema.parse(body);
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
    if (!user) {
      throw notFound('User not found.');
    }
    const role = input.role ?? user.role;
    if (
      input.providerId !== undefined &&
      input.providerId &&
      !PROVIDER_ROLES.has(role)
    ) {
      throw validation([{ field: 'providerId', code: 'invalid_role' }]);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          role: input.role,
          status: input.status,
          providerId:
            input.providerId === undefined ? undefined : input.providerId,
        },
      });
      if (input.grants) {
        const effective = intersectWithRoleCeiling(role, input.grants);
        await tx.userPermission.deleteMany({ where: { userId: id } });
        if (effective.length) {
          await tx.userPermission.createMany({
            data: effective.map((permission) => ({ userId: id, permission })),
          });
        }
      }
    });
    if (input.revokeSessions) {
      await this.auth.revokeAllFamiliesForUser(id, 'admin_revoke');
    }
    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      include: { permissions: true, provider: true },
    });
    return this.mapUser(updated);
  }

  async listProviders() {
    const providers = await this.prisma.provider.findMany({
      orderBy: { displayName: 'asc' },
    });
    return providers.map((p) => ({
      id: p.id,
      name: p.displayName,
      kind: p.kind,
    }));
  }

  async listSellers() {
    const sellers = await this.prisma.provider.findMany({
      where: { kind: ProviderKind.seller },
      include: {
        products: { where: { deletedAt: null } },
        orders: true,
      },
    });
    return sellers.map((s) => {
      const completedOrders = s.orders.filter(
        (o) => o.status === 'completed',
      ).length;
      const gmvToman = s.orders.reduce((sum, o) => sum + o.totalToman, 0);
      return omitNullish({
        seller: { id: s.id, name: s.displayName, status: 'active' },
        totalProducts: s.products.length,
        orders: s.orders.length,
        completedOrders,
        gmvToman,
      });
    });
  }

  private mapUser(
    user: Prisma.UserGetPayload<{
      include: { permissions: true; provider: true };
    }>,
  ) {
    return omitNullish({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      providerId: user.providerId ?? undefined,
      provider: user.provider
        ? {
            id: user.provider.id,
            kind: user.provider.kind,
            name: user.provider.displayName,
          }
        : undefined,
      grants: user.permissions.map((p) => p.permission).sort(),
      createdAt: toIso(user.createdAt),
    });
  }
}

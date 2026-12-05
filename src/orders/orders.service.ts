import { Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertOwnOrAdmin,
  requireProviderId,
} from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import { conflict, notFound } from '../common/problems/problem';
import { canTransition, commissionToman } from '../common/orders/transitions';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import type { OrderTransition } from './dto/orders.schemas';
import { orderListQuerySchema } from './dto/orders.schemas';
import { AuditService } from '../audit/audit.service';

const orderInclude = {
  items: { include: { product: true, variant: true } },
  buyer: true,
  sellerProvider: true,
  statusHistory: { orderBy: { createdAt: 'desc' as const }, take: 20 },
} satisfies Prisma.OrderInclude;

function mapOrder(
  order: Prisma.OrderGetPayload<{ include: typeof orderInclude }>,
) {
  const subtotal = order.subtotalToman;
  const refundToman =
    order.status === OrderStatus.refunded ||
    order.status === OrderStatus.cancelled
      ? 0
      : 0;
  const netSales = subtotal - refundToman;
  const commission =
    order.commissionToman || commissionToman(netSales, order.commissionRateBps);
  return omitNullish({
    id: order.id,
    sellerId: order.sellerProviderId,
    sellerName: order.sellerProvider.displayName,
    buyerUserId: order.buyerUserId ?? undefined,
    buyerName: order.buyer?.name,
    status: order.status,
    items: order.items.map((i) => ({
      productId: i.productId,
      variantId: i.variantId ?? undefined,
      productTitle: i.titleSnapshot,
      quantity: i.quantity,
      unitPriceToman: i.unitPriceToman,
      lineTotalToman: i.lineTotalToman,
    })),
    subtotalToman: order.subtotalToman,
    commissionToman: commission,
    commissionRateBps: order.commissionRateBps,
    totalToman: order.totalToman,
    refundToman,
    version: order.version,
    createdAt: toIso(order.createdAt),
    updatedAt: toIso(order.updatedAt),
    confirmedAt: order.confirmedAt ? toIso(order.confirmedAt) : undefined,
    shippedAt: order.shippedAt ? toIso(order.shippedAt) : undefined,
    completedAt: order.completedAt ? toIso(order.completedAt) : undefined,
    cancelledAt: order.cancelledAt ? toIso(order.cancelledAt) : undefined,
    refundedAt: order.refundedAt ? toIso(order.refundedAt) : undefined,
    financials: {
      subtotalToman: subtotal,
      refundToman,
      netSalesToman: netSales,
      commissionToman: commission,
      sellerEarningsToman: netSales - commission,
    },
    statusHistory: order.statusHistory.map((h) => ({
      fromStatus: h.fromStatus ?? undefined,
      toStatus: h.toStatus,
      note: h.note ?? undefined,
      at: toIso(h.createdAt),
    })),
  });
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async meList(auth: AccessClaims, rawQuery: unknown) {
    const providerId = requireProviderId(auth);
    return this.listOrders({ sellerProviderId: providerId }, rawQuery);
  }

  async meGet(auth: AccessClaims, id: string) {
    const order = await this.getOrderOrThrow(id);
    assertOwnOrAdmin(auth, { providerId: order.sellerProviderId });
    return mapOrder(order);
  }

  async meTransition(auth: AccessClaims, id: string, input: OrderTransition) {
    const order = await this.getOrderOrThrow(id);
    assertOwnOrAdmin(auth, { providerId: order.sellerProviderId });
    const sellerAllowed =
      (order.status === OrderStatus.pending &&
        input.status === OrderStatus.confirmed) ||
      (order.status === OrderStatus.confirmed &&
        input.status === OrderStatus.shipped);
    if (auth.role !== 'admin' && !sellerAllowed) {
      // Invalid state transition for this role → 409 (not a permission leak).
      throw conflict('Invalid order status transition.');
    }
    return mapOrder(
      await this.applyTransition(
        order.id,
        order.status,
        order.version,
        input,
        auth,
      ),
    );
  }

  async adminList(rawQuery: unknown) {
    return this.listOrders({}, rawQuery);
  }

  async adminGet(id: string) {
    return mapOrder(await this.getOrderOrThrow(id));
  }

  async adminTransition(
    auth: AccessClaims,
    id: string,
    input: OrderTransition,
  ) {
    const order = await this.getOrderOrThrow(id);
    return mapOrder(
      await this.applyTransition(
        order.id,
        order.status,
        order.version,
        input,
        auth,
      ),
    );
  }

  private async listOrders(where: Prisma.OrderWhereInput, rawQuery: unknown) {
    const query = orderListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const fullWhere = {
      ...where,
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where: fullWhere,
        include: orderInclude,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({ where: fullWhere }),
    ]);
    return toPageEnvelope(
      items.map(mapOrder),
      total,
      query.page,
      query.pageSize,
    );
  }

  private async getOrderOrThrow(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });
    if (!order) {
      throw notFound('Order not found.');
    }
    return order;
  }

  private async applyTransition(
    orderId: string,
    from: OrderStatus,
    version: number,
    input: OrderTransition,
    auth: AccessClaims,
  ) {
    if (input.version != null && input.version !== version) {
      throw conflict('Order version mismatch.');
    }
    if (!canTransition(from, input.status)) {
      throw conflict('Invalid order status transition.');
    }
    const now = new Date();
    const timestamps: Prisma.OrderUpdateInput = {};
    if (input.status === OrderStatus.confirmed) {
      timestamps.confirmedAt = now;
    }
    if (input.status === OrderStatus.shipped) {
      timestamps.shippedAt = now;
    }
    if (input.status === OrderStatus.completed) {
      timestamps.completedAt = now;
    }
    if (input.status === OrderStatus.cancelled) {
      timestamps.cancelledAt = now;
    }
    if (input.status === OrderStatus.refunded) {
      timestamps.refundedAt = now;
    }

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order || order.version !== version) {
        throw conflict('Order version mismatch.');
      }
      if (!canTransition(order.status, input.status)) {
        throw conflict('Invalid order status transition.');
      }

      if (input.status === OrderStatus.confirmed) {
        for (const item of order.items) {
          if (!item.variantId) {
            continue;
          }
          const updated = await tx.productVariant.updateMany({
            where: { id: item.variantId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          });
          if (updated.count === 0) {
            throw conflict('Insufficient stock for order confirmation.');
          }
        }
      }
      if (
        input.status === OrderStatus.cancelled &&
        order.status === OrderStatus.confirmed
      ) {
        for (const item of order.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }
      if (input.status === OrderStatus.refunded) {
        for (const item of order.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      const updateResult = await tx.order.updateMany({
        where: { id: orderId, version },
        data: {
          status: input.status,
          version: { increment: 1 },
          ...timestamps,
        },
      });
      if (updateResult.count === 0) {
        throw conflict('Order version mismatch.');
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: from,
          toStatus: input.status,
          actorUserId: auth.userId,
          note: input.note,
        },
      });

      const refreshed = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
      });
      await this.audit.record({
        action: `order.${input.status}`,
        actorUserId: auth.userId,
        entityType: 'order',
        entityId: orderId,
        metadata: { from, to: input.status, note: input.note },
      });
      return refreshed;
    });
  }
}

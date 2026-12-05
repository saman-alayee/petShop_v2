import { Injectable } from '@nestjs/common';
import { OrderStatus, ProductStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireProviderId } from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import { escapeCsvCell, omitNullish } from '../common/utils/omit-nullish';
import { commissionToman } from '../common/orders/transitions';
import { softDeleteActive } from '../common/prisma/lookup';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async adminAnalytics() {
    const [products, pets, shelters, orders, payouts] = await Promise.all([
      this.prisma.product.count({
        where: { ...softDeleteActive, status: ProductStatus.published },
      }),
      this.prisma.pet.count({ where: softDeleteActive }),
      this.prisma.shelter.count({
        where: { ...softDeleteActive, status: 'active' },
      }),
      this.prisma.order.findMany(),
      this.prisma.payoutRequest.findMany({ where: { status: 'requested' } }),
    ]);
    const financials = this.computeFinancials(orders);
    const pendingPayoutsToman = payouts.reduce((s, p) => s + p.amountToman, 0);
    return omitNullish({
      activeProducts: products,
      activePetListings: pets,
      activeShelters: shelters,
      pendingPayoutCount: payouts.length,
      pendingPayoutsToman,
      totalOrdersInRange: orders.length,
      financials,
    });
  }

  async meAnalytics(auth: AccessClaims) {
    const providerId = requireProviderId(auth);
    const orders = await this.prisma.order.findMany({
      where: { sellerProviderId: providerId },
    });
    const products = await this.prisma.product.count({
      where: {
        providerId,
        ...softDeleteActive,
        status: ProductStatus.published,
      },
    });
    return omitNullish({
      activeProducts: products,
      financials: this.computeFinancials(orders),
      totalOrders: orders.length,
    });
  }

  async exportCsv(): Promise<string> {
    const orders = await this.prisma.order.findMany({
      include: { sellerProvider: true },
      orderBy: { createdAt: 'desc' },
      take: 10_000,
    });
    const header = ['orderId', 'seller', 'status', 'totalToman', 'createdAt']
      .map(escapeCsvCell)
      .join(',');
    const lines = orders.map((o) =>
      [
        o.id,
        o.sellerProvider.displayName,
        o.status,
        String(o.totalToman),
        o.createdAt.toISOString(),
      ]
        .map(String)
        .map(escapeCsvCell)
        .join(','),
    );
    return `\uFEFF${header}\n${lines.join('\n')}`;
  }

  private computeFinancials(
    orders: Array<{
      status: OrderStatus;
      subtotalToman: number;
      commissionRateBps: number;
      commissionToman: number;
    }>,
  ) {
    let gmvToman = 0;
    let netSalesToman = 0;
    let refundsToman = 0;
    let commissionTomanTotal = 0;
    let completedOrders = 0;
    let refundedOrders = 0;
    let cancelledOrders = 0;
    let openOrders = 0;
    for (const o of orders) {
      if (o.status === OrderStatus.completed) {
        gmvToman += o.subtotalToman;
        netSalesToman += o.subtotalToman;
        commissionTomanTotal +=
          o.commissionToman ||
          commissionToman(o.subtotalToman, o.commissionRateBps);
        completedOrders += 1;
      } else if (o.status === OrderStatus.refunded) {
        refundsToman += o.subtotalToman;
        refundedOrders += 1;
      } else if (o.status === OrderStatus.cancelled) {
        cancelledOrders += 1;
      } else if (
        o.status === OrderStatus.pending ||
        o.status === OrderStatus.confirmed ||
        o.status === OrderStatus.shipped
      ) {
        openOrders += 1;
      }
    }
    return {
      gmvToman,
      completedSalesToman: gmvToman,
      netSalesToman,
      refundsToman,
      commissionToman: commissionTomanTotal,
      sellerEarningsToman: netSalesToman - commissionTomanTotal,
      completedOrders,
      refundedOrders,
      cancelledOrders,
      openOrders,
    };
  }
}

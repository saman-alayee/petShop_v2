import { Injectable } from '@nestjs/common';
import {
  LedgerEntryType,
  OrderStatus,
  PayoutStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireProviderId } from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import { conflict, notFound, validation } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import { commissionToman } from '../common/orders/transitions';
import { payoutListQuerySchema } from './dto/wallet.schemas';
import type { PayoutDecision } from './dto/wallet.schemas';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  async getWallet(auth: AccessClaims) {
    const providerId = requireProviderId(auth);
    const wallet = await this.ensureWallet(providerId);
    return this.buildSummary(wallet.id, providerId);
  }

  async listTransactions(auth: AccessClaims, rawQuery: unknown) {
    const providerId = requireProviderId(auth);
    const wallet = await this.ensureWallet(providerId);
    const query = payoutListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const [items, total] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.ledgerEntry.count({ where: { walletId: wallet.id } }),
    ]);
    return toPageEnvelope(
      items.map((e) =>
        omitNullish({
          id: e.id,
          type: e.type,
          amountToman: e.amountToman,
          balanceAfter: e.balanceAfter,
          referenceType: e.referenceType ?? undefined,
          referenceId: e.referenceId ?? undefined,
          at: toIso(e.createdAt),
        }),
      ),
      total,
      query.page,
      query.pageSize,
    );
  }

  async listMyPayouts(auth: AccessClaims, rawQuery: unknown) {
    const providerId = requireProviderId(auth);
    const wallet = await this.ensureWallet(providerId);
    return this.listPayouts(wallet.id, rawQuery);
  }

  async requestPayout(
    auth: AccessClaims,
    amountToman: number,
    idempotencyKey: string,
  ) {
    const providerId = requireProviderId(auth);
    const wallet = await this.ensureWallet(providerId);
    const summary = await this.buildSummary(wallet.id, providerId);
    const available = summary.availableToman ?? 0;
    if (amountToman > available) {
      throw validation([{ field: 'amountToman', code: 'insufficient_funds' }]);
    }
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: { key_scope: { key: idempotencyKey, scope: 'payout_request' } },
    });
    if (existing?.responseBody) {
      return existing.responseBody;
    }

    return this.prisma.$transaction(async (tx) => {
      const payout = await tx.payoutRequest.create({
        data: {
          walletId: wallet.id,
          amountToman,
          status: PayoutStatus.requested,
          idempotencyKey,
        },
      });
      await this.appendLedger(tx, wallet.id, {
        type: LedgerEntryType.payout_reserve,
        amountToman: -amountToman,
        idempotencyKey: `reserve:${idempotencyKey}`,
        referenceType: 'payout',
        referenceId: payout.id,
      });
      await tx.wallet.update({
        where: { id: wallet.id },
        data: { reservedToman: { increment: amountToman } },
      });
      const body = this.mapPayout(payout);
      await tx.idempotencyRecord.create({
        data: {
          key: idempotencyKey,
          scope: 'payout_request',
          requestHash: idempotencyKey,
          responseCode: 201,
          responseBody: body,
          expiresAt: new Date(Date.now() + 86_400_000),
        },
      });
      return body;
    });
  }

  async adminListPayouts(rawQuery: unknown) {
    const query = payoutListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = { ...(query.status ? { status: query.status } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.payoutRequest.findMany({
        where,
        skip,
        take,
        orderBy: { requestedAt: 'desc' },
      }),
      this.prisma.payoutRequest.count({ where }),
    ]);
    return toPageEnvelope(
      items.map((p) => this.mapPayout(p)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminDecidePayout(
    auth: AccessClaims,
    payoutId: string,
    input: PayoutDecision,
    idempotencyKey: string,
  ) {
    const payout = await this.prisma.payoutRequest.findUnique({
      where: { id: payoutId },
      include: { wallet: true },
    });
    if (!payout) {
      throw notFound('Payout not found.');
    }
    if (input.version != null && input.version !== payout.version) {
      throw conflict('Payout version mismatch.');
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.payoutRequest.findUnique({
        where: { id: payoutId },
      });
      if (
        !current ||
        (input.version != null && current.version !== input.version)
      ) {
        throw conflict('Payout version mismatch.');
      }
      const now = new Date();
      const updated = await tx.payoutRequest.update({
        where: { id: payoutId },
        data: {
          status: input.status,
          note: input.decisionNote,
          decidedByUserId: auth.userId,
          decidedAt: now,
          paidAt: input.status === PayoutStatus.paid ? now : undefined,
          version: { increment: 1 },
        },
      });

      if (input.status === PayoutStatus.rejected) {
        await tx.wallet.update({
          where: { id: payout.walletId },
          data: { reservedToman: { decrement: payout.amountToman } },
        });
        await this.appendLedger(tx, payout.walletId, {
          type: LedgerEntryType.payout_release,
          amountToman: payout.amountToman,
          idempotencyKey: `release:${idempotencyKey}`,
          referenceType: 'payout',
          referenceId: payout.id,
        });
      }
      if (input.status === PayoutStatus.paid) {
        await tx.wallet.update({
          where: { id: payout.walletId },
          data: {
            reservedToman: { decrement: payout.amountToman },
            balanceToman: { decrement: payout.amountToman },
          },
        });
        await this.appendLedger(tx, payout.walletId, {
          type: LedgerEntryType.payout_paid,
          amountToman: -payout.amountToman,
          idempotencyKey: `paid:${idempotencyKey}`,
          referenceType: 'payout',
          referenceId: payout.id,
        });
      }
      return this.mapPayout(updated);
    });
  }

  private async ensureWallet(providerId: string) {
    const existing = await this.prisma.wallet.findUnique({
      where: { providerId },
    });
    if (existing) {
      return existing;
    }
    return this.prisma.wallet.create({ data: { providerId } });
  }

  private async buildSummary(walletId: string, sellerId: string) {
    const wallet = await this.prisma.wallet.findUniqueOrThrow({
      where: { id: walletId },
    });
    const orders = await this.prisma.order.findMany({
      where: {
        sellerProviderId: sellerId,
        status: { in: [OrderStatus.completed, OrderStatus.refunded] },
      },
    });
    let salesToman = 0;
    let refundsToman = 0;
    let commissionTomanTotal = 0;
    for (const o of orders) {
      salesToman += o.subtotalToman;
      if (o.status === OrderStatus.refunded) {
        refundsToman += o.subtotalToman;
      }
      const net =
        o.subtotalToman -
        (o.status === OrderStatus.refunded ? o.subtotalToman : 0);
      commissionTomanTotal +=
        o.commissionToman || commissionToman(net, o.commissionRateBps);
    }
    const paidOut = await this.prisma.payoutRequest.aggregate({
      where: { walletId, status: PayoutStatus.paid },
      _sum: { amountToman: true },
    });
    const netEarnings = salesToman - refundsToman - commissionTomanTotal;
    const paidOutToman = paidOut._sum.amountToman ?? 0;
    return omitNullish({
      sellerId,
      availableToman: wallet.balanceToman - wallet.reservedToman,
      pendingEarningsToman: 0,
      reservedToman: wallet.reservedToman,
      paidOutToman,
      netEarningsToman: netEarnings,
      salesToman,
      refundsToman,
      balanceToman: wallet.balanceToman,
    });
  }

  private async listPayouts(walletId: string, rawQuery: unknown) {
    const query = payoutListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = {
      walletId,
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.payoutRequest.findMany({
        where,
        skip,
        take,
        orderBy: { requestedAt: 'desc' },
      }),
      this.prisma.payoutRequest.count({ where }),
    ]);
    return toPageEnvelope(
      items.map((p) => this.mapPayout(p)),
      total,
      query.page,
      query.pageSize,
    );
  }

  private mapPayout(p: {
    id: string;
    amountToman: number;
    status: PayoutStatus;
    note: string | null;
    requestedAt: Date;
    decidedAt: Date | null;
    paidAt: Date | null;
    version: number;
  }) {
    return omitNullish({
      id: p.id,
      amountToman: p.amountToman,
      status: p.status,
      note: p.note ?? undefined,
      decisionNote: p.note ?? undefined,
      requestedAt: toIso(p.requestedAt),
      decidedAt: p.decidedAt ? toIso(p.decidedAt) : undefined,
      paidAt: p.paidAt ? toIso(p.paidAt) : undefined,
      version: p.version,
    });
  }

  private async appendLedger(
    tx: Prisma.TransactionClient,
    walletId: string,
    input: {
      type: LedgerEntryType;
      amountToman: number;
      idempotencyKey: string;
      referenceType?: string;
      referenceId?: string;
    },
  ) {
    const dup = await tx.ledgerEntry.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (dup) {
      return dup;
    }
    const wallet = await tx.wallet.update({
      where: { id: walletId },
      data: { balanceToman: { increment: input.amountToman } },
    });
    return tx.ledgerEntry.create({
      data: {
        walletId,
        type: input.type,
        amountToman: input.amountToman,
        balanceAfter: wallet.balanceToman,
        idempotencyKey: input.idempotencyKey,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
      },
    });
  }
}

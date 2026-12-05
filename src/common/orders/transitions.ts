import { OrderStatus } from '@prisma/client';

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: [OrderStatus.confirmed, OrderStatus.cancelled],
  confirmed: [OrderStatus.shipped, OrderStatus.cancelled],
  shipped: [OrderStatus.completed],
  completed: [OrderStatus.refunded],
  cancelled: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function commissionToman(
  netSalesToman: number,
  commissionRateBps: number,
): number {
  if (netSalesToman <= 0 || commissionRateBps <= 0) {
    return 0;
  }
  return Number(
    (BigInt(netSalesToman) * BigInt(commissionRateBps) + 5000n) / 10000n,
  );
}

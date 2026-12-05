import { z } from 'zod';

export const pageQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(12),
    sort: z.string().max(64).optional(),
    q: z.string().max(200).optional(),
  })
  .strict();

export type PageQuery = z.infer<typeof pageQuerySchema>;

export interface PageEnvelope<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export function toPageEnvelope<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): PageEnvelope<T> {
  return { items, page, pageSize, total };
}

export function skipTake(
  page: number,
  pageSize: number,
): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

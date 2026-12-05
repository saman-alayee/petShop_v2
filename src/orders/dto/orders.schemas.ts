import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { OrderStatus } from '@prisma/client';

export const orderListQuerySchema = pageQuerySchema.extend({
  status: z.nativeEnum(OrderStatus).optional(),
});

export const orderTransitionSchema = z
  .object({
    status: z.nativeEnum(OrderStatus),
    note: z.string().max(500).optional(),
    version: z.number().int().positive().optional(),
  })
  .strict();

export type OrderTransition = z.infer<typeof orderTransitionSchema>;

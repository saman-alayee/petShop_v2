import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { PayoutStatus } from '@prisma/client';

export const payoutInputSchema = z
  .object({
    amountToman: z.number().int().positive(),
  })
  .strict();

export const payoutDecisionSchema = z
  .object({
    status: z.enum([
      PayoutStatus.approved,
      PayoutStatus.rejected,
      PayoutStatus.paid,
    ]),
    decisionNote: z.string().max(500).optional(),
    version: z.number().int().positive().optional(),
  })
  .strict();

export const payoutListQuerySchema = pageQuerySchema.extend({
  status: z.nativeEnum(PayoutStatus).optional(),
});

export type PayoutDecision = z.infer<typeof payoutDecisionSchema>;

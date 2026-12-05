import { z } from 'zod';
import { AccountStatus, Role } from '@prisma/client';
import { pageQuerySchema } from '../../common/dto/pagination';
export const userListQuerySchema = pageQuerySchema.extend({
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(AccountStatus).optional(),
});

export const patchUserSchema = z
  .object({
    role: z.nativeEnum(Role).optional(),
    status: z.nativeEnum(AccountStatus).optional(),
    providerId: z.string().nullable().optional(),
    grants: z.array(z.string()).optional(),
    revokeSessions: z.boolean().optional(),
  })
  .strict();

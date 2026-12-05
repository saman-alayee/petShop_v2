import { z } from 'zod';

export const uploadMetaSchema = z
  .object({
    filename: z.string().min(1).max(200),
    contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
    size: z.number().int().min(1).max(5_242_880),
  })
  .strict();

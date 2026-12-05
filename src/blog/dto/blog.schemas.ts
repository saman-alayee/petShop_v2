import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { BlogStatus } from '@prisma/client';

export const blogListQuerySchema = pageQuerySchema.extend({
  categorySlug: z.string().optional(),
});

export const articleInputSchema = z
  .object({
    slug: z.string().min(1).max(120),
    titleFa: z.string().min(1).max(300),
    titleEn: z.string().min(1).max(300),
    excerptFa: z.string().max(500).optional(),
    excerptEn: z.string().max(500).optional(),
    bodyFa: z.string().min(1),
    bodyEn: z.string().min(1),
    coverImagePath: z.string().max(500).optional(),
    categorySlug: z.string().max(64).optional(),
    tagsJson: z.array(z.string()).optional(),
    status: z.nativeEnum(BlogStatus).optional(),
    version: z.number().int().positive().optional(),
  })
  .strict();

import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { ShelterStatus } from '@prisma/client';

export const shelterListQuerySchema = pageQuerySchema.extend({
  citySlug: z.string().optional(),
  q: z.string().max(200).optional(),
});

export const shelterInputSchema = z
  .object({
    slug: z.string().min(1).max(120),
    nameFa: z.string().min(1).max(300),
    nameEn: z.string().min(1).max(300),
    descriptionFa: z.string().min(1),
    descriptionEn: z.string().min(1),
    status: z.nativeEnum(ShelterStatus).optional(),
    citySlug: z.string().max(64).optional(),
    coverImagePath: z.string().max(500).optional(),
    galleryJson: z.array(z.string()).optional(),
    contactJson: z.record(z.string(), z.unknown()).optional(),
    locationJson: z.record(z.string(), z.unknown()).optional(),
    version: z.number().int().positive().optional(),
  })
  .strict();

export type ShelterInput = z.infer<typeof shelterInputSchema>;

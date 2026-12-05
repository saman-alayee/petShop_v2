import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { AdoptionStatus, PetKind, SaleListingStatus } from '@prisma/client';

export const petListQuerySchema = pageQuerySchema.extend({
  kind: z.nativeEnum(PetKind).optional(),
  species: z.string().max(64).optional(),
  shelterId: z.string().optional(),
  q: z.string().max(200).optional(),
});

const petBaseSchema = z.object({
  slug: z.string().min(1).max(120),
  nameFa: z.string().min(1).max(200),
  nameEn: z.string().min(1).max(200),
  species: z.string().min(1).max(64),
  breedFa: z.string().max(200).optional(),
  breedEn: z.string().max(200).optional(),
  sex: z.string().max(32).optional(),
  ageMonths: z.number().int().min(0).optional(),
  descriptionFa: z.string().min(1),
  descriptionEn: z.string().min(1),
  shelterId: z.string().optional(),
  coverImagePath: z.string().max(500).optional(),
  imagesJson: z.array(z.string()).optional(),
  healthJson: z.record(z.string(), z.unknown()).optional(),
  version: z.number().int().positive().optional(),
});

export const petSaleInputSchema = petBaseSchema
  .extend({
    kind: z.literal(PetKind.sale),
    priceToman: z.number().int().min(0),
    saleStatus: z.nativeEnum(SaleListingStatus).optional(),
  })
  .strict();

export const petAdoptionInputSchema = petBaseSchema
  .extend({
    kind: z.literal(PetKind.adoption),
    adoptionStatus: z.nativeEnum(AdoptionStatus).optional(),
  })
  .strict();

export const petInputSchema = z.discriminatedUnion('kind', [
  petSaleInputSchema,
  petAdoptionInputSchema,
]);

export type PetInput = z.infer<typeof petInputSchema>;

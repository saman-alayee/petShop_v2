import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import { ProductStatus } from '@prisma/client';

export const productListQuerySchema = pageQuerySchema.extend({
  categoryId: z.string().optional(),
  status: z.nativeEnum(ProductStatus).optional(),
  q: z.string().max(200).optional(),
});

export const productVariantInputSchema = z.object({
  sku: z.string().min(1).max(64),
  labelFa: z.string().max(200).optional(),
  labelEn: z.string().max(200).optional(),
  packageSize: z.string().max(100).optional(),
  priceToman: z.number().int().min(0),
  oldPriceToman: z.number().int().min(0).optional(),
  stock: z.number().int().min(0).default(0),
  isDefault: z.boolean().optional(),
});

export const productInputSchema = z
  .object({
    slug: z.string().min(1).max(120),
    titleFa: z.string().min(1).max(300),
    titleEn: z.string().min(1).max(300),
    shortDescriptionFa: z.string().max(500).optional(),
    shortDescriptionEn: z.string().max(500).optional(),
    descriptionFa: z.string().min(1),
    descriptionEn: z.string().min(1),
    brandFa: z.string().max(200).optional(),
    brandEn: z.string().max(200).optional(),
    categoryId: z.string().optional(),
    status: z.nativeEnum(ProductStatus).optional(),
    coverImagePath: z.string().max(500).optional(),
    imagesJson: z.array(z.string()).optional(),
    specsJson: z.record(z.string(), z.unknown()).optional(),
    badgesJson: z.array(z.string()).optional(),
    variants: z.array(productVariantInputSchema).min(1),
    version: z.number().int().positive().optional(),
  })
  .strict();

export type ProductInput = z.infer<typeof productInputSchema>;
export type ProductListQuery = z.infer<typeof productListQuerySchema>;

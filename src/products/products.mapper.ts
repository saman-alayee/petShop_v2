import type {
  Category,
  Product,
  ProductVariant,
  Provider,
} from '@prisma/client';
import { omitNullish, toIso } from '../common/utils/omit-nullish';

type ProductWithRelations = Product & {
  category: Category | null;
  provider: Provider;
  variants: ProductVariant[];
};

export function mapProductCard(product: ProductWithRelations) {
  const defaultVariant =
    product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  return omitNullish({
    id: product.id,
    slug: product.slug,
    href: `/Products/${product.slug}`,
    title: product.titleFa,
    imageSrc: product.coverImagePath ?? undefined,
    subtitle: product.shortDescriptionFa ?? undefined,
    price: defaultVariant?.priceToman,
    oldPrice: defaultVariant?.oldPriceToman ?? undefined,
    currency: 'IRT',
    category: product.category?.slug,
    rating: product.ratingAverage || undefined,
    ratingCount: product.ratingCount || undefined,
    status: product.status,
  });
}

export function mapProductDetail(product: ProductWithRelations) {
  const defaultVariant =
    product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  return omitNullish({
    id: product.id,
    slug: product.slug,
    title: product.titleFa,
    titleEn: product.titleEn,
    shortDescription: product.shortDescriptionFa ?? undefined,
    description: product.descriptionFa,
    brand: product.brandFa
      ? { id: product.brandFa, name: product.brandFa }
      : undefined,
    category: product.category
      ? {
          id: product.category.id,
          name: product.category.nameFa,
          slug: product.category.slug,
        }
      : undefined,
    seller: {
      id: product.provider.id,
      name: product.provider.displayName,
    },
    images: parseJsonArray(product.imagesJson),
    coverImagePath: product.coverImagePath ?? undefined,
    specifications: parseSpecs(product.specsJson),
    variants: product.variants.map((v) =>
      omitNullish({
        id: v.id,
        sku: v.sku,
        label: v.labelFa ?? v.labelEn ?? undefined,
        price: v.priceToman,
        oldPrice: v.oldPriceToman ?? undefined,
        stockCount: v.stock,
        inStock: v.stock > 0,
        isDefault: v.isDefault,
      }),
    ),
    badges: parseJsonArray(product.badgesJson),
    rating: {
      average: product.ratingAverage,
      count: product.ratingCount,
    },
    defaultVariantId: defaultVariant?.id,
    status: product.status,
    listedAt: product.listedAt ? toIso(product.listedAt) : undefined,
    version: product.version,
  });
}

function parseJsonArray(json: unknown): string[] {
  if (Array.isArray(json)) {
    return json.filter((x): x is string => typeof x === 'string');
  }
  return [];
}

function parseSpecs(json: unknown): Array<{ label: string; value: string }> {
  if (!json || typeof json !== 'object') {
    return [];
  }
  return Object.entries(json as Record<string, unknown>)
    .filter(([, v]) => v != null)
    .map(([label, value]) => ({ label, value: String(value) }));
}

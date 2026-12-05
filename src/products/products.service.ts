import { Injectable } from '@nestjs/common';
import { Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idOrSlugWhere, softDeleteActive } from '../common/prisma/lookup';
import { normalizeLookupId } from '../common/utils/omit-nullish';
import { conflict, notFound, validation } from '../common/problems/problem';
import {
  skipTake,
  toPageEnvelope,
  type PageEnvelope,
} from '../common/dto/pagination';
import {
  assertOwnOrAdmin,
  requireProviderId,
  type OwnershipActor,
} from '../common/ownership/ownership';
import type { AccessClaims } from '../auth/services/token.service';
import { mapProductCard, mapProductDetail } from './products.mapper';
import type { ProductInput, ProductListQuery } from './dto/products.schemas';

const productInclude = {
  category: true,
  provider: true,
  variants: { orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(query: ProductListQuery) {
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.ProductWhereInput = {
      ...softDeleteActive,
      status: ProductStatus.published,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.q
        ? {
            OR: [
              { titleFa: { contains: query.q, mode: 'insensitive' } },
              { titleEn: { contains: query.q, mode: 'insensitive' } },
              { slug: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        skip,
        take,
        orderBy: { listedAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapProductCard),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublic(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Product not found.');
    }
    const product = await this.prisma.product.findFirst({
      where: {
        ...idOrSlugWhere(normalized),
        ...softDeleteActive,
        status: ProductStatus.published,
      },
      include: productInclude,
    });
    if (!product) {
      throw notFound('Product not found.');
    }
    await this.prisma.product.update({
      where: { id: product.id },
      data: { viewCount: { increment: 1 } },
    });
    return mapProductDetail(product);
  }

  async relatedPublic(idOrSlug: string, limit = 8) {
    const anchor = await this.findPublishedByLookup(idOrSlug);
    const take = Math.min(Math.max(limit, 0), 24);
    const items = await this.prisma.product.findMany({
      where: {
        ...softDeleteActive,
        status: ProductStatus.published,
        id: { not: anchor.id },
        ...(anchor.categoryId ? { categoryId: anchor.categoryId } : {}),
      },
      include: productInclude,
      take,
      orderBy: { favoriteCount: 'desc' },
    });
    return items.map(mapProductCard);
  }

  async meList(auth: AccessClaims, query: ProductListQuery) {
    const providerId = requireProviderId(auth);
    return this.listScoped(providerId, query);
  }

  async meGet(auth: AccessClaims, idOrSlug: string) {
    const product = await this.findOwnedByLookup(auth, idOrSlug);
    return mapProductDetail(product);
  }

  async meCreate(auth: AccessClaims, input: ProductInput) {
    const providerId = requireProviderId(auth);
    return mapProductDetail(await this.createProduct(providerId, input));
  }

  private async createProduct(providerId: string, input: ProductInput) {
    await this.assertSlugAvailable(input.slug);
    const status = input.status ?? ProductStatus.draft;
    return this.prisma.product.create({
      data: {
        providerId,
        slug: input.slug.toLowerCase(),
        titleFa: input.titleFa,
        titleEn: input.titleEn,
        shortDescriptionFa: input.shortDescriptionFa,
        shortDescriptionEn: input.shortDescriptionEn,
        descriptionFa: input.descriptionFa,
        descriptionEn: input.descriptionEn,
        brandFa: input.brandFa,
        brandEn: input.brandEn,
        categoryId: input.categoryId,
        status,
        coverImagePath: input.coverImagePath,
        imagesJson: input.imagesJson ?? [],
        specsJson: (input.specsJson ?? {}) as Prisma.InputJsonValue,
        badgesJson: input.badgesJson ?? [],
        listedAt: status === ProductStatus.published ? new Date() : null,
        variants: {
          create: input.variants.map((v, i) => ({
            sku: v.sku,
            labelFa: v.labelFa,
            labelEn: v.labelEn,
            packageSize: v.packageSize,
            priceToman: v.priceToman,
            oldPriceToman: v.oldPriceToman,
            stock: v.stock,
            isDefault: v.isDefault ?? i === 0,
          })),
        },
      },
      include: productInclude,
    });
  }

  async meUpdate(auth: OwnershipActor, idOrSlug: string, input: ProductInput) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    if (input.slug.toLowerCase() !== existing.slug) {
      await this.assertSlugAvailable(input.slug, existing.id);
    }
    if (input.version != null && input.version !== existing.version) {
      throw conflict('Product version mismatch.');
    }
    const status = input.status ?? existing.status;
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.product.updateMany({
        where: { id: existing.id, version: existing.version },
        data: {
          slug: input.slug.toLowerCase(),
          titleFa: input.titleFa,
          titleEn: input.titleEn,
          shortDescriptionFa: input.shortDescriptionFa,
          shortDescriptionEn: input.shortDescriptionEn,
          descriptionFa: input.descriptionFa,
          descriptionEn: input.descriptionEn,
          brandFa: input.brandFa,
          brandEn: input.brandEn,
          categoryId: input.categoryId,
          status,
          coverImagePath: input.coverImagePath,
          imagesJson: input.imagesJson ?? [],
          specsJson: (input.specsJson ?? {}) as Prisma.InputJsonValue,
          badgesJson: input.badgesJson ?? [],
          listedAt:
            status === ProductStatus.published
              ? (existing.listedAt ?? new Date())
              : existing.listedAt,
          version: { increment: 1 },
        },
      });
      if (result.count === 0) {
        throw conflict('Product version mismatch.');
      }
      await tx.productVariant.deleteMany({ where: { productId: existing.id } });
      await tx.productVariant.createMany({
        data: input.variants.map((v, i) => ({
          productId: existing.id,
          sku: v.sku,
          labelFa: v.labelFa,
          labelEn: v.labelEn,
          packageSize: v.packageSize,
          priceToman: v.priceToman,
          oldPriceToman: v.oldPriceToman ?? null,
          stock: v.stock,
          isDefault: v.isDefault ?? i === 0,
        })),
      });
      return tx.product.findUniqueOrThrow({
        where: { id: existing.id },
        include: productInclude,
      });
    });
    return mapProductDetail(updated);
  }

  async meDelete(auth: OwnershipActor, idOrSlug: string) {
    const existing = await this.findOwnedByLookup(auth, idOrSlug);
    await this.prisma.product.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), status: ProductStatus.archived },
    });
  }

  async adminList(query: ProductListQuery) {
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.ProductWhereInput = {
      ...softDeleteActive,
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.q
        ? {
            OR: [
              { titleFa: { contains: query.q, mode: 'insensitive' } },
              { slug: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapProductDetail),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminGet(idOrSlug: string) {
    const product = await this.findAnyByLookup(idOrSlug);
    return mapProductDetail(product);
  }

  async adminCreate(input: ProductInput & { providerId: string }) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: input.providerId },
    });
    if (!provider) {
      throw validation(
        [{ field: 'providerId', code: 'not_found' }],
        'Provider not found.',
      );
    }
    return mapProductDetail(await this.createProduct(input.providerId, input));
  }

  async adminUpdate(
    idOrSlug: string,
    input: ProductInput & { providerId?: string },
  ) {
    const existing = await this.findAnyByLookup(idOrSlug);
    const authStub: OwnershipActor = {
      role: 'admin',
      userId: '',
      providerId: input.providerId ?? existing.providerId,
    };
    return this.meUpdate(authStub, existing.id, input);
  }

  async adminDelete(idOrSlug: string) {
    const existing = await this.findAnyByLookup(idOrSlug);
    const authStub: OwnershipActor = {
      role: 'admin',
      userId: '',
      providerId: existing.providerId,
    };
    await this.meDelete(authStub, existing.id);
  }

  private async listScoped(
    providerId: string,
    query: ProductListQuery,
  ): Promise<PageEnvelope<ReturnType<typeof mapProductDetail>>> {
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where: Prisma.ProductWhereInput = {
      providerId,
      ...softDeleteActive,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? { titleFa: { contains: query.q, mode: 'insensitive' } }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapProductDetail),
      total,
      query.page,
      query.pageSize,
    );
  }

  private async findPublishedByLookup(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Product not found.');
    }
    const product = await this.prisma.product.findFirst({
      where: {
        ...idOrSlugWhere(normalized),
        ...softDeleteActive,
        status: ProductStatus.published,
      },
      include: productInclude,
    });
    if (!product) {
      throw notFound('Product not found.');
    }
    return product;
  }

  private async findAnyByLookup(idOrSlug: string) {
    const normalized = normalizeLookupId(idOrSlug);
    if (!normalized) {
      throw notFound('Product not found.');
    }
    const product = await this.prisma.product.findFirst({
      where: { ...idOrSlugWhere(normalized), ...softDeleteActive },
      include: productInclude,
    });
    if (!product) {
      throw notFound('Product not found.');
    }
    return product;
  }

  private async findOwnedByLookup(auth: OwnershipActor, idOrSlug: string) {
    const product = await this.findAnyByLookup(idOrSlug);
    assertOwnOrAdmin(auth, { providerId: product.providerId });
    return product;
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.product.findFirst({
      where: {
        slug: slug.toLowerCase(),
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw conflict('Product slug already exists.');
    }
  }
}

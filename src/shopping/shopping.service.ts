import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { conflict, notFound, validation } from '../common/problems/problem';
import { omitNullish, toIso } from '../common/utils/omit-nullish';

@Injectable()
export class ShoppingService {
  constructor(private readonly prisma: PrismaService) {}

  async listFavorites(userId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((f) => ({
      id: f.id,
      type: f.entityType,
      entityId: f.entityId,
      createdAt: toIso(f.createdAt),
    }));
  }

  async addFavorite(userId: string, type: string, entityId: string) {
    await this.assertEntityExists(type, entityId);
    try {
      const fav = await this.prisma.favorite.create({
        data: { userId, entityType: type, entityId },
      });
      return { id: fav.id, type, entityId, createdAt: toIso(fav.createdAt) };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw conflict('Favorite already exists.');
      }
      throw err;
    }
  }

  async removeFavorite(userId: string, type: string, entityId: string) {
    const result = await this.prisma.favorite.deleteMany({
      where: { userId, entityType: type, entityId },
    });
    if (result.count === 0) {
      throw notFound('Favorite not found.');
    }
  }

  async getCart(userId: string) {
    const lines = await this.prisma.cartLine.findMany({
      where: { userId },
      include: { variant: { include: { product: true } } },
    });
    let subtotalToman = 0;
    const mapped = lines.map((line) => {
      const unit = line.variant?.priceToman ?? 0;
      const inStock = (line.variant?.stock ?? 0) >= line.quantity;
      subtotalToman += unit * line.quantity;
      return omitNullish({
        id: line.id,
        productId: line.productId,
        variantId: line.variantId ?? undefined,
        title: line.variant?.product.titleFa ?? '',
        quantity: line.quantity,
        unitPriceToman: unit,
        inStock,
      });
    });
    return { version: 1, lines: mapped, subtotalToman };
  }

  async upsertCartLine(
    userId: string,
    input: { productId: string; variantId?: string; quantity: number },
  ) {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        productId: input.productId,
        ...(input.variantId ? { id: input.variantId } : { isDefault: true }),
      },
    });
    if (!variant) {
      throw notFound('Product variant not found.');
    }
    if (variant.stock < input.quantity) {
      throw conflict('Insufficient stock.');
    }
    await this.prisma.cartLine.upsert({
      where: {
        userId_productId_variantId: {
          userId,
          productId: input.productId,
          variantId: variant.id,
        },
      },
      create: {
        userId,
        productId: input.productId,
        variantId: variant.id,
        quantity: input.quantity,
      },
      update: { quantity: input.quantity },
    });
    return this.getCart(userId);
  }

  async removeCartLine(userId: string, lineId: string) {
    const result = await this.prisma.cartLine.deleteMany({
      where: { id: lineId, userId },
    });
    if (result.count === 0) {
      throw notFound('Cart line not found.');
    }
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    await this.prisma.cartLine.deleteMany({ where: { userId } });
    return this.getCart(userId);
  }

  async listAdoption(userId: string) {
    const rows = await this.prisma.adoptionSave.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({ petId: r.petId, savedAt: toIso(r.createdAt) }));
  }

  async saveAdoption(userId: string, petId: string) {
    const pet = await this.prisma.pet.findFirst({
      where: { id: petId, deletedAt: null, kind: 'adoption' },
    });
    if (!pet) {
      throw notFound('Adoption pet not found.');
    }
    await this.prisma.adoptionSave.upsert({
      where: { userId_petId: { userId, petId } },
      create: { userId, petId },
      update: {},
    });
    return this.listAdoption(userId);
  }

  async removeAdoption(userId: string, petId: string) {
    await this.prisma.adoptionSave.deleteMany({ where: { userId, petId } });
    return this.listAdoption(userId);
  }

  private async assertEntityExists(type: string, entityId: string) {
    switch (type) {
      case 'product': {
        const p = await this.prisma.product.findFirst({
          where: { id: entityId, deletedAt: null },
        });
        if (!p) {
          throw notFound('Product not found.');
        }
        break;
      }
      case 'pet': {
        const p = await this.prisma.pet.findFirst({
          where: { id: entityId, deletedAt: null },
        });
        if (!p) {
          throw notFound('Pet not found.');
        }
        break;
      }
      case 'shelter': {
        const s = await this.prisma.shelter.findFirst({
          where: { id: entityId, deletedAt: null },
        });
        if (!s) {
          throw notFound('Shelter not found.');
        }
        break;
      }
      case 'blog': {
        const b = await this.prisma.blogPost.findFirst({
          where: { id: entityId, deletedAt: null },
        });
        if (!b) {
          throw notFound('Blog post not found.');
        }
        break;
      }
      default:
        throw validation([{ field: 'type', code: 'invalid' }]);
    }
  }
}

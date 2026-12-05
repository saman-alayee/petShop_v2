import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentAuth } from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { ShoppingService } from './shopping.service';

const cartLineSchema = z
  .object({
    productId: z.string().min(1),
    variantId: z.string().optional(),
    quantity: z.number().int().min(1).max(999),
  })
  .strict();

@Controller('me/favorites')
export class FavoritesController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get()
  list(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.listFavorites(auth.userId);
  }

  @Put(':type/:entityId')
  add(
    @CurrentAuth() auth: AccessClaims,
    @Param('type') type: string,
    @Param('entityId') entityId: string,
  ) {
    return this.shopping.addFavorite(auth.userId, type, entityId);
  }

  @Delete(':type/:entityId')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('type') type: string,
    @Param('entityId') entityId: string,
  ) {
    await this.shopping.removeFavorite(auth.userId, type, entityId);
    return { ok: true };
  }
}

@Controller('me/cart')
export class CartController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.getCart(auth.userId);
  }

  @Put()
  upsert(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.shopping.upsertCartLine(
      auth.userId,
      cartLineSchema.parse(body),
    );
  }

  @Delete(':lineId')
  removeLine(
    @CurrentAuth() auth: AccessClaims,
    @Param('lineId') lineId: string,
  ) {
    return this.shopping.removeCartLine(auth.userId, lineId);
  }

  @Delete()
  clear(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.clearCart(auth.userId);
  }
}

@Controller('me/adoption-list')
export class AdoptionListController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get()
  list(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.listAdoption(auth.userId);
  }

  @Put(':petId')
  save(@CurrentAuth() auth: AccessClaims, @Param('petId') petId: string) {
    return this.shopping.saveAdoption(auth.userId, petId);
  }

  @Delete(':petId')
  remove(@CurrentAuth() auth: AccessClaims, @Param('petId') petId: string) {
    return this.shopping.removeAdoption(auth.userId, petId);
  }
}

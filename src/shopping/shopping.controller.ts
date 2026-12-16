import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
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

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست علاقه‌مندی‌های من',
    description:
      'موارد ذخیره‌شده را برای حساب واردشده برمی‌گرداند.\n\nتوکن Bearer لازم است.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.listFavorites(auth.userId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'افزودن به علاقه‌مندی‌ها',
    description:
      'مورد مشخص را بر اساس نوع و شناسه به فهرست علاقه‌مندی‌های کاربر واردشده اضافه می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Put(':type/:entityId')
  add(
    @CurrentAuth() auth: AccessClaims,
    @Param('type') type: string,
    @Param('entityId') entityId: string,
  ) {
    return this.shopping.addFavorite(auth.userId, type, entityId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف از علاقه‌مندی‌ها',
    description:
      'مورد مشخص را بر اساس نوع و شناسه از علاقه‌مندی‌های کاربر واردشده حذف می‌کند.\n\nتوکن Bearer لازم است.',
  })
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

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'مشاهدهٔ سبد خرید',
    description:
      'اقلام و وضعیت سبد خرید کاربر واردشده را برمی‌گرداند.\n\nتوکن Bearer لازم است.',
  })
  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.getCart(auth.userId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'افزودن یا تغییر تعداد قلم سبد',
    description:
      'قلم مربوط به محصول و گزینهٔ انتخاب‌شده را اضافه می‌کند یا تعداد آن را به مقدار ورودی تغییر می‌دهد.\n\nتوکن Bearer لازم است.',
  })
  @Put()
  upsert(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.shopping.upsertCartLine(
      auth.userId,
      cartLineSchema.parse(body),
    );
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف یک قلم از سبد',
    description:
      'قلم مشخص را با شناسهٔ ردیف سبد از سبد خرید کاربر واردشده حذف می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Delete(':lineId')
  removeLine(
    @CurrentAuth() auth: AccessClaims,
    @Param('lineId') lineId: string,
  ) {
    return this.shopping.removeCartLine(auth.userId, lineId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'خالی کردن سبد خرید',
    description:
      'همهٔ اقلام سبد خرید کاربر واردشده را حذف می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Delete()
  clear(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.clearCart(auth.userId);
  }
}

@Controller('me/adoption-list')
export class AdoptionListController {
  constructor(private readonly shopping: ShoppingService) {}

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست آگهی‌های فرزندخواندگی ذخیره‌شده',
    description:
      'آگهی‌های فرزندخواندگی ذخیره‌شده برای کاربر واردشده را برمی‌گرداند.\n\nتوکن Bearer لازم است.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims) {
    return this.shopping.listAdoption(auth.userId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ذخیرهٔ آگهی فرزندخواندگی',
    description:
      'آگهی حیوان مشخص را برای مراجعهٔ بعدی به فهرست شخصی کاربر اضافه می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Put(':petId')
  save(@CurrentAuth() auth: AccessClaims, @Param('petId') petId: string) {
    return this.shopping.saveAdoption(auth.userId, petId);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف آگهی ذخیره‌شدهٔ فرزندخواندگی',
    description:
      'آگهی مشخص را از فهرست فرزندخواندگی شخصی کاربر حذف می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Delete(':petId')
  remove(@CurrentAuth() auth: AccessClaims, @Param('petId') petId: string) {
    return this.shopping.removeAdoption(auth.userId, petId);
  }
}

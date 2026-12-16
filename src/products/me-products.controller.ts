import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import {
  productInputSchema,
  productListQuerySchema,
} from './dto/products.schemas';
import { ProductsService } from './products.service';

@Controller('me/products')
export class MeProductsController {
  constructor(private readonly products: ProductsService) {}

  @RequirePermissions('products.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست محصولات فضای کاری',
    description:
      'محصولات فضای کاری کاربر را برای پنل ارائه‌دهنده، همراه با صفحه‌بندی، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `products.read`.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.products.meList(auth, productListQuerySchema.parse(query));
  }

  @RequirePermissions('products.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات محصول فضای کاری',
    description:
      'جزئیات محصول متعلق به فضای کاری کاربر را برای مشاهده یا تکمیل فرم ویرایش برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `products.read`.',
  })
  @Get(':idOrSlug')
  get(@CurrentAuth() auth: AccessClaims, @Param('idOrSlug') idOrSlug: string) {
    return this.products.meGet(auth, idOrSlug);
  }

  @RequirePermissions('products.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت محصول در فضای کاری',
    description:
      'محصول و گزینه‌های فروش آن را با مالکیت فضای کاری کاربر ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.create`.',
  })
  @Post()
  create(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.products.meCreate(auth, productInputSchema.parse(body));
  }

  @RequirePermissions('products.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش محصول فضای کاری',
    description:
      'اطلاعات و گزینه‌های فروش محصول متعلق به فضای کاری کاربر را به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.update`.',
  })
  @Put(':idOrSlug')
  update(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
    @Body() body: unknown,
  ) {
    return this.products.meUpdate(
      auth,
      idOrSlug,
      productInputSchema.parse(body),
    );
  }

  @RequirePermissions('products.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف محصول فضای کاری',
    description:
      'محصول متعلق به فضای کاری کاربر را به‌صورت منطقی از کاتالوگ فعال خارج می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
  ) {
    await this.products.meDelete(auth, idOrSlug);
    return { ok: true };
  }
}

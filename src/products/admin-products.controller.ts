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
import { z } from 'zod';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import {
  productInputSchema,
  productListQuerySchema,
} from './dto/products.schemas';
import { ProductsService } from './products.service';

const adminCreateSchema = productInputSchema.extend({
  providerId: z.string().min(1),
});
const adminUpdateSchema = productInputSchema.extend({
  providerId: z.string().min(1).optional(),
});

@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @RequirePermissions('products.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست محصولات برای مدیریت',
    description:
      'محصولات سامانه را برای پنل مدیریت، همراه با صفحه‌بندی و فیلترهای کاتالوگ، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `products.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.products.adminList(productListQuerySchema.parse(query));
  }

  @RequirePermissions('products.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات محصول برای مدیریت',
    description:
      'محصول مشخص و گزینه‌های فروش آن را برای بررسی یا ویرایش مدیریتی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `products.read`.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.products.adminGet(idOrSlug);
  }

  @RequirePermissions('products.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت محصول برای یک ارائه‌دهنده',
    description:
      'محصول و گزینه‌های فروش آن را برای ارائه‌دهندهٔ تعیین‌شده در ورودی ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.create`.',
  })
  @Post()
  create(@Body() body: unknown) {
    return this.products.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('products.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش مدیریتی محصول',
    description:
      'اطلاعات و گزینه‌های فروش محصول مشخص را برای مدیریت کاتالوگ به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.update`.',
  })
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.products.adminUpdate(idOrSlug, adminUpdateSchema.parse(body));
  }

  @RequirePermissions('products.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف مدیریتی محصول',
    description:
      'محصول مشخص را به‌صورت منطقی از کاتالوگ فعال خارج می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `products.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.products.adminDelete(idOrSlug);
    return { ok: true };
  }
}

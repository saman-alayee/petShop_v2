import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { productListQuerySchema } from './dto/products.schemas';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @ApiOperation({
    summary: 'فهرست محصولات عمومی',
    description:
      'محصولات منتشرشده را برای ویترین همراه با فیلتر و صفحه‌بندی برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.products.listPublic(productListQuerySchema.parse(query));
  }

  @Public()
  @ApiOperation({
    summary: 'پیشنهاد محصولات مرتبط',
    description:
      'محصولات مرتبط با محصول مشخص را برای نمایش در صفحهٔ محصول برمی‌گرداند. تعداد نتایج با `limit` قابل تنظیم است.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug/related')
  related(@Param('idOrSlug') idOrSlug: string, @Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 8;
    return this.products.relatedPublic(
      idOrSlug,
      Number.isFinite(parsed) ? parsed : 8,
    );
  }

  @Public()
  @ApiOperation({
    summary: 'جزئیات عمومی محصول',
    description:
      'اطلاعات محصول منتشرشده، گزینه‌ها و قیمت‌های آن را با شناسه یا نامک برای صفحهٔ محصول برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.products.getPublic(idOrSlug);
  }
}

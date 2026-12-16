import { Controller, Get } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { CategoriesService } from './categories.service';

@Controller('catalog')
export class CatalogCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @ApiOperation({
    summary: 'دسته‌بندی محصولات',
    description:
      'دسته‌های کاتالوگ و تعداد محصولات مربوط را برای منوی دسته‌بندی یا فیلتر فروشگاه برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('categories')
  listCategories() {
    return this.categories.listProductCategories();
  }

  @Public()
  @ApiOperation({
    summary: 'گونه‌های حیوانات',
    description:
      'فهرست گونه‌ها و تعداد آگهی‌های مرتبط را برای فیلتر فهرست حیوانات برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('species')
  listSpecies() {
    return this.categories.listSpeciesFacets();
  }

  @Public()
  @ApiOperation({
    summary: 'شهرهای پناهگاه‌ها',
    description:
      'شهرهای دارای پناهگاه فعال را برای فیلتر جغرافیایی برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('cities')
  listCities() {
    return this.categories.listCities();
  }
}

@Controller('blog')
export class BlogCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @ApiOperation({
    summary: 'دسته‌های مقالات',
    description:
      'دسته‌های مقاله و تعداد نوشته‌های منتشرشده در هر دسته را برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('categories')
  listBlogCategories() {
    return this.categories.listBlogCategories();
  }
}

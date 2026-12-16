import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { PetsService } from './pets.service';

@Controller('pets')
export class PetsController {
  constructor(private readonly pets: PetsService) {}

  @Public()
  @ApiOperation({
    summary: 'فهرست آگهی‌های عمومی حیوانات',
    description:
      'آگهی‌های موجود را مطابق فیلترهای فهرست عمومی و صفحه‌بندی برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.pets.listPublic(query);
  }

  @Public()
  @ApiOperation({
    summary: 'جزئیات آگهی حیوان',
    description:
      'اطلاعات آگهی حیوان را با شناسه یا نامک برای صفحهٔ عمومی آگهی برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.pets.getPublic(idOrSlug);
  }
}

import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Public } from '../auth/decorators/auth.decorators';
import { SheltersService } from './shelters.service';

@Controller('shelters')
export class SheltersController {
  constructor(private readonly shelters: SheltersService) {}

  @Public()
  @ApiOperation({
    summary: 'فهرست عمومی پناهگاه‌ها',
    description:
      'پناهگاه‌های فعال را برای صفحهٔ فهرست همراه با فیلترهای موجود و صفحه‌بندی برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.shelters.listPublic(query);
  }

  @Public()
  @ApiOperation({
    summary: 'آگهی‌های مرتبط با پناهگاه',
    description:
      'آگهی‌های حیوانات پناهگاه مشخص را برای صفحهٔ پناهگاه، همراه با صفحه‌بندی، برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug/pets')
  pets(@Param('idOrSlug') idOrSlug: string, @Query() query: unknown) {
    return this.shelters.listPetsPublic(idOrSlug, query);
  }

  @Public()
  @ApiOperation({
    summary: 'جزئیات عمومی پناهگاه',
    description:
      'اطلاعات پناهگاه فعال را با شناسه یا نامک برای صفحهٔ عمومی نمایش می‌دهد.\n\nدسترسی عمومی.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.shelters.getPublic(idOrSlug);
  }
}

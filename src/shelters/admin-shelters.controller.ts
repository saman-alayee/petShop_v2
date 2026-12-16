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
import { shelterInputSchema } from './dto/shelters.schemas';
import { SheltersService } from './shelters.service';

const adminCreateSchema = shelterInputSchema.extend({
  providerId: z.string().min(1),
});

@Controller('admin/shelters')
export class AdminSheltersController {
  constructor(private readonly shelters: SheltersService) {}

  @RequirePermissions('shelters.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست پناهگاه‌ها برای مدیریت',
    description:
      'رکوردهای پناهگاه‌ها را برای پنل مدیریت، همراه با صفحه‌بندی، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.shelters.adminList(query);
  }

  @RequirePermissions('shelters.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات پناهگاه برای مدیریت',
    description:
      'مشخصات پناهگاه مشخص را برای بررسی یا ویرایش مدیریتی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.read`.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.shelters.adminGet(idOrSlug);
  }

  @RequirePermissions('shelters.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت مدیریتی پناهگاه',
    description:
      'رکورد پناهگاه را برای ارائه‌دهندهٔ تعیین‌شده در ورودی ایجاد می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.create`.',
  })
  @Post()
  create(@Body() body: unknown) {
    return this.shelters.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('shelters.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش مدیریتی پناهگاه',
    description:
      'مشخصات پناهگاه موجود را با شناسه یا نامک به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.update`.',
  })
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.shelters.adminUpdate(idOrSlug, shelterInputSchema.parse(body));
  }

  @RequirePermissions('shelters.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف مدیریتی پناهگاه',
    description:
      'پناهگاه مشخص را به‌صورت منطقی حذف می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.shelters.adminDelete(idOrSlug);
    return { ok: true };
  }
}

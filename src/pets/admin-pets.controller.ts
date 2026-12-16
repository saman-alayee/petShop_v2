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
import { petInputSchema } from './dto/pets.schemas';
import { PetsService } from './pets.service';

const adminCreateSchema = petInputSchema.and(
  z.object({ providerId: z.string().min(1) }),
);

@Controller('admin/pets')
export class AdminPetsController {
  constructor(private readonly pets: PetsService) {}

  @RequirePermissions('pets.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست آگهی‌ها برای مدیریت',
    description:
      'آگهی‌های حیوانات را برای پنل مدیریت، همراه با صفحه‌بندی، برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.pets.adminList(query);
  }

  @RequirePermissions('pets.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات آگهی برای مدیریت',
    description:
      'اطلاعات آگهی حیوان مشخص را برای بررسی یا ویرایش مدیریتی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.read`.',
  })
  @Get(':idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string) {
    return this.pets.adminGet(idOrSlug);
  }

  @RequirePermissions('pets.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت مدیریتی آگهی حیوان',
    description:
      'یک آگهی فروش یا فرزندخواندگی را برای ارائه‌دهندهٔ تعیین‌شده در ورودی ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.create`.',
  })
  @Post()
  create(@Body() body: unknown) {
    return this.pets.adminCreate(adminCreateSchema.parse(body));
  }

  @RequirePermissions('pets.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش مدیریتی آگهی حیوان',
    description:
      'آگهی حیوان مشخص را با شناسه یا نامک به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.update`.',
  })
  @Put(':idOrSlug')
  update(@Param('idOrSlug') idOrSlug: string, @Body() body: unknown) {
    return this.pets.adminUpdate(idOrSlug, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف مدیریتی آگهی حیوان',
    description:
      'آگهی حیوان مشخص را به‌صورت منطقی حذف می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(@Param('idOrSlug') idOrSlug: string) {
    await this.pets.adminDelete(idOrSlug);
    return { ok: true };
  }
}

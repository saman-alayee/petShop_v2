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
import { petInputSchema } from './dto/pets.schemas';
import { PetsService } from './pets.service';

@Controller('me/pets')
export class MePetsController {
  constructor(private readonly pets: PetsService) {}

  @RequirePermissions('pets.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست آگهی‌های فضای کاری',
    description:
      'آگهی‌های حیوانات فضای کاری کاربر را برای پنل ارائه‌دهنده برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.read`.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.pets.meList(auth, query);
  }

  @RequirePermissions('pets.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات آگهی فضای کاری',
    description:
      'اطلاعات آگهی حیوان متعلق به فضای کاری کاربر را برای مشاهده یا ویرایش برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.read`.',
  })
  @Get(':idOrSlug')
  get(@CurrentAuth() auth: AccessClaims, @Param('idOrSlug') idOrSlug: string) {
    return this.pets.meGet(auth, idOrSlug);
  }

  @RequirePermissions('pets.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت آگهی حیوان',
    description:
      'آگهی فروش یا فرزندخواندگی را در فضای کاری کاربر ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.create`.',
  })
  @Post()
  create(@CurrentAuth() auth: AccessClaims, @Body() body: unknown) {
    return this.pets.meCreate(auth, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش آگهی حیوان',
    description:
      'اطلاعات آگهی موجود متعلق به فضای کاری کاربر را با شناسه یا نامک به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.update`.',
  })
  @Put(':idOrSlug')
  update(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
    @Body() body: unknown,
  ) {
    return this.pets.meUpdate(auth, idOrSlug, petInputSchema.parse(body));
  }

  @RequirePermissions('pets.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف آگهی حیوان',
    description:
      'آگهی متعلق به فضای کاری کاربر را به‌صورت منطقی حذف می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `pets.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
  ) {
    await this.pets.meDelete(auth, idOrSlug);
    return { ok: true };
  }
}

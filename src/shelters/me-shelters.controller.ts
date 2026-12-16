import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { shelterInputSchema } from './dto/shelters.schemas';
import { SheltersService } from './shelters.service';

@Controller('me/shelters')
export class MeSheltersController {
  constructor(private readonly shelters: SheltersService) {}

  @RequirePermissions('shelters.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست پناهگاه‌های فضای کاری',
    description:
      'پناهگاه‌های وابسته به فضای کاری کاربر را برای پنل ارائه‌دهنده برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.read`.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.shelters.meList(auth, query);
  }

  @RequirePermissions('shelters.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات پناهگاه فضای کاری',
    description:
      'اطلاعات پناهگاه متعلق به فضای کاری کاربر را برای مشاهده یا ویرایش برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.read`.',
  })
  @Get(':idOrSlug')
  get(@CurrentAuth() auth: AccessClaims, @Param('idOrSlug') idOrSlug: string) {
    return this.shelters.meGet(auth, idOrSlug);
  }

  @RequirePermissions('shelters.update')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ویرایش پناهگاه فضای کاری',
    description:
      'مشخصات پناهگاه متعلق به فضای کاری کاربر را با شناسه یا نامک به‌روز می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.update`.',
  })
  @Put(':idOrSlug')
  update(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
    @Body() body: unknown,
  ) {
    return this.shelters.meUpdate(
      auth,
      idOrSlug,
      shelterInputSchema.parse(body),
    );
  }

  @RequirePermissions('shelters.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'حذف پناهگاه فضای کاری',
    description:
      'پناهگاه متعلق به فضای کاری کاربر را به‌صورت منطقی حذف می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `shelters.delete`.',
  })
  @Delete(':idOrSlug')
  async remove(
    @CurrentAuth() auth: AccessClaims,
    @Param('idOrSlug') idOrSlug: string,
  ) {
    await this.shelters.meDelete(auth, idOrSlug);
    return { ok: true };
  }
}

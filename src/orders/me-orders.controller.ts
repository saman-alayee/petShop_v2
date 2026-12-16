import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { orderTransitionSchema } from './dto/orders.schemas';
import { OrdersService } from './orders.service';

@Controller('me/orders')
export class MeOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست سفارش‌های فضای کاری',
    description:
      'سفارش‌های مربوط به فروشندهٔ فعلی را برای پنل فروش برمی‌گرداند. از فیلتر وضعیت و صفحه‌بندی پشتیبانی می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Get()
  list(@CurrentAuth() auth: AccessClaims, @Query() query: unknown) {
    return this.orders.meList(auth, query);
  }

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات سفارش فضای کاری',
    description:
      'جزئیات سفارش مشخص متعلق به فروشندهٔ فعلی، از جمله اقلام و وضعیت، را برای صفحهٔ سفارش برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Get(':id')
  get(@CurrentAuth() auth: AccessClaims, @Param('id') id: string) {
    return this.orders.meGet(auth, id);
  }

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'تغییر وضعیت سفارش فروشنده',
    description:
      'برای ثبت تغییر وضعیت مجاز سفارش، مانند تأیید یا ارسال. شناسهٔ سفارش و وضعیت مقصد لازم‌اند.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Patch(':id/status')
  transition(
    @CurrentAuth() auth: AccessClaims,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.orders.meTransition(
      auth,
      id,
      orderTransitionSchema.parse(body),
    );
  }
}

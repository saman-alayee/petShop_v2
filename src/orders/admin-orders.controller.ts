import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { orderTransitionSchema } from './dto/orders.schemas';
import { OrdersService } from './orders.service';

@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست سفارش‌ها برای مدیریت',
    description:
      'سفارش‌های کل سامانه را برای پنل مدیریت همراه با صفحه‌بندی و فیلتر وضعیت برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.orders.adminList(query);
  }

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات سفارش برای مدیریت',
    description:
      'سفارش مشخص را با اطلاعات فروشنده، اقلام و وضعیت فعلی برای بررسی مدیریتی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.adminGet(id);
  }

  @RequirePermissions('orders.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'تغییر مدیریتی وضعیت سفارش',
    description:
      'برای ثبت وضعیت جدید سفارش در چرخهٔ مجاز، مانند لغو، تکمیل یا بازپرداخت.\n\nتوکن Bearer لازم است. مجوز لازم `orders.read`.',
  })
  @Patch(':id/status')
  transition(
    @CurrentAuth() auth: AccessClaims,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.orders.adminTransition(
      auth,
      id,
      orderTransitionSchema.parse(body),
    );
  }
}

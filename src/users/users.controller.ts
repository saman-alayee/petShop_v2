import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { UsersService } from './users.service';

@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('users.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست حساب‌های کاربری',
    description:
      'حساب‌ها را با نقش و وضعیت برای پنل مدیریت برمی‌گرداند. از صفحه‌بندی و فیلتر نقش و وضعیت پشتیبانی می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `users.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.users.listUsers(query);
  }

  @RequirePermissions('users.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'به‌روزرسانی حساب کاربری',
    description:
      'برای تغییر وضعیت، نقش، مجوزهای مستقیم یا فضای کاری حساب و در صورت درخواست، ابطال نشست‌ها.\n\nتوکن Bearer لازم است. مجوز لازم `users.read`.',
  })
  @Patch(':id')
  patch(@Param('id') id: string, @Body() body: unknown) {
    return this.users.patchUser(id, body);
  }
}

@Controller('admin/providers')
export class AdminProvidersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('users.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست ارائه‌دهندگان',
    description:
      'فهرست فضاهای کاری ثبت‌شده را برای انتخاب ارائه‌دهنده در فرایندهای مدیریتی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `users.read`.',
  })
  @Get()
  list() {
    return this.users.listProviders();
  }
}

@Controller('admin/sellers')
export class AdminSellersController {
  constructor(private readonly users: UsersService) {}

  @RequirePermissions('sellers.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست فروشندگان',
    description:
      'فروشندگان را به‌همراه آمار محصولات و سفارش‌هایشان برای پنل مدیریت برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `sellers.read`.',
  })
  @Get()
  list() {
    return this.users.listSellers();
  }
}

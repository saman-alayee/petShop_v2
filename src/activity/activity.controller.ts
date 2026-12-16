import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { ActivityService } from './activity.service';

@Controller('admin')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @RequirePermissions('activity.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست فعالیت‌های ثبت‌شده',
    description:
      'فعالیت‌های ثبت‌شدهٔ سامانه را به‌ترتیب جدیدترین و همراه با صفحه‌بندی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `activity.read`.',
  })
  @Get('activity')
  listActivity(@Query() query: unknown) {
    return this.activity.adminActivity(query);
  }

  @RequirePermissions('activity.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'گزارش رخدادهای حسابرسی',
    description:
      'رخدادهای لاگ حسابرسی را برای بررسی کنش‌ها، عامل و موجودیت مرتبط برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `activity.read`.',
  })
  @Get('audit')
  audit(@Query() query: unknown) {
    return this.activity.adminAudit(query);
  }
}

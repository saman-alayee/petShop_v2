import { Controller, Get, Header } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { AnalyticsService } from './analytics.service';

@Controller('admin/analytics')
export class AdminAnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @RequirePermissions('admin.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'آمار کلی پنل مدیریت',
    description:
      'خلاصهٔ شاخص‌های کاتالوگ، سفارش‌ها و درخواست‌های تسویه را برای داشبورد مدیریت برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `admin.read`.',
  })
  @Get()
  get() {
    return this.analytics.adminAnalytics();
  }

  @RequirePermissions('reports.export')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'دانلود گزارش سفارش‌ها',
    description:
      'خروجی CSV گزارش سفارش‌ها را برای دریافت فایل در پنل مدیریت برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `reports.export`.',
  })
  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="analytics-export.csv"')
  async export() {
    return this.analytics.exportCsv();
  }
}

@Controller('me/analytics')
export class MeAnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @RequirePermissions('analytics.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'آمار فضای کاری فعلی',
    description:
      'خلاصهٔ تعداد محصولات و عملکرد مالی سفارش‌های فضای کاری کاربر را برای داشبورد ارائه‌دهنده برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `analytics.read`.',
  })
  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.analytics.meAnalytics(auth);
  }
}

import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  CurrentAuth,
  Public,
  RequirePermissions,
} from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { createReportSchema } from './dto/moderation.schemas';
import { ModerationService } from './moderation.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly moderation: ModerationService) {}

  @Public()
  @ApiOperation({
    summary: 'ثبت گزارش محتوا',
    description:
      'برای گزارش یک محتوا یا آگهی، نوع و شناسهٔ هدف، دلیل و در صورت نیاز توضیحات را بفرستید.\n\nدسترسی عمومی.',
  })
  @Post()
  create(@Body() body: unknown, @CurrentAuth() auth?: AccessClaims) {
    return this.moderation.createReport(createReportSchema.parse(body), auth);
  }
}

@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly moderation: ModerationService) {}

  @RequirePermissions('reports.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'فهرست گزارش‌های محتوا',
    description:
      'گزارش‌های ثبت‌شده را با صفحه‌بندی و فیلتر نوع و وضعیت برای رسیدگی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `reports.read`.',
  })
  @Get()
  list(@Query() query: unknown) {
    return this.moderation.listReports(query);
  }

  @RequirePermissions('reports.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'جزئیات گزارش محتوا',
    description:
      'یک گزارش مشخص و وضعیت مرتبط با محتوای گزارش‌شده را برای بررسی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `reports.read`.',
  })
  @Get(':id')
  get(@Param('id') id: string) {
    return this.moderation.getReport(id);
  }

  @RequirePermissions('moderation.assign')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ارجاع گزارش به مسئول رسیدگی',
    description:
      'مسئول رسیدگی به گزارش را با شناسهٔ کاربر تعیین می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `moderation.assign`.',
  })
  @Put(':id/assignment')
  assign(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.moderation.assignReport(id, body, auth);
  }

  @RequirePermissions('moderation.decide')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت تصمیم دربارهٔ گزارش',
    description:
      'نتیجهٔ رسیدگی و یادداشت تصمیم را روی گزارش مشخص ثبت می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `moderation.decide`.',
  })
  @Put(':id/decision')
  decide(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.moderation.decideReport(id, body, auth);
  }
}

@Controller('admin/moderation')
export class AdminModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @RequirePermissions('moderation.read')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'صف رسیدگی به محتوا',
    description:
      'گزارش‌ها و تعداد آن‌ها بر اساس وضعیت را برای داشبورد رسیدگی برمی‌گرداند.\n\nتوکن Bearer لازم است. مجوز لازم `moderation.read`.',
  })
  @Get()
  queue(@Query() query: unknown) {
    return this.moderation.moderationQueue(query);
  }

  @RequirePermissions('moderation.decide')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'به‌روزرسانی وضعیت نظارت بر محتوا',
    description:
      'وضعیت نمایش محتوای مشخص را در سوابق نظارت ثبت یا به‌روزرسانی می‌کند.\n\nتوکن Bearer لازم است. مجوز لازم `moderation.decide`.',
  })
  @Put('content-state')
  setState(@Body() body: unknown, @CurrentAuth() auth: AccessClaims) {
    return this.moderation.setContentState(body, auth);
  }

  @RequirePermissions('moderation.restore')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'بازگرداندن وضعیت نمایش محتوا',
    description:
      'وضعیت نظارت بر محتوای مشخص را به قابل نمایش تغییر می‌دهد.\n\nتوکن Bearer لازم است. مجوز لازم `moderation.restore`.',
  })
  @Post('restore')
  restore(@Body() body: unknown, @CurrentAuth() auth: AccessClaims) {
    return this.moderation.restoreContent(body, auth);
  }
}

import { Controller, Get, Header } from '@nestjs/common';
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
  @Get()
  get() {
    return this.analytics.adminAnalytics();
  }

  @RequirePermissions('reports.export')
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
  @Get()
  get(@CurrentAuth() auth: AccessClaims) {
    return this.analytics.meAnalytics(auth);
  }
}

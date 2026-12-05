import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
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
  @Post()
  create(@Body() body: unknown, @CurrentAuth() auth?: AccessClaims) {
    return this.moderation.createReport(createReportSchema.parse(body), auth);
  }
}

@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly moderation: ModerationService) {}

  @RequirePermissions('reports.read')
  @Get()
  list(@Query() query: unknown) {
    return this.moderation.listReports(query);
  }

  @RequirePermissions('reports.read')
  @Get(':id')
  get(@Param('id') id: string) {
    return this.moderation.getReport(id);
  }

  @RequirePermissions('moderation.assign')
  @Put(':id/assignment')
  assign(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.moderation.assignReport(id, body, auth);
  }

  @RequirePermissions('moderation.decide')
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
  @Get()
  queue(@Query() query: unknown) {
    return this.moderation.moderationQueue(query);
  }

  @RequirePermissions('moderation.decide')
  @Put('content-state')
  setState(@Body() body: unknown, @CurrentAuth() auth: AccessClaims) {
    return this.moderation.setContentState(body, auth);
  }

  @RequirePermissions('moderation.restore')
  @Post('restore')
  restore(@Body() body: unknown, @CurrentAuth() auth: AccessClaims) {
    return this.moderation.restoreContent(body, auth);
  }
}

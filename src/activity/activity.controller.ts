import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/decorators/auth.decorators';
import { ActivityService } from './activity.service';

@Controller('admin')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @RequirePermissions('activity.read')
  @Get('activity')
  listActivity(@Query() query: unknown) {
    return this.activity.adminActivity(query);
  }

  @RequirePermissions('activity.read')
  @Get('audit')
  audit(@Query() query: unknown) {
    return this.activity.adminAudit(query);
  }
}

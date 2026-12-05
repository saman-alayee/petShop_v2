import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import {
  AdminModerationController,
  AdminReportsController,
  ReportsController,
} from './moderation.controller';
import { ModerationService } from './moderation.service';

@Module({
  imports: [AuditModule],
  controllers: [
    ReportsController,
    AdminReportsController,
    AdminModerationController,
  ],
  providers: [ModerationService],
})
export class ModerationModule {}

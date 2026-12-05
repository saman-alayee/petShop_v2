import { Module } from '@nestjs/common';
import {
  AnswersController,
  EngagementController,
} from './engagement.controller';
import { EngagementService } from './engagement.service';

@Module({
  controllers: [EngagementController, AnswersController],
  providers: [EngagementService],
})
export class EngagementModule {}

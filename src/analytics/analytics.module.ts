import { Module } from '@nestjs/common';
import {
  AdminAnalyticsController,
  MeAnalyticsController,
} from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  controllers: [AdminAnalyticsController, MeAnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}

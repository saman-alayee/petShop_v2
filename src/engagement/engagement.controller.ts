import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CurrentAuth, Public } from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { EngagementService } from './engagement.service';

@Controller('content/:type/:id')
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  @Public()
  @ApiOperation({
    summary: 'دیدگاه‌های محتوا',
    description:
      'دیدگاه‌های ثبت‌شده برای نوع محتوا و شناسهٔ مشخص را برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('comments')
  listComments(@Param('type') type: string, @Param('id') id: string) {
    return this.engagement.listComments(type, id);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت دیدگاه روی محتوا',
    description:
      'متن دیدگاه را با هویت کاربر واردشده برای محتوای مشخص ثبت می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Post('comments')
  createComment(
    @Param('type') type: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.engagement.createComment(type, id, body, auth);
  }

  @Public()
  @ApiOperation({
    summary: 'پرسش‌ها و پاسخ‌های محتوا',
    description:
      'پرسش‌های مربوط به محتوای مشخص را همراه با پاسخ‌های ثبت‌شده برمی‌گرداند.\n\nدسترسی عمومی.',
  })
  @Get('questions')
  listQuestions(@Param('type') type: string, @Param('id') id: string) {
    return this.engagement.listQuestions(type, id);
  }

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت پرسش روی محتوا',
    description:
      'متن پرسش را با هویت کاربر واردشده برای محتوای مشخص ثبت می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Post('questions')
  createQuestion(
    @Param('type') type: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.engagement.createQuestion(type, id, body, auth);
  }
}

@Controller('content/questions/:questionId/answers')
export class AnswersController {
  constructor(private readonly engagement: EngagementService) {}

  @ApiBearerAuth()
  @ApiOperation({
    summary: 'ثبت پاسخ برای یک پرسش',
    description:
      'متن پاسخ را برای شناسهٔ پرسش مشخص ثبت می‌کند.\n\nتوکن Bearer لازم است.',
  })
  @Post()
  create(
    @Param('questionId') questionId: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.engagement.createAnswer(questionId, body, auth);
  }
}

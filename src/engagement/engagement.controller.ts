import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentAuth, Public } from '../auth/decorators/auth.decorators';
import type { AccessClaims } from '../auth/services/token.service';
import { EngagementService } from './engagement.service';

@Controller('content/:type/:id')
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  @Public()
  @Get('comments')
  listComments(@Param('type') type: string, @Param('id') id: string) {
    return this.engagement.listComments(type, id);
  }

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
  @Get('questions')
  listQuestions(@Param('type') type: string, @Param('id') id: string) {
    return this.engagement.listQuestions(type, id);
  }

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

  @Post()
  create(
    @Param('questionId') questionId: string,
    @Body() body: unknown,
    @CurrentAuth() auth: AccessClaims,
  ) {
    return this.engagement.createAnswer(questionId, body, auth);
  }
}

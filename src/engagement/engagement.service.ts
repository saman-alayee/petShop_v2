import { Injectable } from '@nestjs/common';
import { ReportTargetType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { validation } from '../common/problems/problem';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import type { AccessClaims } from '../auth/services/token.service';
import { z } from 'zod';

const commentInputSchema = z.object({ text: z.string().min(1).max(5000) });
const questionInputSchema = z.object({ body: z.string().min(1).max(5000) });
const answerInputSchema = z.object({ body: z.string().min(1).max(5000) });

const TYPE_MAP: Record<string, ReportTargetType> = {
  product: ReportTargetType.product,
  pet: ReportTargetType.pet,
  shelter: ReportTargetType.shelter,
  blog: ReportTargetType.blog,
  'blog-post': ReportTargetType.blog,
};

@Injectable()
export class EngagementService {
  constructor(private readonly prisma: PrismaService) {}

  resolveType(type: string): ReportTargetType {
    const mapped = TYPE_MAP[type];
    if (!mapped) {
      throw validation([{ field: 'type', code: 'invalid' }]);
    }
    return mapped;
  }

  async listComments(type: string, targetId: string) {
    const targetType = this.resolveType(type);
    const rows = await this.prisma.comment.findMany({
      where: { targetType, targetId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((c) =>
      omitNullish({
        id: c.id,
        profileName: c.authorName,
        text: c.body,
        date: toIso(c.createdAt),
      }),
    );
  }

  async createComment(
    type: string,
    targetId: string,
    body: unknown,
    auth: AccessClaims,
  ) {
    const targetType = this.resolveType(type);
    const input = commentInputSchema.parse(body);
    const comment = await this.prisma.comment.create({
      data: {
        targetType,
        targetId,
        authorId: auth.userId,
        authorName: auth.userId,
        body: input.text,
      },
    });
    return {
      id: comment.id,
      text: comment.body,
      date: toIso(comment.createdAt),
    };
  }

  async listQuestions(type: string, targetId: string) {
    const targetType = this.resolveType(type);
    const rows = await this.prisma.question.findMany({
      where: { targetType, targetId, deletedAt: null },
      include: {
        answers: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((q) => ({
      id: q.id,
      question: q.body,
      answers: q.answers.map((a) => ({
        profileName: a.authorName,
        text: a.body,
        date: toIso(a.createdAt),
      })),
    }));
  }

  async createQuestion(
    type: string,
    targetId: string,
    body: unknown,
    auth: AccessClaims,
  ) {
    const targetType = this.resolveType(type);
    const input = questionInputSchema.parse(body);
    const q = await this.prisma.question.create({
      data: {
        targetType,
        targetId,
        authorId: auth.userId,
        authorName: auth.userId,
        body: input.body,
      },
    });
    return { id: q.id, question: q.body };
  }

  async createAnswer(questionId: string, body: unknown, auth: AccessClaims) {
    const input = answerInputSchema.parse(body);
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, deletedAt: null },
    });
    if (!question) {
      throw validation([{ field: 'questionId', code: 'not_found' }]);
    }
    const answer = await this.prisma.answer.create({
      data: {
        questionId,
        authorId: auth.userId,
        authorName: auth.userId,
        body: input.body,
      },
    });
    return { id: answer.id, text: answer.body, date: toIso(answer.createdAt) };
  }
}

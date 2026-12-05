import { Injectable } from '@nestjs/common';
import {
  ContentVisibility,
  Prisma,
  ReportStatus,
  ReportTargetType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { conflict, notFound } from '../common/problems/problem';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import { omitNullish, toIso } from '../common/utils/omit-nullish';
import type { AccessClaims } from '../auth/services/token.service';
import {
  contentStateSchema,
  createReportSchema,
  reportAssignmentSchema,
  reportDecisionSchema,
  reportListQuerySchema,
} from './dto/moderation.schemas';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service';

function contentKey(entityType: ReportTargetType, entityId: string): string {
  return `${entityType}:${entityId}`;
}

function mapReport(
  report: Prisma.ContentReportGetPayload<{
    include: { reporter: true; assignee: true };
  }>,
) {
  return omitNullish({
    id: report.id,
    targetType: report.targetType,
    targetId: report.targetId,
    reason: report.reason,
    details: report.details ?? undefined,
    status: report.status,
    reporterName: report.reporter?.name,
    assigneeUserId: report.assigneeUserId ?? undefined,
    decision: report.decision ?? undefined,
    decisionNote: report.decisionNote ?? undefined,
    decidedAt: report.decidedAt ? toIso(report.decidedAt) : undefined,
    version: report.version,
    createdAt: toIso(report.createdAt),
  });
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createReport(
    input: z.infer<typeof createReportSchema>,
    auth?: AccessClaims,
  ) {
    const report = await this.prisma.contentReport.create({
      data: {
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details,
        reporterUserId: auth?.userId,
        status: ReportStatus.open,
      },
      include: { reporter: true, assignee: true },
    });
    return mapReport(report);
  }

  async listReports(rawQuery: unknown) {
    const query = reportListQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.contentReport.findMany({
        where,
        include: { reporter: true, assignee: true },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.contentReport.count({ where }),
    ]);
    return toPageEnvelope(
      items.map(mapReport),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getReport(id: string) {
    const report = await this.prisma.contentReport.findUnique({
      where: { id },
      include: { reporter: true, assignee: true },
    });
    if (!report) {
      throw notFound('Report not found.');
    }
    const state = await this.prisma.contentModerationState.findUnique({
      where: { contentKey: contentKey(report.targetType, report.targetId) },
    });
    return { ...mapReport(report), contentState: state ?? undefined };
  }

  async assignReport(id: string, body: unknown, auth: AccessClaims) {
    const input = reportAssignmentSchema.parse(body);
    const report = await this.prisma.contentReport.findUnique({
      where: { id },
    });
    if (!report) {
      throw notFound('Report not found.');
    }
    if (report.status === ReportStatus.resolved) {
      throw conflict('Report already resolved.');
    }
    const updated = await this.prisma.contentReport.update({
      where: { id },
      data: {
        assigneeUserId: input.assigneeUserId,
        status: ReportStatus.assigned,
      },
      include: { reporter: true, assignee: true },
    });
    await this.audit.record({
      action: 'report.assigned',
      actorUserId: auth.userId,
      entityType: 'report',
      entityId: id,
    });
    return mapReport(updated);
  }

  async decideReport(id: string, body: unknown, auth: AccessClaims) {
    const input = reportDecisionSchema.parse(body);
    const report = await this.prisma.contentReport.findUnique({
      where: { id },
    });
    if (!report) {
      throw notFound('Report not found.');
    }
    if (input.version != null && input.version !== report.version) {
      throw conflict('Report version mismatch.');
    }
    const result = await this.prisma.contentReport.updateMany({
      where: { id, version: report.version },
      data: {
        decision: input.decision,
        decisionNote: input.decisionNote,
        status: ReportStatus.resolved,
        decidedAt: new Date(),
        version: { increment: 1 },
      },
    });
    if (result.count === 0) {
      throw conflict('Report version mismatch.');
    }
    const updated = await this.prisma.contentReport.findUniqueOrThrow({
      where: { id },
      include: { reporter: true, assignee: true },
    });
    await this.audit.record({
      action: 'report.resolved',
      actorUserId: auth.userId,
      entityType: 'report',
      entityId: id,
      metadata: { decision: input.decision },
    });
    return mapReport(updated);
  }

  async moderationQueue(rawQuery: unknown) {
    const page = await this.listReports(rawQuery);
    const counts = await this.prisma.contentReport.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    const map = Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    );
    return {
      ...page,
      counts: {
        open: map.open ?? 0,
        assigned: map.assigned ?? 0,
        resolved: map.resolved ?? 0,
      },
    };
  }

  async setContentState(body: unknown, auth: AccessClaims) {
    const input = contentStateSchema.parse(body);
    const key = contentKey(input.entityType, input.entityId);
    const state = await this.prisma.contentModerationState.upsert({
      where: { contentKey: key },
      create: {
        contentKey: key,
        entityType: input.entityType,
        entityId: input.entityId,
        visibility: input.visibility,
        reason: input.reason,
        updatedById: auth.userId,
      },
      update: {
        visibility: input.visibility,
        reason: input.reason,
        updatedById: auth.userId,
      },
    });
    await this.audit.record({
      action: 'moderation.content_state',
      actorUserId: auth.userId,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: { visibility: input.visibility },
    });
    return state;
  }

  async restoreContent(body: unknown, auth: AccessClaims) {
    return this.setContentState(
      contentStateSchema.parse({
        ...contentStateSchema.parse(body),
        visibility: ContentVisibility.visible,
      }),
      auth,
    );
  }
}

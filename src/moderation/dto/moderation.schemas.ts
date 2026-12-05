import { z } from 'zod';
import { pageQuerySchema } from '../../common/dto/pagination';
import {
  ContentVisibility,
  ModerationDecision,
  ReportStatus,
  ReportTargetType,
} from '@prisma/client';

export const createReportSchema = z
  .object({
    targetType: z.nativeEnum(ReportTargetType),
    targetId: z.string().min(1),
    reason: z.string().min(1).max(200),
    details: z.string().max(2000).optional(),
    reporterName: z.string().max(200).optional(),
  })
  .strict();

export const reportListQuerySchema = pageQuerySchema.extend({
  status: z.nativeEnum(ReportStatus).optional(),
  targetType: z.nativeEnum(ReportTargetType).optional(),
});

export const reportAssignmentSchema = z
  .object({
    assigneeUserId: z.string().min(1),
  })
  .strict();

export const reportDecisionSchema = z
  .object({
    decision: z.nativeEnum(ModerationDecision),
    decisionNote: z.string().min(1).max(2000),
    version: z.number().int().positive().optional(),
  })
  .strict();

export const contentStateSchema = z
  .object({
    entityType: z.nativeEnum(ReportTargetType),
    entityId: z.string().min(1),
    visibility: z.nativeEnum(ContentVisibility),
    reason: z.string().max(500).optional(),
  })
  .strict();

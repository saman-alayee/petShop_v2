import { Injectable } from '@nestjs/common';
import { pageQuerySchema } from '../common/dto/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { skipTake, toPageEnvelope } from '../common/dto/pagination';
import { omitNullish, toIso } from '../common/utils/omit-nullish';

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async adminActivity(rawQuery: unknown) {
    const query = pageQuerySchema.parse(rawQuery);
    const { skip, take } = skipTake(query.page, query.pageSize);
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { actor: true },
      }),
      this.prisma.auditLog.count(),
    ]);
    return toPageEnvelope(
      items.map((a) =>
        omitNullish({
          id: a.id,
          at: toIso(a.createdAt),
          kind: 'audit',
          entityType: a.entityType ?? undefined,
          entityId: a.entityId ?? undefined,
          action: a.action,
          actor: a.actor?.name,
          note: JSON.stringify(a.metadataJson),
        }),
      ),
      total,
      query.page,
      query.pageSize,
    );
  }

  async adminAudit(rawQuery: unknown) {
    return this.adminActivity(rawQuery);
  }
}

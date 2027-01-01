import { Injectable } from '@nestjs/common';
import type { Prisma } from '@operant-event/database';
import {
  PAGE_SIZE,
  pageWindow,
  type PageQueryDto,
} from '../pagination/page';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogEntry {
  organizationId?: string;
  conferenceId?: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditLogEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        organizationId: entry.organizationId,
        conferenceId: entry.conferenceId,
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        oldValues: entry.oldValues as Prisma.InputJsonValue | undefined,
        newValues: entry.newValues as Prisma.InputJsonValue | undefined,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
      },
    });
  }

  /** Newest first, with the name of whoever made the change. */
  async findAll(organizationId: string, query: PageQueryDto) {
    const where = { organizationId };
    const [entries, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...pageWindow(query),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const actorIds = entries.flatMap(({ actorUserId }) => actorUserId ?? []);
    const actors = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    const actorById = new Map(actors.map((actor) => [actor.id, actor]));
    const items = entries.map(({ actorUserId, ...entry }) => ({
      ...entry,
      actor: actorById.get(actorUserId ?? '') ?? null,
    }));
    return { items, total, page: query.page, pageSize: PAGE_SIZE };
  }
}

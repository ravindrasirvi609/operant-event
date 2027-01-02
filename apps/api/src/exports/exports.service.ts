import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { PrismaService } from '../common/prisma/prisma.service';
import { EXPORT_TYPES, type ExportType } from './dto/create-export.dto';
import { ExportQueueService } from './export-queue.service';

/** An export holds what a page shows, so it takes the same permission. */
const NEEDS: Record<ExportType, string> = {
  ABSTRACTS: PERMISSIONS.ABSTRACT_READ,
  REGISTRATIONS: PERMISSIONS.REGISTRATION_READ,
  PAYMENTS: PERMISSIONS.PAYMENT_MANAGE,
  AUDIT_LOG: PERMISSIONS.AUDIT_VIEW,
};

const readable = (permissions: Set<string>): string[] =>
  EXPORT_TYPES.filter((type) => permissions.has(NEEDS[type]));

@Injectable()
export class ExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exportQueue: ExportQueueService,
  ) {}

  /** §22/§38/§31: never blocks the request — returns immediately with a job id to poll. */
  async create(
    organizationId: string,
    conferenceId: string,
    requestedBy: string,
    type: ExportType,
    permissions: Set<string>,
  ) {
    if (!readable(permissions).includes(type)) {
      throw new ForbiddenException('Your role does not include this data.');
    }
    await this.assertConferenceInOrganization(organizationId, conferenceId);

    const job = await this.prisma.exportJob.create({
      data: {
        organizationId,
        conferenceId,
        requestedBy,
        type,
        status: 'QUEUED',
      },
    });
    await this.exportQueue.enqueue(job.id);
    return job;
  }

  async findById(
    organizationId: string,
    exportJobId: string,
    permissions: Set<string>,
  ) {
    const job = await this.prisma.exportJob.findFirst({
      where: {
        id: exportJobId,
        organizationId,
        type: { in: readable(permissions) },
      },
    });
    if (!job) {
      throw new NotFoundException('Export job not found.');
    }
    return job;
  }

  async findAllForConference(
    organizationId: string,
    conferenceId: string,
    permissions: Set<string>,
  ) {
    await this.assertConferenceInOrganization(organizationId, conferenceId);
    return this.prisma.exportJob.findMany({
      where: {
        organizationId,
        conferenceId,
        type: { in: readable(permissions) },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async assertConferenceInOrganization(
    organizationId: string,
    conferenceId: string,
  ): Promise<void> {
    const conference = await this.prisma.conference.findFirst({
      where: { id: conferenceId, organizationId },
    });
    if (!conference) {
      throw new NotFoundException('Conference not found.');
    }
  }
}

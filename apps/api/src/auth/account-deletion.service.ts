import { ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Prisma } from '@operant-event/database';
import { PasswordService } from '../common/password/password.service';
import { OWNER_ROLE_NAME } from '../common/permissions/owner-role';
import { PrismaService } from '../common/prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { deletesAt, deletionCutoff } from './account-deletion';
import { AUTH_MAILER, type AuthMailer } from './auth-mailer.interface';

const IS_OWNER = {
  some: { role: { organizationId: null, name: OWNER_ROLE_NAME } },
} satisfies Prisma.MembershipRoleListRelationFilter;

/**
 * Deletes accounts in two steps: closed at once, and 30 days later stripped of
 * everything that says who it was. The row itself stays, because payments,
 * registrations, reviews and abstracts point to it.
 */
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly files: FilesService,
    @Inject(AUTH_MAILER) private readonly mailer: AuthMailer,
  ) {}

  async request(
    userId: string,
    password: string,
  ): Promise<{ deletesAt: Date }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      omit: { passwordHash: false },
    });
    if (!(await this.passwordService.compare(password, user.passwordHash))) {
      // Not 401: the website would take that for an ended session.
      throw new ConflictException('This password is not correct.');
    }
    if (user.isSuperAdmin) {
      throw new ConflictException(
        'This account runs the platform, so it cannot be deleted here.',
      );
    }

    const requestedAt = user.deletionRequestedAt ?? new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.assertNobodyLosesTheirOwner(tx, userId);
      await tx.user.update({
        where: { id: userId },
        data: { deletionRequestedAt: requestedAt },
      });
      await tx.session.deleteMany({ where: { userId } });
    });

    const date = deletesAt(requestedAt);
    // The account is closed by now, so a mail server that is down is no failure.
    await this.mailer
      .sendAccountDeletion(
        { email: user.email, firstName: user.firstName },
        date,
      )
      .catch((error: unknown) =>
        this.logger.error(
          `The account deletion email to user ${userId} could not be sent.`,
          error instanceof Error ? error.stack : String(error),
        ),
      );
    return { deletesAt: date };
  }

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async deleteDueAccounts(now = new Date()): Promise<void> {
    const due = await this.prisma.user.findMany({
      where: {
        deletionRequestedAt: { lte: deletionCutoff(now) },
        deletedAt: null,
      },
      select: { id: true },
    });
    for (const { id } of due) {
      await this.attempt(id, () => this.anonymize(id, now));
    }

    // Looked up by what is left to do, so whatever failed is tried again tomorrow.
    const withCertificates = await this.prisma.user.findMany({
      where: {
        deletedAt: { not: null },
        registrations: {
          some: { certificates: { some: { fileId: { not: null } } } },
        },
      },
      select: { id: true },
    });
    for (const { id } of withCertificates) {
      await this.attempt(id, () => this.deleteCertificateFiles(id));
    }
  }

  private async assertNobodyLosesTheirOwner(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const owned = await tx.organizationMembership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        organization: { status: 'ACTIVE' },
        roles: IS_OWNER,
      },
      select: { organization: { select: { id: true, name: true } } },
      orderBy: { organizationId: 'asc' },
    });
    const abandoned: string[] = [];
    for (const { organization } of owned) {
      // Two owners leaving at once must not each count on the other.
      await tx.$queryRaw`SELECT "id" FROM "organizations" WHERE "id" = ${organization.id} FOR UPDATE`;
      const others = await tx.organizationMembership.count({
        where: {
          organizationId: organization.id,
          status: 'ACTIVE',
          userId: { not: userId },
          user: { deletionRequestedAt: null },
          roles: IS_OWNER,
        },
      });
      if (others === 0) {
        abandoned.push(organization.name);
      }
    }
    if (abandoned.length > 0) {
      throw new ConflictException(
        `You are the only owner of ${abandoned.join(', ')}. Make somebody else an owner first, or ask us to close it.`,
      );
    }
  }

  private anonymize(userId: string, now: Date): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      // They may have logged in and kept the account a moment ago.
      const { count } = await tx.user.updateMany({
        where: {
          id: userId,
          deletionRequestedAt: { lte: deletionCutoff(now) },
          deletedAt: null,
        },
        data: {
          email: `deleted-${userId}@deleted.invalid`,
          firstName: 'Deleted',
          lastName: 'user',
          passwordHash: 'deleted', // Matches no password.
          status: 'DEACTIVATED',
          emailVerifiedAt: null,
          lastLoginAt: null,
          deletedAt: now,
        },
      });
      if (count === 0) {
        return;
      }
      await tx.session.deleteMany({ where: { userId } });
      await tx.emailVerificationToken.deleteMany({ where: { userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.membershipRole.deleteMany({ where: { membership: { userId } } });
      await tx.organizationMembership.deleteMany({ where: { userId } });
      await tx.reviewerProfile.deleteMany({ where: { reviewer: { userId } } });
      await tx.reviewer.updateMany({
        where: { userId },
        data: { status: 'INACTIVE' },
      });
      await tx.speaker.updateMany({
        where: { userId },
        data: { userId: null, email: null },
      });
      await tx.auditLog.updateMany({
        where: { actorUserId: userId },
        data: { ipAddress: null, userAgent: null },
      });
    });
  }

  /** Certificates have the name printed on them, also the copies that were replaced since. */
  private async deleteCertificateFiles(userId: string): Promise<void> {
    const certificates = await this.prisma.certificate.findMany({
      where: { registration: { userId } },
      select: { certificateNumber: true },
    });
    const files = await this.prisma.file.findMany({
      where: {
        uploadedBy: userId,
        organizationId: { not: null },
        fileName: {
          in: certificates.map(
            ({ certificateNumber }) => `${certificateNumber}.pdf`,
          ),
        },
      },
      select: { id: true, storageKey: true },
    });
    for (const file of files) {
      await this.files.delete(file);
    }
    await this.prisma.certificate.updateMany({
      where: { registration: { userId } },
      data: { fileId: null },
    });
  }

  private async attempt(userId: string, step: () => Promise<void>) {
    try {
      await step();
    } catch (error) {
      this.logger.error(
        `The account of user ${userId} could not be deleted completely.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}

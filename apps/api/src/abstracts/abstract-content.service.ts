import { extname } from 'node:path';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@operant-event/database';
import { PrismaService } from '../common/prisma/prisma.service';
import { FilesService } from '../files/files.service';

const CONTENT = {
  track: { select: { id: true, name: true } },
  authors: {
    orderBy: { authorOrder: 'asc' },
    include: { author: true },
  },
  conference: {
    select: {
      settings: { select: { reviewMode: true } },
      formFields: { orderBy: { sortOrder: 'asc' } },
    },
  },
} satisfies Prisma.AbstractInclude;

type AbstractWithContent = Prisma.AbstractGetPayload<{
  include: typeof CONTENT;
}>;

/** What was submitted, for the people who judge it. Reviewers see authors only in an open review. */
@Injectable()
export class AbstractContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  async forOrganizer(
    organizationId: string,
    conferenceId: string,
    abstractId: string,
  ) {
    const abstract = await this.findForOrganizer(
      organizationId,
      conferenceId,
      abstractId,
    );
    // Taken out of the answer: it holds the settings and form fields.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { conference, authors, ...details } = abstract;
    return {
      ...details,
      fields: await this.fields(abstract),
      authors: toAuthorNames(authors),
    };
  }

  async forReviewer(userId: string, assignmentId: string) {
    const abstract = await this.findForReviewer(userId, assignmentId);
    return {
      track: abstract.track,
      fields: await this.fields(abstract),
      ...(abstract.conference.settings?.reviewMode === 'OPEN' && {
        authors: toAuthorNames(abstract.authors),
      }),
    };
  }

  async fileForOrganizer(
    organizationId: string,
    conferenceId: string,
    abstractId: string,
    fieldKey: string,
  ) {
    const { file, buffer } = await this.download(
      await this.findForOrganizer(organizationId, conferenceId, abstractId),
      fieldKey,
    );
    return { fileName: file.fileName, buffer };
  }

  /** Named after the form field: authors often put their own name in the file name. */
  async fileForReviewer(
    userId: string,
    assignmentId: string,
    fieldKey: string,
  ) {
    const { file, buffer } = await this.download(
      await this.findForReviewer(userId, assignmentId),
      fieldKey,
    );
    return { fileName: `${fieldKey}${extname(file.fileName)}`, buffer };
  }

  private async findForOrganizer(
    organizationId: string,
    conferenceId: string,
    abstractId: string,
  ): Promise<AbstractWithContent> {
    const abstract = await this.prisma.abstract.findFirst({
      where: { id: abstractId, conferenceId, conference: { organizationId } },
      include: CONTENT,
    });
    if (!abstract) {
      throw new NotFoundException('Abstract not found.');
    }
    return abstract;
  }

  private async findForReviewer(
    userId: string,
    assignmentId: string,
  ): Promise<AbstractWithContent> {
    const assignment = await this.prisma.reviewAssignment.findFirst({
      where: {
        id: assignmentId,
        reviewer: { userId },
        status: { notIn: ['DECLINED', 'CANCELLED'] },
      },
      select: { abstract: { include: CONTENT } },
    });
    if (!assignment) {
      throw new NotFoundException('Review assignment not found.');
    }
    return assignment.abstract;
  }

  /** The answers that were given, in form order. A file's id is left out: it is downloaded by field key. */
  private async fields(abstract: AbstractWithContent) {
    const formData = await this.formData(abstract);
    return abstract.conference.formFields
      .filter(({ fieldKey }) => !isBlank(formData[fieldKey]))
      .map(({ fieldKey, label, fieldType }) => ({
        key: fieldKey,
        label,
        type: fieldType,
        value: fieldType === 'FILE' ? null : formData[fieldKey],
      }));
  }

  private async download(abstract: AbstractWithContent, fieldKey: string) {
    const isFileField = abstract.conference.formFields.some(
      (field) => field.fieldKey === fieldKey && field.fieldType === 'FILE',
    );
    const fileId = (await this.formData(abstract))[fieldKey];
    if (!isFileField || typeof fileId !== 'string') {
      throw new NotFoundException('File not found.');
    }
    return this.files.downloadSelfOwned(fileId, abstract.submittedBy);
  }

  private async formData(
    abstract: AbstractWithContent,
  ): Promise<Record<string, unknown>> {
    if (!abstract.currentVersionId) {
      return {};
    }
    const version = await this.prisma.abstractVersion.findFirst({
      where: { id: abstract.currentVersionId, abstractId: abstract.id },
      select: { formData: true },
    });
    return (version?.formData ?? {}) as Record<string, unknown>;
  }
}

function toAuthorNames(authors: AbstractWithContent['authors']) {
  return authors.map(({ author, isCorresponding, isPresenting }) => ({
    id: author.id,
    firstName: author.firstName,
    lastName: author.lastName,
    institution: author.institution,
    isCorresponding,
    isPresenting,
  }));
}

function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

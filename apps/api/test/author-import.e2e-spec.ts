import { randomUUID } from 'node:crypto';
import type { StorageProvider } from '@operant-event/storage';
import { processImportJob } from '../../../packages/jobs/src/processors/import.processor';
import { TestPlatform, type Tenant } from './tenant-fixtures';

describe('Author CSV import', () => {
  let platform: TestPlatform;
  let a: Tenant;
  let b: Tenant;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [a, b] = await Promise.all([
      platform.createTenant('alpha'),
      platform.createTenant('beta'),
    ]);
  });
  afterAll(() => platform.stop());

  async function importAuthors(tenant: Tenant, csv: string) {
    const file = await platform.prisma.file.create({
      data: {
        organizationId: tenant.organizationId,
        fileName: 'authors.csv',
        storageKey: randomUUID(),
        mimeType: 'text/csv',
        size: csv.length,
        bucket: 'test',
        uploadedBy: tenant.admin.userId,
      },
    });
    const job = await platform.prisma.importJob.create({
      data: {
        organizationId: tenant.organizationId,
        conferenceId: tenant.conferenceId,
        requestedBy: tenant.admin.userId,
        type: 'AUTHORS',
        sourceFileId: file.id,
      },
    });
    const storage = {
      download: () => Promise.resolve(Buffer.from(csv)),
    } as unknown as StorageProvider;
    await processImportJob(job.id, { prisma: platform.prisma, storage });
    const done = await platform.prisma.importJob.findUniqueOrThrow({
      where: { id: job.id },
    });
    expect(done).toMatchObject({ status: 'DONE', rowsFailed: 0 });
  }

  const csv = (firstName: string, email: string) =>
    `firstName,lastName,email,institution\n${firstName},Author,${email},Imported Institute\n`;

  it("does not change another organization's author with the same email", async () => {
    const email = `author-${randomUUID()}@example.com`;
    const original = await platform.prisma.author.create({
      data: {
        organizationId: a.organizationId,
        firstName: 'Original',
        lastName: 'Author',
        email,
        institution: 'Original Institute',
      },
    });
    await importAuthors(b, csv('Imported', email));
    expect(
      await platform.prisma.author.findUnique({ where: { id: original.id } }),
    ).toEqual(original);
    expect(
      await platform.prisma.author.count({
        where: { email, organizationId: b.organizationId },
      }),
    ).toBe(1);
  });

  it('does not change an author on a submitted abstract', async () => {
    const email = `author-${randomUUID()}@example.com`;
    const abstract = await platform.createAbstract(a, a.owner.userId);
    const { author } = await platform.prisma.abstractAuthor.create({
      data: {
        abstract: { connect: { id: abstract.id } },
        authorOrder: 0,
        author: {
          create: {
            organization: { connect: { id: a.organizationId } },
            firstName: 'Submitted',
            lastName: 'Author',
            email,
          },
        },
      },
      include: { author: true },
    });
    await importAuthors(a, csv('Imported', email));
    expect(
      await platform.prisma.author.findUnique({ where: { id: author.id } }),
    ).toEqual(author);
  });

  it('updates its own earlier import instead of duplicating it', async () => {
    const email = `author-${randomUUID()}@example.com`;
    await importAuthors(a, csv('First', email));
    await importAuthors(a, csv('Second', email));
    const authors = await platform.prisma.author.findMany({ where: { email } });
    expect(authors.map(({ firstName }) => firstName)).toEqual(['Second']);
  });
});

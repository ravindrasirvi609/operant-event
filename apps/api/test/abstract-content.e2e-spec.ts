import { FilesService } from '../src/files/files.service';
import { TestPlatform, type Tenant } from './tenant-fixtures';

describe('Abstract content (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let other: Tenant;
  let author: Awaited<ReturnType<TestPlatform['createUser']>>;
  let abstractId: string;
  let assignmentId: string;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [tenant, other] = await Promise.all([
      platform.createTenant('content'),
      platform.createTenant('elsewhere'),
    ]);
    author = await platform.createUser('author');
  });
  afterAll(() => platform.stop());

  beforeEach(async () => {
    const { prisma } = platform;
    const { conferenceId } = tenant;
    await prisma.conferenceFormField.deleteMany({ where: { conferenceId } });
    await prisma.conferenceFormField.createMany({
      data: [
        ['summary', 'Summary', 'LONG_TEXT'],
        ['paper', 'Full paper', 'FILE'],
        ['unused', 'Unused', 'TEXT'],
      ].map(([fieldKey, label, fieldType], sortOrder) => ({
        conferenceId,
        section: 'Main',
        fieldKey,
        label,
        fieldType: fieldType as 'TEXT',
        sortOrder,
      })),
    });
    const file = await upload(author.userId, 'dr-rao-paper.pdf', 'the paper');
    abstractId = (await platform.createAbstract(tenant, author.userId)).id;
    await saveVersion({ summary: 'What we found', paper: file.id });
    await prisma.abstractAuthor.create({
      data: {
        abstract: { connect: { id: abstractId } },
        author: { create: { firstName: 'Asha', lastName: 'Rao' } },
        authorOrder: 1,
      },
    });
    assignmentId = (
      await prisma.reviewAssignment.create({
        data: { conferenceId, abstractId, reviewerId: tenant.reviewerId },
      })
    ).id;
    await setReviewMode('DOUBLE_BLIND');
  });

  const upload = (userId: string, fileName: string, text: string) =>
    platform.app.get(FilesService).uploadSelf(userId, {
      fileName,
      mimeType: 'application/pdf',
      size: text.length,
      buffer: Buffer.from(text),
    });
  const saveVersion = async (formData: Record<string, string>) => {
    const versionNumber =
      (await platform.prisma.abstractVersion.count({
        where: { abstractId },
      })) + 1;
    const version = await platform.prisma.abstractVersion.create({
      data: { abstractId, versionNumber, formData, submittedBy: author.userId },
    });
    await platform.prisma.abstract.update({
      where: { id: abstractId },
      data: { currentVersionId: version.id },
    });
  };
  const setReviewMode = (reviewMode: 'OPEN' | 'DOUBLE_BLIND') =>
    platform.prisma.conferenceSetting.update({
      where: { conferenceId: tenant.conferenceId },
      data: { reviewMode },
    });
  const asReviewer = (path = '') =>
    platform.call('get', `/review-assignments/${assignmentId}/abstract${path}`, {
      token: tenant.chair.token,
    });
  const asOrganizer = (path = '', by = tenant) =>
    platform.call(
      'get',
      `/conferences/${tenant.conferenceId}/abstracts/${abstractId}${path}`,
      { token: by.admin.token, organizationId: by.organizationId },
    );

  it('shows a blind reviewer the text but nothing about the authors', async () => {
    const { body } = await asReviewer().expect(200);

    expect(body.fields).toEqual([
      { key: 'summary', label: 'Summary', type: 'LONG_TEXT', value: 'What we found' },
      { key: 'paper', label: 'Full paper', type: 'FILE', value: null },
    ]);
    expect(body).not.toHaveProperty('authors');
    expect(JSON.stringify(body)).not.toMatch(/rao|asha/i);
    expect(JSON.stringify(body)).not.toContain(author.userId);

    const file = await asReviewer('/files/paper').buffer(true).expect(200);
    expect(file.headers['content-disposition']).toBe(
      'attachment; filename="paper.pdf"',
    );
    expect(Buffer.from(file.body).toString()).toBe('the paper');
  });

  it('names the authors in an open review', async () => {
    await setReviewMode('OPEN');
    const { body } = await asReviewer().expect(200);
    expect(body.authors).toMatchObject([{ firstName: 'Asha', lastName: 'Rao' }]);
  });

  it('shows the latest version', async () => {
    await saveVersion({ summary: 'Revised' });
    const { body } = await asReviewer().expect(200);
    expect(body.fields).toMatchObject([{ key: 'summary', value: 'Revised' }]);
  });

  it.each(['DECLINED', 'CANCELLED'] as const)(
    'closes the abstract and the review form once the assignment is %s',
    async (status) => {
      await platform.prisma.reviewAssignment.update({
        where: { id: assignmentId },
        data: { status },
      });
      await asReviewer().expect(404);
      await asReviewer('/files/paper').expect(404);
      await platform
        .call('post', `/review-assignments/${assignmentId}/review`, {
          token: tenant.chair.token,
          body: {
            overallScore: 4,
            originalityScore: 4,
            methodologyScore: 4,
            significanceScore: 4,
            presentationScore: 4,
            recommendation: 'ACCEPT',
          },
        })
        .expect(400);
    },
  );

  it('shows another reviewer nothing', async () => {
    const path = `/review-assignments/${assignmentId}/abstract`;
    const options = { token: other.chair.token };
    await platform.call('get', path, options).expect(404);
    await platform.call('get', `${path}/files/paper`, options).expect(404);
  });

  it('shows organizers the text, authors and file, only in their organization', async () => {
    const { body } = await asOrganizer().expect(200);
    expect(body.fields).toHaveLength(2);
    expect(body.authors).toMatchObject([{ firstName: 'Asha', lastName: 'Rao' }]);
    const file = await asOrganizer('/files/paper').expect(200);
    expect(file.headers['content-disposition']).toContain('dr-rao-paper.pdf');

    await asOrganizer('', other).expect(404);
    await asOrganizer('/files/paper', other).expect(404);
  });

  it('never serves a file the submitter did not upload', async () => {
    const stranger = await upload(other.owner.userId, 'secret.pdf', 'secret');
    await saveVersion({ paper: stranger.id });
    await asOrganizer('/files/paper').expect(404);
    await asReviewer('/files/paper').expect(404);
  });
});

import { RemindersScheduler } from '../src/notifications/reminders.scheduler';
import { ReviewAssignmentsService } from '../src/reviewers/review-assignments.service';
import { TestPlatform, type Member, type Tenant } from './tenant-fixtures';

const DAY = 86_400_000;
const day = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

const SCORES = {
  overallScore: 4,
  originalityScore: 4,
  methodologyScore: 4,
  significanceScore: 4,
  presentationScore: 4,
  recommendation: 'ACCEPT',
};

describe('From abstract to programme (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let author: Awaited<ReturnType<TestPlatform['createUser']>>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    author = await platform.createUser('author');
  });
  afterAll(() => platform.stop());
  beforeEach(async () => {
    tenant = await platform.createTenant('science');
  });

  const asAdmin = (
    method: 'get' | 'post' | 'patch' | 'put',
    path: string,
    body?: object,
  ) =>
    platform.call(method, path, {
      token: tenant.admin.token,
      organizationId: tenant.organizationId,
      body,
    });
  const as = (
    { token }: { token: string },
    method: 'get' | 'post' | 'put',
    path: string,
    body?: object,
  ) => platform.call(method, path, { token, body });

  const abstract = async (status: 'DRAFT' | 'SUBMITTED' = 'SUBMITTED') =>
    (await platform.createAbstract(tenant, author.userId, undefined, status))
      .id;
  const assign = (abstractId: string, reviewerId = tenant.reviewerId) =>
    asAdmin('post', `/conferences/${tenant.conferenceId}/review-assignments`, {
      abstractId,
      reviewerId,
    });
  const autoAssign = async () => {
    const { body } = await asAdmin(
      'post',
      `/conferences/${tenant.conferenceId}/review-assignments/auto`,
      { reviewersPerAbstract: 1 },
    ).expect(201);
    return body.assigned as number;
  };
  const answer = (reviewer: Member, id: string, how: string, body?: object) =>
    as(reviewer, 'post', `/review-assignments/${id}/${how}`, body);
  const decide = (abstractId: string, decision: string) =>
    asAdmin('post', `/abstracts/${abstractId}/decision`, { decision });
  const statusOf = async (id: string) =>
    (await platform.prisma.abstract.findUniqueOrThrow({ where: { id } }))
      .status;

  describe('reviewers', () => {
    it('are asked once at a time about an abstract, and again about its new version', async () => {
      const id = await abstract();
      const { body: first } = await assign(id).expect(201);
      await assign(id).expect(409);

      await answer(tenant.chair, first.id, 'review', SCORES).expect(201);
      await assign(id).expect(409);

      await platform.prisma.abstract.update({
        where: { id },
        data: { status: 'RESUBMITTED', submittedAt: new Date() },
      });
      await assign(id).expect(201);
    });

    it('can only be asked twice by nobody, even at the same moment', async () => {
      const id = await abstract();
      const answers = await Promise.all([assign(id), assign(id), assign(id)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([
        201, 409, 409,
      ]);
    });

    it.each([
      ['declined', 'decline'],
      ['declared a conflict', 'declare-conflict'],
    ])(
      'are not handed an abstract automatically once they %s',
      async (_, how) => {
        const id = await abstract();
        expect(await autoAssign()).toBe(1);
        const assignment =
          await platform.prisma.reviewAssignment.findFirstOrThrow({
            where: { abstractId: id },
          });
        await answer(tenant.chair, assignment.id, how).expect(201);

        expect(await autoAssign()).toBe(0);
      },
    );

    it('cannot take back or repeat a submitted review', async () => {
      const { body } = await assign(await abstract()).expect(201);
      const answers = await Promise.all([
        answer(tenant.chair, body.id, 'review', SCORES),
        answer(tenant.chair, body.id, 'review', SCORES),
      ]);
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);

      await answer(tenant.chair, body.id, 'decline').expect(409);
      await answer(tenant.chair, body.id, 'declare-conflict').expect(409);
    });

    it('get no drafts, decided or withdrawn abstracts', async () => {
      await assign(await abstract('DRAFT')).expect(400);
      const rejected = await abstract();
      await decide(rejected, 'REJECTED').expect(201);
      expect(await autoAssign()).toBe(0);

      const withdrawn = await abstract();
      const { body } = await assign(withdrawn).expect(201);
      await as(author, 'post', `/abstracts/${withdrawn}/withdraw`).expect(201);
      await answer(tenant.chair, body.id, 'review', SCORES).expect(400);
    });

    it('have the whole due day before a review is overdue', async () => {
      const { body: late } = await assign(await abstract()).expect(201);
      const { body: today } = await assign(await abstract()).expect(201);
      const due = (id: string, date: string) =>
        platform.prisma.reviewAssignment.update({
          where: { id },
          data: { dueDate: new Date(date) },
        });
      await due(late.id, day(-2));
      await due(today.id, day(0));

      await platform.app.get(ReviewAssignmentsService).markOverdue();

      const rows = await platform.prisma.reviewAssignment.findMany({
        where: { conferenceId: tenant.conferenceId },
      });
      const status = new Map(rows.map((row) => [row.id, row.status]));
      expect(status.get(late.id)).toBe('OVERDUE');
      expect(status.get(today.id)).toBe('PENDING');
    });
  });

  describe('decisions', () => {
    const request = (abstractId: string, dueDate?: string) =>
      asAdmin('post', `/abstracts/${abstractId}/request-revision`, {
        reason: 'Shorten it.',
        dueDate,
      });
    const written = async () => {
      const id = await abstract('DRAFT');
      await as(author, 'put', `/abstracts/${id}/versions`, {
        formData: {},
      }).expect(200);
      await as(author, 'post', `/abstracts/${id}/submit`).expect(201);
      return id;
    };

    it('are only made on submitted abstracts', async () => {
      const draft = await abstract('DRAFT');
      await decide(draft, 'ACCEPTED').expect(400);
      await request(draft).expect(400);
      expect(await statusOf(draft)).toBe('DRAFT');
    });

    it('cannot reject an abstract that is in the programme', async () => {
      const id = await abstract();
      await decide(id, 'ACCEPTED').expect(201);
      const session = await platform.prisma.programSession.findUniqueOrThrow({
        where: { id: tenant.sessionId },
      });
      await platform.prisma.presentationAssignment.create({
        data: {
          sessionId: session.id,
          abstractId: id,
          startTime: session.startTime,
          endTime: session.endTime,
        },
      });

      await decide(id, 'REJECTED').expect(409);
      await request(id).expect(409);
      expect(await statusOf(id)).toBe('ACCEPTED');
    });

    it('hold authors to the day they were given, until asked again', async () => {
      const id = await written();
      await request(id, day(-3)).expect(201);
      await as(author, 'post', `/abstracts/${id}/submit`).expect(400);

      await request(id, day(0)).expect(201);
      const { body } = await as(
        author,
        'post',
        `/abstracts/${id}/submit`,
      ).expect(201);
      expect(body.status).toBe('RESUBMITTED');
    });

    it('fix the authors once the abstract is submitted', async () => {
      await as(author, 'put', `/abstracts/${await written()}/authors`, {
        authors: [
          {
            firstName: 'Late',
            lastName: 'Guest',
            email: 'late@example.com',
            isPresenting: true,
            isCorresponding: true,
          },
        ],
      }).expect(400);
    });

    it('number simultaneous submissions one by one', async () => {
      const ids = await Promise.all(
        Array.from({ length: 6 }, () => abstract('DRAFT')),
      );
      for (const id of ids) {
        await as(author, 'put', `/abstracts/${id}/versions`, {
          formData: {},
        }).expect(200);
      }
      const answers = await Promise.all(
        ids.map((id) => as(author, 'post', `/abstracts/${id}/submit`)),
      );

      expect(
        answers.map(({ body }) => body.submissionNumber as string).sort(),
      ).toEqual([1, 2, 3, 4, 5, 6].map((number) => `A-00000${number}`));
    });
  });

  describe('the public programme', () => {
    const program = async () =>
      (
        await platform
          .call('get', `/conferences/${tenant.conferenceId}/program`)
          .expect(200)
      ).body;

    it('hides unpublished events and the accounts of speakers', async () => {
      await platform.prisma.speaker.update({
        where: { id: tenant.speakerId },
        data: { userId: author.userId, email: 'speaker@example.com' },
      });
      await asAdmin('put', `/sessions/${tenant.sessionId}/speakers`, {
        assignments: [
          { speakerId: tenant.speakerId, role: 'SPEAKER' },
          { speakerId: tenant.speakerId, role: 'SPEAKER' },
        ],
      }).expect(200);
      await platform.prisma.programSession.update({
        where: { id: tenant.sessionId },
        data: { status: 'PUBLISHED' },
      });

      const sessions = await program();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].speakers).toHaveLength(1);
      expect(JSON.stringify(sessions)).not.toContain(author.userId);
      expect(JSON.stringify(sessions)).not.toContain('speaker@example.com');

      await platform.prisma.conference.update({
        where: { id: tenant.conferenceId },
        data: { status: 'DRAFT' },
      });
      expect(await program()).toEqual([]);
    });
  });

  it('asks for a text and authors at a new event, until the organizer changes the form', async () => {
    const { body: event } = await asAdmin('post', '/conferences', {
      name: 'First event',
      startDate: day(60),
      endDate: day(61),
      timezone: 'Asia/Kolkata',
    }).expect(201);
    await platform.prisma.conference.update({
      where: { id: event.id },
      data: {
        status: 'OPEN',
        settings: { create: { abstractEnabled: true } },
      },
    });
    const { body: draft } = await as(
      author,
      'post',
      `/conferences/${event.id}/abstracts`,
      { title: 'Only a title', submissionType: 'ORAL' },
    ).expect(201);

    await as(author, 'put', `/abstracts/${draft.id}/versions`, {
      formData: {},
    }).expect(200);
    const refused = await as(author, 'post', `/abstracts/${draft.id}/submit`);
    expect(refused.status).toBe(400);
    expect(JSON.stringify(refused.body)).toContain('is required');

    await as(author, 'put', `/abstracts/${draft.id}/authors`, {
      authors: [
        {
          firstName: 'Asha',
          lastName: 'Rao',
          isPresenting: true,
          isCorresponding: true,
        },
      ],
    }).expect(200);
    await as(author, 'put', `/abstracts/${draft.id}/versions`, {
      formData: { abstract: 'Background, methods and results.' },
    }).expect(200);
    await as(author, 'post', `/abstracts/${draft.id}/submit`).expect(201);
  });

  it('does not remind people of an event that is not published', async () => {
    await platform.prisma.conference.update({
      where: { id: tenant.conferenceId },
      data: { status: 'ARCHIVED', startDate: new Date(Date.now() + DAY) },
    });
    await platform.createRegistration(tenant, author.userId);

    await platform.app.get(RemindersScheduler).emitConferenceReminders();

    expect(
      await platform.prisma.notification.count({
        where: { entityId: tenant.conferenceId },
      }),
    ).toBe(0);
  });
});

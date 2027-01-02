import { TestPlatform, type Tenant, type TestEvent } from './tenant-fixtures';

type User = Awaited<ReturnType<TestPlatform['createUser']>>;

/** One person, with a different part at each event. */
describe('A different role at each event (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let other: Tenant;
  /** A second event of the same organization. */
  let second: TestEvent;
  let asha: User;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [tenant, other] = await Promise.all([
      platform.createTenant('rolesone'),
      platform.createTenant('rolestwo'),
    ]);
    second = await platform.createEvent(
      tenant.organizationId,
      tenant.owner.userId,
      'second',
      'second',
    );
    asha = await platform.createUser('Asha');
  });
  afterAll(() => platform.stop());

  const as = (user: { token: string }, body?: object) => ({
    token: user.token,
    organizationId: tenant.organizationId,
    body,
  });
  const reviewers = (event: TestEvent, rest = '') =>
    `/conferences/${event.conferenceId}/reviewers${rest}`;
  const addReviewer = (event: TestEvent, email: string) =>
    platform.call('post', reviewers(event), as(tenant.owner, { email }));
  const reviewerIds = async (event: TestEvent): Promise<string[]> =>
    (
      await platform.call('get', reviewers(event), as(tenant.owner)).expect(200)
    ).body.map(({ userId }: { userId: string }) => userId);

  describe('reviewing for one event only', () => {
    it('adds somebody to that event, however their address is typed', async () => {
      await addReviewer(second, asha.email.toUpperCase()).expect(201);
      expect(await reviewerIds(second)).toEqual([asha.userId]);
      expect(await reviewerIds(tenant)).not.toContain(asha.userId);
      await addReviewer(second, asha.email).expect(409);
      await addReviewer(second, 'nobody@example.com').expect(404);
    });

    it('takes an address literally, not as a pattern', async () => {
      await addReviewer(second, asha.email.replace('-', '_')).expect(404);
    });

    it('gives out abstracts of an event to its own reviewers only', async () => {
      const author = await platform.createUser('author');
      const [first, next] = await Promise.all([
        platform.createAbstract(tenant, author.userId),
        platform.createAbstract(second, author.userId),
      ]);
      const reviewer = await platform.prisma.reviewer.findFirstOrThrow({
        where: { userId: asha.userId },
      });
      await platform
        .call(
          'post',
          `/conferences/${tenant.conferenceId}/review-assignments`,
          as(tenant.owner, { abstractId: first.id, reviewerId: reviewer.id }),
        )
        .expect(404);

      for (const event of [tenant, second]) {
        await platform
          .call(
            'post',
            `/conferences/${event.conferenceId}/review-assignments/auto`,
            as(tenant.owner, { reviewersPerAbstract: 3 }),
          )
          .expect(201);
      }
      const given = await platform.prisma.reviewAssignment.findMany({
        where: { abstractId: { in: [first.id, next.id] } },
        include: { reviewer: true },
      });
      expect(
        given.map(({ abstractId, reviewer }) => [abstractId, reviewer.userId]),
      ).toEqual(
        expect.arrayContaining([
          [first.id, tenant.chair.userId],
          [next.id, asha.userId],
        ]),
      );
      expect(given).toHaveLength(2);
    });

    it('keeps a reviewer who still has work, then lets them go', async () => {
      const { id } = await platform.prisma.reviewer.findFirstOrThrow({
        where: { userId: asha.userId },
      });
      const remove = () =>
        platform.call('delete', reviewers(second, `/${id}`), as(tenant.owner));
      const { text } = await remove().expect(409);
      expect(text).toContain('1 abstract to review here');
      await platform.prisma.reviewAssignment.updateMany({
        where: { reviewerId: id },
        data: { status: 'DECLINED' },
      });
      await remove().expect(204);
      expect(await reviewerIds(second)).toEqual([]);
      await addReviewer(second, asha.email).expect(201);
    });

    it('is closed to other organizations and to people without the right', async () => {
      await platform
        .call('get', reviewers(other), as(tenant.owner))
        .expect(404);
      await platform
        .call('post', reviewers(other), as(tenant.owner, { email: asha.email }))
        .expect(404);
      await platform.call('get', reviewers(second), as(asha)).expect(403);
    });
  });

  describe('never judging your own work', () => {
    it('refuses a decision, the reviews and a review of your own abstract', async () => {
      const mine = await platform.createAbstract(tenant, tenant.owner.userId);
      const path = `/conferences/${tenant.conferenceId}/abstracts/${mine.id}`;
      await platform
        .call(
          'post',
          `/abstracts/${mine.id}/decision`,
          as(tenant.owner, { decision: 'ACCEPTED' }),
        )
        .expect(409);
      await platform
        .call('get', `${path}/reviews`, as(tenant.owner))
        .expect(409);
      await platform
        .call('get', `${path}/reviews`, as(tenant.admin))
        .expect(200);
      await platform
        .call(
          'post',
          `/abstracts/${mine.id}/decision`,
          as(tenant.admin, { decision: 'ACCEPTED' }),
        )
        .expect(201);

      const written = await platform.createAbstract(second, asha.userId);
      const { id: reviewerId } =
        await platform.prisma.reviewer.findFirstOrThrow({
          where: { userId: asha.userId },
        });
      await platform
        .call(
          'post',
          `/conferences/${second.conferenceId}/review-assignments`,
          as(tenant.owner, { abstractId: written.id, reviewerId }),
        )
        .expect(409);
      // Given out before this rule existed.
      const old = await platform.prisma.reviewAssignment.create({
        data: {
          conferenceId: second.conferenceId,
          abstractId: written.id,
          reviewerId,
        },
      });
      await platform
        .call('post', `/review-assignments/${old.id}/review`, {
          token: asha.token,
          body: {
            overallScore: 5,
            originalityScore: 5,
            methodologyScore: 5,
            significanceScore: 5,
            presentationScore: 5,
            recommendation: 'ACCEPT',
          },
        })
        .expect(409);
      await platform.prisma.reviewAssignment.delete({ where: { id: old.id } });
    });
  });

  describe('a speaker with an account', () => {
    const addSpeaker = (body: object) =>
      platform.call(
        'post',
        `/conferences/${second.conferenceId}/speakers`,
        as(tenant.owner, { name: 'Asha Rao', ...body }),
      );
    const talks = async (user: { token: string }) =>
      (
        await platform
          .call('get', '/my-talks', { token: user.token })
          .expect(200)
      ).body;

    it('shows published sessions to the speaker, in their own account', async () => {
      const { body: speaker } = await addSpeaker({
        email: asha.email.toUpperCase(),
      }).expect(201);
      expect(speaker).toMatchObject({
        userId: asha.userId,
        email: asha.email.toLowerCase(),
      });
      await platform.prisma.sessionSpeaker.create({
        data: {
          sessionId: second.sessionId,
          speakerId: speaker.id,
          role: 'KEYNOTE',
        },
      });
      expect((await talks(asha))[0].sessions).toEqual([]);

      await platform.prisma.programSession.update({
        where: { id: second.sessionId },
        data: { status: 'PUBLISHED', chairId: speaker.id },
      });
      expect(await talks(asha)).toMatchObject([
        {
          id: speaker.id,
          conference: { id: second.conferenceId, timezone: 'Asia/Kolkata' },
          sessions: [{ id: second.sessionId, roles: ['KEYNOTE', 'CHAIR'] }],
        },
      ]);
    });

    it('lets speakers change what people read about them, and only that', async () => {
      const [{ id }] = await talks(asha);
      const change = (user: { token: string }, body: object) =>
        platform.call('patch', `/my-talks/${id}`, { token: user.token, body });
      await change(asha, { bio: 'Studies sleep.', institution: '' }).expect(
        200,
      );
      expect((await talks(asha))[0]).toMatchObject({
        name: 'Asha Rao',
        bio: 'Studies sleep.',
        institution: null,
      });
      await change(tenant.admin, { bio: 'Hacked' }).expect(404);
      await change(asha, { userId: tenant.admin.userId }).expect(400);
    });

    it('waits for the address to be confirmed', async () => {
      const email = `late-${Date.now()}@example.com`;
      const register = await platform
        .call('post', '/auth/register', {
          body: {
            email,
            password: 'a-long-password',
            firstName: 'Late',
            lastName: 'Comer',
          },
        })
        .expect(201);
      const userId = register.body.id as string;
      const { body: speaker } = await addSpeaker({ email }).expect(201);
      expect(speaker.userId).toBeNull();

      const token = platform.sent.find(({ to }) => to === email)!
        .arguments[0] as string;
      await platform
        .call('post', '/auth/verify-email', { body: { token } })
        .expect((response) => expect(response.status).toBeLessThan(300));
      const linked = await platform.prisma.speaker.findUniqueOrThrow({
        where: { id: speaker.id },
      });
      expect(linked.userId).toBe(userId);
    });

    it('never shows the address in the programme', async () => {
      const { text } = await platform
        .call('get', `/conferences/${second.conferenceId}/program`)
        .expect(200);
      expect(text).toContain('Asha Rao');
      expect(text.toLowerCase()).not.toContain(asha.email.toLowerCase());
    });
  });

  describe('a volunteer', () => {
    it('checks people in at their event, and sees no list of registrants', async () => {
      const volunteer = await platform.createMember(
        tenant.organizationId,
        'Volunteer',
      );
      await platform.prisma.membershipRoleScope.create({
        data: {
          membershipId: volunteer.membershipId,
          roleId: platform.roleIds.Volunteer,
          conferenceId: second.conferenceId,
        },
      });
      const attendee = await platform.createUser('attendee');
      const cancelled = await platform.createRegistration(
        second,
        attendee.userId,
      );
      await platform.prisma.registration.update({
        where: { id: cancelled.id },
        data: { status: 'CANCELLED' },
      });
      const current = await platform.createRegistration(
        second,
        attendee.userId,
      );
      // The cancelled one must not win, whichever of the two is newer.
      await platform.prisma.registration.update({
        where: { id: current.id },
        data: { registeredAt: new Date(Date.now() - 86_400_000) },
      });
      const checkIn = (event: TestEvent) =>
        platform.call(
          'post',
          '/checkins',
          as(volunteer, {
            conferenceId: event.conferenceId,
            email: attendee.email,
            checkinType: 'MAIN_EVENT',
          }),
        );
      const { body } = await checkIn(second).expect(201);
      expect(body.checkin.registrationId).toBe(current.id);
      await checkIn(tenant).expect(403);
      // Names, but never the code that opens the door.
      const { body: list } = await platform
        .call(
          'get',
          `/conferences/${second.conferenceId}/checkins`,
          as(volunteer),
        )
        .expect(200);
      expect(Object.keys(list[0].registration).sort()).toEqual([
        'id',
        'registrationNumber',
        'user',
      ]);
      await platform
        .call(
          'get',
          `/conferences/${second.conferenceId}/registrations`,
          as(volunteer),
        )
        .expect(403);
      await platform
        .call(
          'get',
          `/organizations/${tenant.organizationId}/members`,
          as(volunteer),
        )
        .expect(403);
    });
  });

  describe('my events', () => {
    const mine = async (user: { token: string }) =>
      (
        await platform
          .call('get', '/my-events', { token: user.token })
          .expect(200)
      ).body as {
        conference: { id: string };
        team: { roles: string[] } | null;
      }[];

    it('says what I do at each event, in every organization', async () => {
      const ticket = await platform.createRegistration(other, asha.userId);
      await platform.createAbstract(tenant, asha.userId);
      const session = await platform.prisma.programSession.findUniqueOrThrow({
        where: { id: second.sessionId },
      });
      // Nothing but the chair links her to this one.
      await platform.prisma.programSession.create({
        data: {
          conferenceId: second.conferenceId,
          title: 'Chaired only',
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          endTime: session.endTime,
          status: 'PUBLISHED',
          chairId: session.chairId,
        },
      });
      const events = new Map(
        (await mine(asha)).map((event) => [event.conference.id, event]),
      );
      expect(events.size).toBe(3);
      expect(events.get(other.conferenceId)).toMatchObject({
        registrations: [
          { id: ticket.id, status: 'CONFIRMED', category: 'Standard' },
        ],
        abstracts: null,
        reviews: null,
        talks: null,
        team: null,
      });
      expect(events.get(tenant.conferenceId)).toMatchObject({
        registrations: [],
        abstracts: { total: 1, needRevision: 0 },
        reviews: null,
      });
      expect(events.get(second.conferenceId)).toMatchObject({
        abstracts: { total: 1 },
        reviews: { total: 0, open: 0 },
        talks: { sessions: 2 },
        team: null,
      });
    });

    it('limits a team role to its event, and needs a sign-in', async () => {
      const staff = await platform.createMember(
        tenant.organizationId,
        'Registration Staff',
      );
      const roles = async () =>
        (await mine(staff)).map(({ conference, team }) => [
          conference.id,
          team,
        ]);
      expect(await roles()).toHaveLength(2);
      await platform.prisma.membershipRoleScope.create({
        data: {
          membershipId: staff.membershipId,
          roleId: platform.roleIds['Registration Staff'],
          conferenceId: tenant.conferenceId,
        },
      });
      expect(await roles()).toEqual([
        [
          tenant.conferenceId,
          {
            organizationId: tenant.organizationId,
            roles: ['Registration Staff'],
            canCheckIn: true,
          },
        ],
      ]);
      await platform.call('get', '/my-events').expect(401);
    });
  });
});

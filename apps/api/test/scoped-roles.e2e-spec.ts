import { randomUUID } from 'node:crypto';
import {
  TestPlatform,
  type Member,
  type Tenant,
  type TestEvent,
} from './tenant-fixtures';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
interface Grant {
  roleId: string;
  conferenceId?: string;
  trackId?: string;
}

describe('Roles limited to an event or a track (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let other: TestEvent;
  let outsider: Tenant;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    tenant = await platform.createTenant('scoped');
    outsider = await platform.createTenant('outsider');
    other = await platform.createEvent(
      tenant.organizationId,
      tenant.owner.userId,
      'Second event',
      'second',
    );
  });
  afterAll(() => platform.stop());

  const as = (member: { token: string }, body?: object) => ({
    token: member.token,
    organizationId: tenant.organizationId,
    body,
  });
  const setRoles = (member: Member, roles: Grant[]) =>
    platform.call(
      'patch',
      `/organizations/${tenant.organizationId}/members/${member.membershipId}`,
      as(tenant.owner, { roles }),
    );
  const role = (name: string, scope: Omit<Grant, 'roleId'> = {}): Grant => ({
    roleId: platform.roleIds[name],
    ...scope,
  });
  const memberWith = async (...roles: Grant[]) => {
    const member = await platform.createMember(
      tenant.organizationId,
      'Registration Staff',
    );
    await setRoles(member, roles).expect(200);
    return member;
  };

  describe('a role limited to one event', () => {
    /** One record of every kind that is reached by its own id. */
    async function createRecords(event: TestEvent) {
      const { prisma } = platform;
      const { conferenceId } = event;
      const { userId } = await platform.createUser('visitor');
      const registration = await platform.createRegistration(event, userId);
      const abstract = await platform.createAbstract(
        event,
        userId,
        event.trackId,
      );
      const job = {
        organizationId: tenant.organizationId,
        conferenceId,
        requestedBy: userId,
        type: 'REGISTRATIONS',
      };
      const [
        order,
        certificate,
        assignment,
        presentation,
        exhibitor,
        exportJob,
        importJob,
        sponsor,
      ] = await Promise.all([
        prisma.order.create({
          data: {
            conferenceId,
            registrationId: registration.id,
            orderNumber: randomUUID(),
            subtotal: '100.00',
            total: '100.00',
            currency: 'INR',
          },
        }),
        prisma.certificate.create({
          data: {
            conferenceId,
            registrationId: registration.id,
            certificateType: 'PARTICIPATION',
            certificateNumber: randomUUID(),
            verificationCode: randomUUID(),
          },
        }),
        prisma.reviewAssignment.create({
          data: {
            conferenceId,
            abstractId: abstract.id,
            reviewerId: tenant.reviewerId,
          },
        }),
        prisma.presentationAssignment.create({
          data: {
            sessionId: event.sessionId,
            title: 'Talk',
            startTime: new Date(),
            endTime: new Date(),
          },
        }),
        prisma.exhibitor.create({
          data: {
            conferenceId,
            companyName: 'Booth',
            staff: { create: { name: 'Helper' } },
          },
          include: { staff: true },
        }),
        prisma.exportJob.create({ data: job }),
        prisma.importJob.create({ data: { ...job, sourceFileId: 'none' } }),
        prisma.sponsor.create({
          data: { conferenceId, name: 'Sponsor', tier: 'GOLD' },
        }),
      ]);
      return {
        ...event,
        abstract: abstract.id,
        order: order.id,
        certificate: certificate.id,
        assignment: assignment.id,
        presentation: presentation.id,
        exhibitor: exhibitor.id,
        exhibitorStaff: exhibitor.staff[0].id,
        exportJob: exportJob.id,
        importJob: importJob.id,
        sponsor: sponsor.id,
      };
    }
    type Records = Awaited<ReturnType<typeof createRecords>>;

    let staff: Member;
    let own: Records;
    let foreign: Records;

    beforeAll(async () => {
      // The widest role there is below an owner, so only the limit can refuse.
      staff = await memberWith(
        role('Organization Admin', { conferenceId: tenant.conferenceId }),
      );
      [own, foreign] = await Promise.all([
        createRecords(tenant),
        createRecords(other),
      ]);
    });

    const conference = (path: string) => (r: Records) =>
      `/conferences/${r.conferenceId}${path}`;
    const ROUTES: [Method, string, (r: Records) => string, object?][] = [
      ['get', 'event', conference('')],
      ['patch', 'event', conference(''), {}],
      ['patch', 'event status', conference('/status'), {}],
      ['post', 'event publishing', conference('/publish')],
      ['get', 'settings', conference('/settings')],
      ['put', 'settings', conference('/settings'), { nonsense: true }],
      ['get', 'tracks', conference('/tracks')],
      ['get', 'form fields', conference('/form-fields')],
      ['get', 'abstracts', conference('/abstracts')],
      ['get', 'review dashboard', conference('/review-assignments/dashboard')],
      ['post', 'auto-assign', conference('/review-assignments/auto'), {}],
      ['get', 'sessions', conference('/sessions')],
      ['get', 'speakers', conference('/speakers')],
      ['get', 'sponsors', conference('/sponsors')],
      ['get', 'exhibitors', conference('/exhibitors')],
      ['get', 'registrations', conference('/registrations')],
      ['get', 'categories', conference('/registration-categories')],
      ['get', 'orders', conference('/orders')],
      ['get', 'check-ins', conference('/checkins')],
      ['get', 'attendance', conference('/attendance')],
      ['get', 'certificates', conference('/certificates')],
      ['get', 'exports', conference('/exports')],
      ['get', 'imports', conference('/imports')],
      [
        'get',
        'dashboard',
        conference('/reports/dashboard?section=conference-overview'),
      ],
      ['get', 'abstract', (r) => conference(`/abstracts/${r.abstract}`)(r)],
      [
        'get',
        'abstract reviews',
        (r) => conference(`/abstracts/${r.abstract}/reviews`)(r),
      ],
      [
        'post',
        'abstract force-submit',
        (r) => conference(`/abstracts/${r.abstract}/force-submit`)(r),
      ],
      [
        'get',
        'conflict check',
        (r) =>
          conference(
            `/reviewers/${tenant.reviewerId}/conflict-check?abstractId=${r.abstract}`,
          )(r),
      ],
      ['post', 'decision', (r) => `/abstracts/${r.abstract}/decision`, {}],
      [
        'post',
        'revision request',
        (r) => `/abstracts/${r.abstract}/request-revision`,
        {},
      ],
      [
        'post',
        'reassignment',
        (r) => `/review-assignments/${r.assignment}/reassign`,
        {},
      ],
      ['get', 'order', (r) => `/orders/${r.order}/organizer`],
      ['post', 'approval', (r) => `/orders/${r.order}/approve-payment`],
      ['post', 'rejection', (r) => `/orders/${r.order}/reject-payment`, {}],
      ['post', 'refund', (r) => `/orders/${r.order}/refund`, {}],
      ['get', 'invoice', (r) => `/orders/${r.order}/invoice/organizer`],
      ['get', 'certificate', (r) => `/certificates/${r.certificate}/organizer`],
      ['post', 'issuing', (r) => `/certificates/${r.certificate}/issue`],
      [
        'post',
        'certificate PDF',
        (r) => `/certificates/${r.certificate}/regenerate-pdf`,
      ],
      ['post', 'revoking', (r) => `/certificates/${r.certificate}/revoke`],
      ['get', 'session', (r) => `/sessions/${r.sessionId}`],
      ['patch', 'session', (r) => `/sessions/${r.sessionId}`, {}],
      ['post', 'session publishing', (r) => `/sessions/${r.sessionId}/publish`],
      [
        'put',
        'session speakers',
        (r) => `/sessions/${r.sessionId}/speakers`,
        {},
      ],
      ['get', 'presentations', (r) => `/sessions/${r.sessionId}/presentations`],
      [
        'post',
        'presentation',
        (r) => `/sessions/${r.sessionId}/presentations`,
        {},
      ],
      ['patch', 'presentation', (r) => `/presentations/${r.presentation}`, {}],
      ['delete', 'presentation', (r) => `/presentations/${r.presentation}`],
      ['patch', 'speaker', (r) => `/speakers/${r.speakerId}`, {}],
      ['delete', 'speaker', (r) => `/speakers/${r.speakerId}`],
      ['patch', 'exhibitor', (r) => `/exhibitors/${r.exhibitor}`, {}],
      [
        'post',
        'exhibitor staff',
        (r) => `/exhibitors/${r.exhibitor}/staff`,
        {},
      ],
      [
        'delete',
        'exhibitor staff',
        (r) => `/exhibitor-staff/${r.exhibitorStaff}`,
      ],
      ['get', 'export', (r) => `/exports/${r.exportJob}`],
      ['get', 'import', (r) => `/imports/${r.importJob}`],
      [
        'post',
        'price',
        (r) => `/registration-categories/${r.categoryId}/types`,
        {},
      ],
    ];

    // As a whole row: Jest would take a missing body for its `done` callback.
    it.each(
      ROUTES.map((route) => ({ name: `${route[0]} ${route[1]}`, route })),
    )(
      '$name works for that event and no other',
      async ({ route: [method, , path, body] }) => {
        const mine = await platform.call(method, path(own), as(staff, body));
        expect(mine.status).not.toBe(403);
        await platform.call(method, path(foreign), as(staff, body)).expect(403);
      },
    );

    it('follows the event and abstract named in a request body', async () => {
      const checkin = (conferenceId: string) =>
        platform.call('post', '/checkins', as(staff, { conferenceId }));
      await checkin(own.conferenceId).expect(400);
      await checkin(foreign.conferenceId).expect(403);

      const assign = (r: Records) =>
        platform.call(
          'post',
          `/conferences/${r.conferenceId}/review-assignments`,
          as(staff, { abstractId: r.abstract }),
        );
      await assign(own).expect(400);
      await assign(foreign).expect(403);
    });

    it("cannot reach another event's sponsor through its own event", async () => {
      const path = `/conferences/${own.conferenceId}/sponsors/${foreign.sponsor}`;
      await platform.call('patch', path, as(staff, {})).expect(404);
      await platform.call('delete', path, as(staff)).expect(404);
    });

    it('lists only that event', async () => {
      const { body } = await platform
        .call('get', '/conferences', as(staff))
        .expect(200);
      expect(body.map(({ id }: { id: string }) => id)).toEqual([
        tenant.conferenceId,
      ]);
    });

    it('gives nothing in the organization itself', async () => {
      const organization = `/organizations/${tenant.organizationId}`;
      const refused: [Method, string, object?][] = [
        ['post', '/conferences', {}],
        ['patch', organization, {}],
        ['post', `${organization}/members`, {}],
        ['patch', `${organization}/members/${staff.membershipId}`, {}],
        ['get', '/audit-log'],
        ['get', '/email-templates'],
        ['put', `/reviewers/${tenant.reviewerId}/profile`, {}],
      ];
      for (const [method, path, body] of refused) {
        await platform.call(method, path, as(staff, body)).expect(403);
      }
      // A body cannot point an organization-wide route at the member's event.
      await platform
        .call(
          'post',
          '/conferences',
          as(staff, { conferenceId: tenant.conferenceId }),
        )
        .expect(403);
    });

    it('tells the member what they may do in each event', async () => {
      const permissions = async (conferenceId: string) =>
        (
          await platform
            .call(
              'get',
              `/conferences/${conferenceId}/my-permissions`,
              as(staff),
            )
            .expect(200)
        ).body as string[];
      expect(await permissions(own.conferenceId)).toContain('payment.manage');
      expect(await permissions(foreign.conferenceId)).toEqual([]);
    });

    it('adds up with a role for the whole organization', async () => {
      const member = await memberWith(
        role('Registration Staff'),
        role('Finance Manager', { conferenceId: tenant.conferenceId }),
      );
      const get = (event: TestEvent, path: string) =>
        platform.call(
          'get',
          `/conferences/${event.conferenceId}/${path}`,
          as(member),
        );
      await get(tenant, 'registrations').expect(200);
      await get(other, 'registrations').expect(200);
      await get(tenant, 'orders').expect(200);
      await get(other, 'orders').expect(403);
      const { body } = await platform
        .call('get', '/conferences', as(member))
        .expect(200);
      expect(body).toHaveLength(2);
    });
  });

  describe('a track chair limited to one track', () => {
    let event: TestEvent;
    let chair: Member;
    let ids: Record<'mine' | 'otherTrack' | 'noTrack' | 'otherEvent', string>;

    beforeEach(async () => {
      event = await platform.createEvent(
        tenant.organizationId,
        tenant.owner.userId,
        'Tracks',
        randomUUID(),
      );
      await platform.prisma.reviewerConference.create({
        data: {
          reviewerId: tenant.reviewerId,
          conferenceId: event.conferenceId,
        },
      });
      const secondTrack = await platform.prisma.conferenceTrack.create({
        data: { conferenceId: event.conferenceId, name: 'Second' },
      });
      const { userId } = await platform.createUser('author');
      const [mine, otherTrack, noTrack, otherEvent] = await Promise.all([
        platform.createAbstract(event, userId, event.trackId),
        platform.createAbstract(event, userId, secondTrack.id),
        platform.createAbstract(event, userId),
        platform.createAbstract(other, userId, other.trackId),
      ]);
      ids = {
        mine: mine.id,
        otherTrack: otherTrack.id,
        noTrack: noTrack.id,
        otherEvent: otherEvent.id,
      };
      chair = await memberWith(
        role('Track Chair', {
          conferenceId: event.conferenceId,
          trackId: event.trackId,
        }),
      );
    });

    const get = (path: string) =>
      platform.call(
        'get',
        `/conferences/${event.conferenceId}${path}`,
        as(chair),
      );

    it('sees only the abstracts of that track', async () => {
      const { body } = await get('/abstracts').expect(200);
      expect(body.map(({ id }: { id: string }) => id)).toEqual([ids.mine]);

      await get(`/abstracts/${ids.mine}`).expect(200);
      await get(`/abstracts/${ids.otherTrack}`).expect(403);
      await get(`/abstracts/${ids.noTrack}`).expect(403);
      await get(`/abstracts/${ids.otherTrack}/reviews`).expect(403);
    });

    it('decides only on the abstracts of that track', async () => {
      const decide = (abstractId: string) =>
        platform.call(
          'post',
          `/abstracts/${abstractId}/decision`,
          as(chair, { decision: 'ACCEPTED' }),
        );
      await decide(ids.otherTrack).expect(403);
      await decide(ids.noTrack).expect(403);
      await decide(ids.otherEvent).expect(403);
      await decide(ids.mine).expect(201);
    });

    it('assigns reviewers only within that track', async () => {
      const assign = (abstractId: string) =>
        platform.call(
          'post',
          `/conferences/${event.conferenceId}/review-assignments`,
          as(chair, { abstractId, reviewerId: tenant.reviewerId }),
        );
      await assign(ids.otherTrack).expect(403);
      await assign(ids.mine).expect(201);
      await platform.prisma.reviewAssignment.create({
        data: {
          conferenceId: event.conferenceId,
          abstractId: ids.otherTrack,
          reviewerId: tenant.reviewerId,
        },
      });

      const { body } = await get('/review-assignments/dashboard').expect(200);
      expect(body.assigned).toBe(1);
    });

    it('auto-assigns only within that track', async () => {
      await platform
        .call(
          'post',
          `/conferences/${event.conferenceId}/review-assignments/auto`,
          as(chair, { reviewersPerAbstract: 1 }),
        )
        .expect(201);
      const assignments = await platform.prisma.reviewAssignment.findMany({
        where: { conferenceId: event.conferenceId },
      });
      expect(assignments.map(({ abstractId }) => abstractId)).toEqual([
        ids.mine,
      ]);
    });

    it('can open the event but not run it', async () => {
      for (const path of ['', '/settings', '/tracks', '/form-fields']) {
        await get(path).expect(200);
      }
      await platform.call('get', '/reviewers', as(chair)).expect(200);
      await get('/reviewers').expect(200);
      const { body } = await get('/my-permissions').expect(200);
      expect(body).toContain('decision.record');

      await get('/registrations').expect(403);
      await platform
        .call(
          'patch',
          `/conferences/${event.conferenceId}`,
          as(chair, { name: 'Mine' }),
        )
        .expect(403);
      await platform
        .call('get', `/conferences/${other.conferenceId}`, as(chair))
        .expect(403);
    });
  });

  describe('handing out limited roles', () => {
    let member: Member;
    beforeEach(async () => {
      member = await platform.createMember(
        tenant.organizationId,
        'Registration Staff',
      );
    });

    it('shows the limit in the member list', async () => {
      await setRoles(member, [
        role('Finance Manager', { conferenceId: tenant.conferenceId }),
        role('Track Chair', {
          conferenceId: other.conferenceId,
          trackId: other.trackId,
        }),
      ]).expect(200);

      const { body } = await platform
        .call(
          'get',
          `/organizations/${tenant.organizationId}/members`,
          as(tenant.owner),
        )
        .expect(200);
      const { roles } = body.find(
        ({ id }: { id: string }) => id === member.membershipId,
      );
      expect(roles).toHaveLength(2);
      expect(roles).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            role: expect.objectContaining({ name: 'Finance Manager' }),
            scopes: [
              {
                conference: {
                  id: tenant.conferenceId,
                  name: 'scoped conference',
                },
                track: null,
              },
            ],
          }),
          expect.objectContaining({
            role: expect.objectContaining({ name: 'Track Chair' }),
            scopes: [
              {
                conference: {
                  id: other.conferenceId,
                  name: 'Second event conference',
                },
                track: { id: other.trackId, name: 'Second event track' },
              },
            ],
          }),
        ]),
      );
    });

    it('refuses limits that do not fit', async () => {
      const refused: Grant[][] = [
        // Someone else's event, and a track of a different event.
        [role('Finance Manager', { conferenceId: outsider.conferenceId })],
        [
          role('Track Chair', {
            conferenceId: tenant.conferenceId,
            trackId: other.trackId,
          }),
        ],
        [role('Track Chair', { trackId: tenant.trackId })],
        // An owner always owns everything.
        [role('Organization Owner', { conferenceId: tenant.conferenceId })],
        // A track only limits work on abstracts.
        [
          role('Finance Manager', {
            conferenceId: tenant.conferenceId,
            trackId: tenant.trackId,
          }),
        ],
        // For everything and for one event at once.
        [
          role('Track Chair'),
          role('Track Chair', { conferenceId: tenant.conferenceId }),
        ],
      ];
      for (const roles of refused) {
        await setRoles(member, roles).expect(400);
      }
      expect(await platform.roleNames(member.membershipId)).toEqual([
        'Registration Staff',
      ]);
    });

    it('refuses the old list of role ids instead of ignoring it', async () => {
      await platform
        .call(
          'patch',
          `/organizations/${tenant.organizationId}/members/${member.membershipId}`,
          as(tenant.owner, { roleIds: [platform.roleIds['Track Chair']] }),
        )
        .expect(400);
    });

    it('invites someone to one event, and lets them decline', async () => {
      const invite = async (email: string) =>
        (
          await platform
            .call(
              'post',
              `/organizations/${tenant.organizationId}/members`,
              as(tenant.owner, {
                email,
                firstName: 'In',
                lastName: 'Vitee',
                roles: [
                  role('Registration Staff', {
                    conferenceId: tenant.conferenceId,
                  }),
                ],
              }),
            )
            .expect(201)
        ).body.id as string;

      const accepting = await platform.createUser('accepting');
      const accepted = await invite(accepting.email);
      await platform
        .call('post', `/organizations/invitations/${accepted}/accept`, {
          token: accepting.token,
        })
        .expect(204);
      const list = (event: TestEvent) =>
        platform.call(
          'get',
          `/conferences/${event.conferenceId}/registrations`,
          as(accepting),
        );
      await list(tenant).expect(200);
      await list(other).expect(403);

      const declining = await platform.createUser('declining');
      const declined = await invite(declining.email);
      await platform
        .call('post', `/organizations/invitations/${declined}/decline`, {
          token: declining.token,
        })
        .expect(204);
    });

    it('says how far each role can be limited', async () => {
      const { body } = await platform
        .call(
          'get',
          `/organizations/${tenant.organizationId}/roles`,
          as(tenant.owner),
        )
        .expect(200);
      const limits = Object.fromEntries(
        body.map(({ name, limit }: { name: string; limit: string }) => [
          name,
          limit,
        ]),
      );
      expect(limits).toMatchObject({
        'Organization Owner': 'NONE',
        'Finance Manager': 'EVENT',
        'Track Chair': 'TRACK',
      });
    });

    it('keeps an event or track that a role depends on', async () => {
      await setRoles(member, [
        role('Track Chair', {
          conferenceId: other.conferenceId,
          trackId: other.trackId,
        }),
      ]).expect(200);
      // Losing the limit would silently widen the role.
      await expect(
        platform.prisma.conferenceTrack.delete({
          where: { id: other.trackId },
        }),
      ).rejects.toThrow();
    });
  });
});

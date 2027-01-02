import { randomUUID } from 'node:crypto';
import { TestPlatform, type Tenant } from './tenant-fixtures';

/**
 * Two organizations on one real database, exercised through the real HTTP
 * stack. Every test here is a release blocker (SRS: "Tenant isolation and
 * authorization tests are release blockers").
 */
describe('Tenant isolation', () => {
  let platform: TestPlatform;
  let a: Tenant;
  let b: Tenant;

  beforeAll(async () => {
    platform = await TestPlatform.start();
  });
  beforeEach(async () => {
    [a, b] = await Promise.all([
      platform.createTenant('alpha'),
      platform.createTenant('beta'),
    ]);
  });
  afterAll(() => platform.stop());

  const asAdminOfA = (body?: object) => ({
    token: a.admin.token,
    organizationId: a.organizationId,
    body,
  });
  const asOwnerOfA = (body?: object) => ({
    ...asAdminOfA(body),
    token: a.owner.token,
  });
  const asChairOfA = (body?: object) => ({
    ...asAdminOfA(body),
    token: a.chair.token,
  });

  describe('memberships and roles', () => {
    it('rejects acting in an organization the caller does not belong to', async () => {
      await platform
        .call('get', `/organizations/${b.organizationId}/members`, {
          token: a.owner.token,
          organizationId: b.organizationId,
        })
        .expect(403);
    });

    it("cannot change the roles of another organization's member", async () => {
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${b.owner.membershipId}`,
          asOwnerOfA({ roles: [{ roleId: platform.roleIds['Track Chair'] }] }),
        )
        .expect(404);
      expect(await platform.roleNames(b.owner.membershipId)).toEqual([
        'Organization Owner',
      ]);
    });

    it("cannot change the status of another organization's member", async () => {
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${b.admin.membershipId}`,
          asOwnerOfA({ status: 'DEACTIVATED' }),
        )
        .expect(404);
    });

    it("cannot assign another organization's custom role", async () => {
      const foreignRole = await platform.prisma.role.create({
        data: { organizationId: b.organizationId, name: 'Beta only' },
      });
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.chair.membershipId}`,
          asOwnerOfA({ roles: [{ roleId: foreignRole.id }] }),
        )
        .expect(400);
      expect(await platform.roleNames(a.chair.membershipId)).toEqual([
        'Track Chair',
      ]);
    });

    it("cannot invite someone with another organization's custom role", async () => {
      const foreignRole = await platform.prisma.role.create({
        data: { organizationId: b.organizationId, name: 'Beta only' },
      });
      const email = `invitee-${randomUUID()}@example.com`;
      await platform
        .call(
          'post',
          `/organizations/${a.organizationId}/members`,
          asOwnerOfA({
            email,
            firstName: 'In',
            lastName: 'Vitee',
            roles: [{ roleId: foreignRole.id }],
          }),
        )
        .expect(400);
      expect(
        await platform.prisma.user.findUnique({ where: { email } }),
      ).toBeNull();
    });

    it('does not let an admin promote themselves to owner', async () => {
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.admin.membershipId}`,
          asAdminOfA({
            roles: [{ roleId: platform.roleIds['Organization Owner'] }],
          }),
        )
        .expect(403);
      expect(await platform.roleNames(a.admin.membershipId)).toEqual([
        'Organization Admin',
      ]);
    });

    it('does not let an admin invite a new owner', async () => {
      await platform
        .call(
          'post',
          `/organizations/${a.organizationId}/members`,
          asAdminOfA({
            email: `invitee-${randomUUID()}@example.com`,
            firstName: 'In',
            lastName: 'Vitee',
            roles: [{ roleId: platform.roleIds['Organization Owner'] }],
          }),
        )
        .expect(403);
    });

    it('does not let an admin deactivate an owner', async () => {
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.owner.membershipId}`,
          asAdminOfA({ status: 'DEACTIVATED' }),
        )
        .expect(403);
    });

    it('keeps at least one active owner', async () => {
      const path = `/organizations/${a.organizationId}/members/${a.owner.membershipId}`;
      await platform
        .call('patch', path, asOwnerOfA({ status: 'DEACTIVATED' }))
        .expect(409);
      await platform
        .call(
          'patch',
          path,
          asOwnerOfA({
            roles: [{ roleId: platform.roleIds['Organization Admin'] }],
          }),
        )
        .expect(409);
    });

    it('lets an owner step down once another owner exists', async () => {
      await platform.createMember(a.organizationId, 'Organization Owner');
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.owner.membershipId}`,
          asOwnerOfA({
            roles: [{ roleId: platform.roleIds['Organization Admin'] }],
          }),
        )
        .expect(200);
      expect(await platform.roleNames(a.owner.membershipId)).toEqual([
        'Organization Admin',
      ]);
    });

    it('still lets an admin manage members below them', async () => {
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.chair.membershipId}`,
          asAdminOfA({
            roles: [{ roleId: platform.roleIds['Conference Admin'] }],
          }),
        )
        .expect(200);
      expect(await platform.roleNames(a.chair.membershipId)).toEqual([
        'Conference Admin',
      ]);
    });

    it('lets a Super Admin appoint an owner without being a member', async () => {
      const superAdmin = await platform.createUser('super');
      await platform.prisma.user.update({
        where: { id: superAdmin.userId },
        data: { isSuperAdmin: true },
      });
      await platform
        .call(
          'patch',
          `/organizations/${a.organizationId}/members/${a.admin.membershipId}`,
          {
            ...asAdminOfA({
              roles: [{ roleId: platform.roleIds['Organization Owner'] }],
            }),
            token: superAdmin.token,
          },
        )
        .expect(200);
    });
  });

  describe('personal data', () => {
    it('never returns a password hash with a certificate', async () => {
      const participant = await platform.createUser('participant');
      const registration = await platform.createRegistration(
        a,
        participant.userId,
      );
      const certificate = await platform.prisma.certificate.create({
        data: {
          conferenceId: a.conferenceId,
          registrationId: registration.id,
          certificateType: 'PARTICIPATION',
          certificateNumber: randomUUID(),
          verificationCode: randomUUID(),
          status: 'ISSUED',
        },
      });
      const viewed = await platform
        .call('get', `/certificates/${certificate.id}/organizer`, asAdminOfA())
        .expect(200);
      const reissued = await platform
        .call('post', `/certificates/${certificate.id}/issue`, asAdminOfA())
        .expect(201);
      for (const { body } of [viewed, reissued]) {
        expect(body.registration.user.firstName).toBe('participant');
        expect(JSON.stringify(body)).not.toMatch(/passwordHash|isSuperAdmin/);
      }
    });

    // The authors of a submitted abstract can no longer be changed.
    const draftOf = (tenant: Tenant, userId: string) =>
      platform.createAbstract(tenant, userId, undefined, 'DRAFT');

    it("does not reveal another submitter's author details by email", async () => {
      const email = `author-${randomUUID()}@example.com`;
      const author = (details: object) => ({
        authors: [
          {
            lastName: 'Author',
            email,
            isPresenting: true,
            isCorresponding: true,
            ...details,
          },
        ],
      });
      const [first, second] = await Promise.all([
        platform.createUser('first'),
        platform.createUser('second'),
      ]);
      const firstAbstract = await draftOf(a, first.userId);
      const secondAbstract = await draftOf(b, second.userId);
      await platform
        .call('put', `/abstracts/${firstAbstract.id}/authors`, {
          token: first.token,
          body: author({
            firstName: 'Vera',
            mobile: '+91-99999-00000',
            institution: 'Private Hospital',
          }),
        })
        .expect(200);
      await platform
        .call('put', `/abstracts/${secondAbstract.id}/authors`, {
          token: second.token,
          body: author({ firstName: 'Typed', institution: 'My Institute' }),
        })
        .expect(200);

      const read = async (id: string, token: string) =>
        (await platform.call('get', `/abstracts/${id}`, { token }).expect(200))
          .body.authors[0].author;
      expect(await read(secondAbstract.id, second.token)).toMatchObject({
        firstName: 'Typed',
        mobile: null,
        institution: 'My Institute',
      });
      expect(await read(firstAbstract.id, first.token)).toMatchObject({
        firstName: 'Vera',
        mobile: '+91-99999-00000',
        institution: 'Private Hospital',
      });
    });

    it('replaces an abstract’s authors without leaving old personal data behind', async () => {
      const submitter = await platform.createUser('submitter');
      const abstract = await draftOf(a, submitter.userId);
      const email = `replaced-${randomUUID()}@example.com`;
      const save = (firstName: string, authorEmail: string) =>
        platform
          .call('put', `/abstracts/${abstract.id}/authors`, {
            token: submitter.token,
            body: {
              authors: [
                {
                  firstName,
                  lastName: 'X',
                  email: authorEmail,
                  isPresenting: true,
                  isCorresponding: true,
                },
              ],
            },
          })
          .expect(200);
      await save('Old', email);
      await save('New', `new-${randomUUID()}@example.com`);
      expect(await platform.prisma.author.count({ where: { email } })).toBe(0);
    });
  });

  describe("another organization's ids", () => {
    it('cannot assign its reviewer', async () => {
      const abstract = await platform.createAbstract(a, a.owner.userId);
      await platform
        .call(
          'post',
          `/conferences/${a.conferenceId}/review-assignments`,
          asChairOfA({ abstractId: abstract.id, reviewerId: b.reviewerId }),
        )
        .expect(404);
    });

    it('cannot reassign a review to its reviewer', async () => {
      const abstract = await platform.createAbstract(a, a.owner.userId);
      const assignment = await platform.prisma.reviewAssignment.create({
        data: {
          conferenceId: a.conferenceId,
          abstractId: abstract.id,
          reviewerId: a.reviewerId,
        },
      });
      await platform
        .call(
          'post',
          `/review-assignments/${assignment.id}/reassign`,
          asChairOfA({ reviewerId: b.reviewerId }),
        )
        .expect(404);
      const unchanged =
        await platform.prisma.reviewAssignment.findUniqueOrThrow({
          where: { id: assignment.id },
        });
      expect(unchanged.status).toBe('PENDING');
    });

    it('cannot run a conflict check on its reviewer or abstract', async () => {
      const [own, foreign] = await Promise.all([
        platform.createAbstract(a, a.owner.userId),
        platform.createAbstract(b, b.owner.userId),
      ]);
      const check = (reviewerId: string, abstractId: string) =>
        platform.call(
          'get',
          `/conferences/${a.conferenceId}/reviewers/${reviewerId}/conflict-check?abstractId=${abstractId}`,
          asChairOfA(),
        );
      await check(a.reviewerId, own.id).expect(200);
      await check(b.reviewerId, own.id).expect(404);
      await check(a.reviewerId, foreign.id).expect(404);
    });

    it('cannot put its speaker in a session', async () => {
      await platform
        .call(
          'put',
          `/sessions/${a.sessionId}/speakers`,
          asAdminOfA({
            assignments: [{ speakerId: b.speakerId, role: 'SPEAKER' }],
          }),
        )
        .expect(400);
    });

    it('cannot put its track on a session', async () => {
      await platform
        .call(
          'patch',
          `/sessions/${a.sessionId}`,
          asAdminOfA({ trackId: b.trackId }),
        )
        .expect(400);
      await platform
        .call(
          'post',
          `/conferences/${a.conferenceId}/sessions`,
          asAdminOfA({
            title: 'New',
            room: 'Hall 1',
            trackId: b.trackId,
            sessionDate: new Date(Date.now() + 31 * 86_400_000).toISOString(),
            startTime: '2030-01-01T09:00:00.000Z',
            endTime: '2030-01-01T10:00:00.000Z',
          }),
        )
        .expect(400);
    });

    it('cannot submit an abstract to its track', async () => {
      const submitter = await platform.createUser('submitter');
      const draft = { title: 'T', submissionType: 'ORAL' };
      await platform
        .call('post', `/conferences/${a.conferenceId}/abstracts`, {
          token: submitter.token,
          body: { ...draft, trackId: b.trackId },
        })
        .expect(400);
      await platform
        .call('post', `/conferences/${a.conferenceId}/abstracts`, {
          token: submitter.token,
          body: { ...draft, trackId: a.trackId },
        })
        .expect(201);
    });

    it('cannot record attendance for its session', async () => {
      const participant = await platform.createUser('participant');
      const registration = await platform.createRegistration(
        a,
        participant.userId,
      );
      const scan = (sessionId: string) =>
        platform.call(
          'post',
          '/checkins',
          asAdminOfA({
            conferenceId: a.conferenceId,
            registrationNumber: registration.registrationNumber,
            checkinType: 'SESSION',
            sessionId,
          }),
        );
      await scan(b.sessionId).expect(400);
      await scan(a.sessionId).expect(201);
    });
  });

  it('serves conference settings from a database built only by migrations', async () => {
    await platform
      .call('get', `/conferences/${a.conferenceId}/settings`, asAdminOfA())
      .expect(200);
  });
});

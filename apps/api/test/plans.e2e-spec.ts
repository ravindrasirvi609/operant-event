import { TestPlatform, type Member, type Tenant } from './tenant-fixtures';

const DAY = 86_400_000;

describe('Plans', () => {
  let platform: TestPlatform;
  let superAdmin: string;
  beforeAll(async () => {
    platform = await TestPlatform.start();
    const { userId, token } = await platform.createUser('super');
    await platform.prisma.user.update({
      where: { id: userId },
      data: { isSuperAdmin: true },
    });
    superAdmin = token;
  });
  afterAll(() => platform.stop());

  const setPlan = (tenant: Tenant, body: object, token = superAdmin) =>
    platform.call('patch', `/organizations/${tenant.organizationId}/plan`, {
      token,
      body,
    });
  const as = ({ token }: Member, tenant: Tenant, body?: object) => ({
    token,
    organizationId: tenant.organizationId,
    body,
  });
  const readPlan = (tenant: Tenant, member = tenant.owner) =>
    platform.call(
      'get',
      `/organizations/${tenant.organizationId}/plan`,
      as(member, tenant),
    );

  it('puts a new organization on the free plan', async () => {
    const organization = await platform.prisma.organization.create({
      data: { name: 'New', slug: `new-${Date.now()}` },
    });
    expect(organization.plan).toBe('FREE');
  });

  it('shows the owner the plan, its limits and what is used', async () => {
    const tenant = await platform.createTenant('usage');
    await setPlan(tenant, { plan: 'STARTER' }).expect(200);
    const { userId } = await platform.createUser('guest');
    await platform.createRegistration(tenant, userId);

    const { body } = await readPlan(tenant).expect(200);
    expect(body).toMatchObject({
      plan: 'STARTER',
      planExpiresAt: null,
      isExpired: false,
      limits: { activeEvents: 5, registrationsPerEvent: 1000, members: 15 },
      usage: { activeEvents: 1, registrationsPerEvent: 1, members: 3 },
    });
  });

  it('keeps the plan from other organizations and from members without the right', async () => {
    const [tenant, other] = await Promise.all([
      platform.createTenant('private'),
      platform.createTenant('curious'),
    ]);
    await readPlan(tenant, other.owner).expect(403);
    await readPlan(tenant, tenant.chair).expect(403);
  });

  it('lets only a Super Admin set the plan, and only a valid one', async () => {
    const tenant = await platform.createTenant('selfservice');
    await setPlan(tenant, { plan: 'PRO' }, tenant.owner.token).expect(403);
    await setPlan(tenant, { plan: 'GOLD' }).expect(400);
    await setPlan(tenant, { plan: 'PRO', maxMembers: 0 }).expect(400);
    await setPlan(tenant, { plan: 'PRO', planExpiresAt: 'soon' }).expect(400);
  });

  it('goes back to the free limits the day after the plan ends', async () => {
    const tenant = await platform.createTenant('expiring');
    const date = (offset: number) =>
      new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);
    const paid = { plan: 'STARTER', maxMembers: 40 };

    const today = await setPlan(tenant, { ...paid, planExpiresAt: date(0) });
    expect(today.body).toMatchObject({
      isExpired: false,
      limits: { activeEvents: 5, members: 40 },
    });
    const over = await setPlan(tenant, { ...paid, planExpiresAt: date(-1) });
    expect(over.body).toMatchObject({
      isExpired: true,
      limits: { activeEvents: 1, members: 3 },
    });
  });

  it('publishes as many events at a time as the plan allows, also in parallel', async () => {
    const tenant = await platform.createTenant('events');
    await setPlan(tenant, { plan: 'PRO', maxActiveEvents: 2 }).expect(200);
    const drafts = await Promise.all(
      ['one', 'two', 'three'].map((slug) =>
        platform.createEvent(
          tenant.organizationId,
          tenant.owner.userId,
          slug,
          slug,
        ),
      ),
    );
    await platform.prisma.conference.updateMany({
      where: { id: { in: drafts.map(({ conferenceId }) => conferenceId) } },
      data: { status: 'DRAFT' },
    });
    await platform.prisma.conferenceSetting.updateMany({
      where: {
        conferenceId: { in: drafts.map(({ conferenceId }) => conferenceId) },
      },
      data: { registrationEnabled: false, abstractEnabled: false },
    });
    const publish = (conferenceId: string) =>
      platform.call(
        'post',
        `/conferences/${conferenceId}/publish`,
        as(tenant.owner, tenant),
      );

    const answers = await Promise.all(
      drafts.map(({ conferenceId }) => publish(conferenceId)),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    const refused = answers.findIndex(({ status }) => status === 409);
    expect(answers[refused].body.error.message).toContain('2 published events');

    // An event that is over makes room for the next one.
    await platform.prisma.conference.update({
      where: { id: tenant.conferenceId },
      data: { status: 'COMPLETED' },
    });
    await publish(drafts[refused].conferenceId).expect(201);
  });

  it('takes as many registrations as the plan allows, also in parallel', async () => {
    const tenant = await platform.createTenant('tickets');
    await setPlan(tenant, { plan: 'PRO', maxRegistrationsPerEvent: 2 });
    const people = await Promise.all(
      ['one', 'two', 'three', 'four'].map((name) => platform.createUser(name)),
    );
    const register = (token: string) =>
      platform.call(
        'post',
        `/conferences/${tenant.conferenceId}/registrations`,
        {
          token,
          body: { categoryId: tenant.categoryId },
        },
      );

    const answers = await Promise.all(
      people.map(({ token }) => register(token)),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([
      201, 201, 409, 409,
    ]);

    await platform.prisma.registration.updateMany({
      where: {
        conferenceId: tenant.conferenceId,
        id: answers.find(({ status }) => status === 201)!.body.id,
      },
      data: { status: 'CANCELLED' },
    });
    const refused = answers.findIndex(({ status }) => status === 409);
    await register(people[refused].token).expect(201);
  });

  it('counts open invitations as team members', async () => {
    const tenant = await platform.createTenant('team');
    await setPlan(tenant, { plan: 'PRO', maxMembers: 4 }).expect(200);
    const path = `/organizations/${tenant.organizationId}/members`;
    const invite = (email: string) =>
      platform.call(
        'post',
        path,
        as(tenant.owner, tenant, {
          email,
          firstName: 'New',
          lastName: 'Member',
          roles: [{ roleId: platform.roleIds['Track Chair'] }],
        }),
      );
    const email = `first-${Date.now()}@example.com`;
    await invite(email).expect(201);
    // Sending the same invitation again takes no second place.
    await invite(email).expect(201);
    await invite(`second-${Date.now()}@example.com`).expect(409);

    const setStatus = (status: string) =>
      platform.call(
        'patch',
        `${path}/${tenant.chair.membershipId}`,
        as(tenant.owner, tenant, { status }),
      );
    await setStatus('DEACTIVATED').expect(200);
    await invite(`third-${Date.now()}@example.com`).expect(201);
    await setStatus('ACTIVE').expect(409);
  });
});

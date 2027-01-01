import { TestPlatform, type Tenant } from './tenant-fixtures';

describe('Registrant lists (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let other: Tenant;
  let asha: Awaited<ReturnType<TestPlatform['createUser']>>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [tenant, other] = await Promise.all([
      platform.createTenant('registrants'),
      platform.createTenant('elsewhere'),
    ]);
    asha = await platform.createUser('asha');
    const bilal = await platform.createUser('bilal');
    await platform.createRegistration(tenant, asha.userId);
    const cancelled = await platform.createRegistration(tenant, bilal.userId);
    await platform.prisma.registration.update({
      where: { id: cancelled.id },
      data: { status: 'CANCELLED' },
    });
    await platform.createRegistration(other, asha.userId);
  });
  afterAll(() => platform.stop());

  const list = (query = '', member = tenant.admin, tenantId = tenant.organizationId) =>
    platform.call(
      'get',
      `/conferences/${tenant.conferenceId}/registrations${query}`,
      { token: member.token, organizationId: tenantId },
    );

  it('shows organizers who registered', async () => {
    const { body } = await list().expect(200);
    expect(body).toMatchObject({ total: 2, page: 1 });
    const row = body.items.find(
      ({ user }: { user: { email: string } }) => user.email === asha.email,
    );
    expect(row).toMatchObject({
      status: 'CONFIRMED',
      user: { firstName: 'asha', lastName: 'Test' },
      registrationType: { name: 'Standard', category: { name: 'Standard' } },
    });
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect(row).not.toHaveProperty('qrCode');
  });

  it('searches by name, email or number and filters by status', async () => {
    const emails = async (query: string) =>
      (await list(query).expect(200)).body.items.map(
        ({ user }: { user: { email: string } }) => user.email,
      );
    expect(await emails('?search=ASHA%20test')).toEqual([asha.email]);
    expect(await emails(`?search=${asha.email}`)).toEqual([asha.email]);
    expect(await emails('?status=CONFIRMED')).toEqual([asha.email]);
    expect(await emails('?search=nobody')).toEqual([]);
    expect(await emails('?page=2')).toEqual([]);
    await list('?status=WRONG').expect(400);
    await list('?page=0').expect(400);
  });

  it('is closed to other organizations and to members without permission', async () => {
    await list('', other.admin, other.organizationId).expect(404);
    await list('', tenant.chair).expect(403);
  });

  it("lists a person's own registrations across organizations", async () => {
    const { body } = await platform
      .call('get', '/registrations/mine', { token: asha.token })
      .expect(200);
    expect(
      body.map(({ conference }: { conference: { name: string } }) => conference.name).sort(),
    ).toEqual(['elsewhere conference', 'registrants conference']);
  });

  it.each([
    ['Registration Staff', { registrations: 200, checkins: 200, payments: 403, categories: 403 }],
    ['Finance Manager', { registrations: 200, checkins: 403, payments: 200, categories: 200 }],
  ])('%s sees only what the job needs', async (role, expected) => {
    const member = await platform.createMember(tenant.organizationId, role);
    const options = { token: member.token, organizationId: tenant.organizationId };
    const base = `/conferences/${tenant.conferenceId}`;
    const status = async (path: string) =>
      (await platform.call('get', `${base}/${path}`, options)).status;
    expect({
      registrations: await status('registrations'),
      checkins: await status('checkins'),
      payments: await status('orders'),
      categories: await status('registration-categories'),
    }).toEqual(expected);
  });
});

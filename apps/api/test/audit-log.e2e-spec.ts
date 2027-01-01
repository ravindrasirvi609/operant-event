import { TestPlatform, type Member, type Tenant } from './tenant-fixtures';

describe('Audit log (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;

  beforeAll(async () => {
    platform = await TestPlatform.start();
  });
  afterAll(() => platform.stop());
  beforeEach(async () => {
    tenant = await platform.createTenant('audit');
  });

  const by = (member: Member, from = tenant) => ({
    token: member.token,
    organizationId: from.organizationId,
  });
  const log = async (query = '') =>
    (await platform.call('get', `/audit-log${query}`, by(tenant.owner)).expect(200))
      .body as { total: number; items: Record<string, unknown>[] };

  it('records who changed what', async () => {
    await platform
      .call('patch', `/conferences/${tenant.conferenceId}`, {
        ...by(tenant.admin),
        body: { city: 'Nagpur' },
      })
      .expect(200);

    const { items, total } = await log();
    expect(total).toBe(1);
    expect(items[0]).toMatchObject({
      action: 'update',
      entityType: 'Conferences',
      entityId: tenant.conferenceId,
      conferenceId: tenant.conferenceId,
      newValues: { city: 'Nagpur' },
      actor: { id: tenant.admin.userId, email: tenant.admin.email },
    });
  });

  it('points at the thing that was created', async () => {
    const { body } = await platform
      .call('post', `/conferences/${tenant.conferenceId}/tracks`, {
        ...by(tenant.admin),
        body: { name: 'New track' },
      })
      .expect(201);
    expect((await log()).items[0]).toMatchObject({
      action: 'create',
      entityType: 'Tracks',
      entityId: body.id,
      conferenceId: tenant.conferenceId,
    });
  });

  it('records nothing for reading, refused or failed requests', async () => {
    const path = `/conferences/${tenant.conferenceId}`;
    await platform.call('get', path, by(tenant.admin)).expect(200);
    await platform
      .call('patch', path, { ...by(tenant.chair), body: { city: 'X' } })
      .expect(403);
    await platform
      .call('patch', path, { ...by(tenant.admin), body: { contactEmail: 'nope' } })
      .expect(400);
    expect((await log()).total).toBe(0);
  });

  it('records what a Super Admin does to an organization', async () => {
    const root = await platform.createUser('root');
    await platform.prisma.user.update({
      where: { id: root.userId },
      data: { isSuperAdmin: true },
    });
    await platform
      .call('patch', `/organizations/${tenant.organizationId}/status`, {
        token: root.token,
        body: { status: 'ACTIVE' },
      })
      .expect(200);
    expect((await log()).items[0]).toMatchObject({
      action: 'updateStatus',
      entityId: tenant.organizationId,
      actor: { id: root.userId },
    });
  });

  it('is visible to owners and admins of the same organization only', async () => {
    await platform
      .call('patch', `/conferences/${tenant.conferenceId}`, {
        ...by(tenant.admin),
        body: { city: 'Nagpur' },
      })
      .expect(200);
    const other = await platform.createTenant('other');
    const { body } = await platform
      .call('get', '/audit-log', by(other.owner, other))
      .expect(200);
    expect(body.total).toBe(0);
    await platform.call('get', '/audit-log', by(tenant.admin)).expect(200);
    await platform.call('get', '/audit-log', by(tenant.chair)).expect(403);
  });
});

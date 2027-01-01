import type { Prisma } from '@operant-event/database';
import { TestPlatform, type Tenant } from './tenant-fixtures';

const DAY = 86_400_000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

type Change = (platform: TestPlatform, tenant: Tenant) => Promise<unknown>;
const settings =
  (data: Prisma.ConferenceSettingUpdateInput): Change =>
  ({ prisma }, { conferenceId }) =>
    prisma.conferenceSetting.update({ where: { conferenceId }, data });
const conference =
  (data: Prisma.ConferenceUpdateInput): Change =>
  ({ prisma }, { conferenceId }) =>
    prisma.conference.update({ where: { id: conferenceId }, data });

const CLOSED: [string, Change][] = [
  ['submissions are switched off', settings({ abstractEnabled: false })],
  [
    'submissions have not opened',
    settings({ abstractStartDate: daysFromNow(1) }),
  ],
  ['the deadline has passed', settings({ abstractEndDate: daysFromNow(-1) })],
  ['the conference is a draft', conference({ status: 'DRAFT' })],
  ['the conference is under review', conference({ status: 'REVIEW' })],
  [
    'the organization is suspended',
    ({ prisma }, { organizationId }) =>
      prisma.organization.update({
        where: { id: organizationId },
        data: { status: 'SUSPENDED' },
      }),
  ],
];

describe('Abstract submission rules (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let author: Awaited<ReturnType<TestPlatform['createUser']>>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    author = await platform.createUser('author');
  });
  afterAll(() => platform.stop());
  beforeEach(async () => {
    tenant = await platform.createTenant('rules');
  });

  const create = () =>
    platform.call('post', `/conferences/${tenant.conferenceId}/abstracts`, {
      token: author.token,
      body: { title: 'Nano', submissionType: 'ORAL' },
    });
  const draft = async () => {
    const { body } = await create().expect(201);
    await platform
      .call('put', `/abstracts/${body.id}/versions`, {
        token: author.token,
        body: { formData: {} },
      })
      .expect(200);
    return body.id as string;
  };
  const submit = (id: string) =>
    platform.call('post', `/abstracts/${id}/submit`, { token: author.token });
  const isListed = async () => {
    const { body } = await platform
      .call('get', '/conferences/for-submission', { token: author.token })
      .expect(200);
    return body.some(({ id }: { id: string }) => id === tenant.conferenceId);
  };

  it('accepts abstracts while submissions are open', async () => {
    expect(await isListed()).toBe(true);
    await submit(await draft()).expect(201);
  });

  it.each(CLOSED)('accepts nothing when %s', async (_, close) => {
    const id = await draft();
    await close(platform, tenant);

    await create().expect(400);
    await submit(id).expect(400);
    expect(await isListed()).toBe(false);
  });

  it('lets an author send a requested revision after submissions closed', async () => {
    const id = await draft();
    await platform.prisma.abstract.update({
      where: { id },
      data: { status: 'REVISION_REQUIRED' },
    });
    await settings({ abstractEndDate: daysFromNow(-1) })(platform, tenant);
    await conference({ status: 'REVIEW' })(platform, tenant);

    const { body } = await submit(id).expect(201);
    expect(body.status).toBe('RESUBMITTED');
  });

  it('still lets an organizer submit a late draft', async () => {
    const id = await draft();
    await settings({ abstractEndDate: daysFromNow(-1) })(platform, tenant);
    await platform
      .call(
        'post',
        `/conferences/${tenant.conferenceId}/abstracts/${id}/force-submit`,
        { token: tenant.admin.token, organizationId: tenant.organizationId },
      )
      .expect(201);
  });
});

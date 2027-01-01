import type { ConferenceStatus } from '@operant-event/database';
import { FilesService } from '../src/files/files.service';
import { TestPlatform, type Tenant } from './tenant-fixtures';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

describe('Public event pages (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let slug: string;

  beforeAll(async () => {
    platform = await TestPlatform.start();
  });
  afterAll(() => platform.stop());
  beforeEach(async () => {
    tenant = await platform.createTenant('public');
    ({ slug } = await platform.prisma.organization.findUniqueOrThrow({
      where: { id: tenant.organizationId },
    }));
  });

  const event = () =>
    platform.call('get', `/public/organizations/${slug}/events/main`);
  const organization = () =>
    platform.call('get', `/public/organizations/${slug}`);
  const setStatus = (status: ConferenceStatus) =>
    platform.prisma.conference.update({
      where: { id: tenant.conferenceId },
      data: { status },
    });
  const asAdmin = () => ({
    token: tenant.admin.token,
    organizationId: tenant.organizationId,
  });
  const brand = (body: object) =>
    platform.call('patch', `/organizations/${tenant.organizationId}`, {
      ...asAdmin(),
      body,
    });
  const upload = (organizationId: string, mimeType: string) =>
    platform.app.get(FilesService).upload(organizationId, tenant.admin.userId, {
      fileName: 'logo.png',
      mimeType,
      size: PNG.length,
      buffer: PNG,
    });

  it('shows a visitor what the event is and what it costs', async () => {
    const { body } = await event().expect(200);
    expect(body).toMatchObject({
      organization: { slug },
      event: { id: tenant.conferenceId, name: 'public conference' },
      registration: {
        isOpen: true,
        categories: [{ name: 'Standard', price: '100', currency: 'INR' }],
      },
    });
    // Only what was chosen for the page.
    expect(JSON.stringify(body)).not.toMatch(
      /organizationId|createdBy|logoFileId|capacity/,
    );
  });

  it.each(['DRAFT', 'ARCHIVED'] as const)('hides a %s event', async (status) => {
    await setStatus(status);
    await event().expect(404);
    expect((await organization().expect(200)).body.events).toEqual([]);
  });

  it('keeps the page after submissions close', async () => {
    await setStatus('ONGOING');
    await event().expect(200);
    await platform
      .call('get', `/conferences/${tenant.conferenceId}/public-sponsors`)
      .expect(200);
  });

  it('hides everything of a suspended organization', async () => {
    await platform.prisma.organization.update({
      where: { id: tenant.organizationId },
      data: { status: 'SUSPENDED' },
    });
    await event().expect(404);
    await organization().expect(404);
  });

  it('does not offer registration when it is switched off', async () => {
    await platform.prisma.conferenceSetting.update({
      where: { conferenceId: tenant.conferenceId },
      data: { registrationEnabled: false },
    });
    const { body } = await event().expect(200);
    expect(body.registration.isOpen).toBe(false);
  });

  it("shows the organization's colour and logo", async () => {
    await platform
      .call('get', `/public/organizations/${slug}/logo`)
      .expect(404);
    const logo = await upload(tenant.organizationId, 'image/png');
    await brand({ brandColor: '#AA3300', logoFileId: logo.id }).expect(200);

    const { body } = await organization().expect(200);
    expect(body.organization).toMatchObject({
      brandColor: '#aa3300',
      hasLogo: true,
    });
    const image = await platform
      .call('get', `/public/organizations/${slug}/logo`)
      .expect(200);
    expect(image.headers['content-type']).toBe('image/png');
    expect(image.headers['x-content-type-options']).toBe('nosniff');

    await brand({ brandColor: null, logoFileId: null }).expect(200);
    expect((await organization()).body.organization).toMatchObject({
      brandColor: null,
      hasLogo: false,
    });
  });

  it('refuses a bad colour and a logo that is not its own image', async () => {
    const other = await platform.createTenant('other');
    await brand({ brandColor: 'red;}' }).expect(400);
    const foreign = await upload(other.organizationId, 'image/png');
    await brand({ logoFileId: foreign.id }).expect(400);
    const html = await upload(tenant.organizationId, 'text/html');
    await brand({ logoFileId: html.id }).expect(400);
  });
});

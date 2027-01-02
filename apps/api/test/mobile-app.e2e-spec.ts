import { randomUUID } from 'node:crypto';
import { FilesService } from '../src/files/files.service';
import { TestPlatform, type Tenant } from './tenant-fixtures';

// Earlier runs leave their organizations behind, and a search would find those too.
const run = randomUUID().slice(0, 8);
const ONE = `mobileone${run}`;
const TWO = `mobiletwo${run}`;

/** What the mobile app needs beyond the routes the website uses. */
describe('Mobile app routes (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let other: Tenant;
  let asha: Awaited<ReturnType<TestPlatform['createUser']>>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [tenant, other] = await Promise.all([
      platform.createTenant(ONE),
      platform.createTenant(TWO),
    ]);
    asha = await platform.createUser('asha');
  });
  afterAll(() => platform.stop());

  const directory = async (search: string, more = '') =>
    (
      await platform
        .call('get', `/events?search=${encodeURIComponent(search)}${more}`)
        .expect(200)
    ).body;
  const update = (data: object) =>
    platform.prisma.conference.update({
      where: { id: tenant.conferenceId },
      data,
    });

  it('lists events of every organization to anyone, without signing in', async () => {
    const body = await directory(`conference ${run}`);
    const ids = body.items.map(({ id }: { id: string }) => id);
    expect(ids).toEqual(
      expect.arrayContaining([tenant.conferenceId, other.conferenceId]),
    );
    expect(body.items[0]).toMatchObject({
      registrationOpen: true,
      abstractsOpen: true,
      organization: { hasLogo: false },
    });
    expect(JSON.stringify(body)).not.toMatch(
      /organizationId|createdBy|contactPhone|settings/,
    );
  });

  it('finds an event by several words, in any order', async () => {
    await update({ city: 'Pune' });
    const names = (await directory(`pune ${ONE}`)).items.map(
      ({ name }: { name: string }) => name,
    );
    expect(names).toEqual([`${ONE} conference`]);
    expect((await directory(`${ONE} delhi`)).items).toEqual([]);
  });

  it('leaves out drafts, past events and suspended organizations', async () => {
    const found = async () => (await directory(ONE)).total;
    await update({ status: 'DRAFT' });
    expect(await found()).toBe(0);
    await update({ status: 'OPEN' });
    expect(await found()).toBe(1);

    const event = await platform.prisma.conference.findUniqueOrThrow({
      where: { id: tenant.conferenceId },
    });
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
    await update({ startDate: daysAgo(4), endDate: daysAgo(3) });
    expect(await found()).toBe(0);
    // The website lists those that are over by themselves.
    expect((await directory(ONE, '&when=past')).total).toBe(1);
    expect((await directory(TWO, '&when=past')).total).toBe(0);
    await update({ startDate: event.startDate, endDate: event.endDate });

    const setStatus = (status: 'ACTIVE' | 'SUSPENDED') =>
      platform.prisma.organization.update({
        where: { id: tenant.organizationId },
        data: { status },
      });
    await setStatus('SUSPENDED');
    expect(await found()).toBe(0);
    await setStatus('ACTIVE');
  });

  it('says where and when the events I registered for are', async () => {
    await platform.createRegistration(tenant, asha.userId);
    const { body } = await platform
      .call('get', '/registrations/mine', { token: asha.token })
      .expect(200);
    expect(body[0].conference).toMatchObject({
      id: tenant.conferenceId,
      slug: 'main',
      timezone: 'Asia/Kolkata',
      organization: { name: ONE },
    });
    expect(body[0].conference.endDate).toBeDefined();
    expect(body[0]).not.toHaveProperty('qrCode');
  });

  it('names the conference of my abstracts and reviews', async () => {
    const abstract = await platform.createAbstract(tenant, asha.userId);
    await platform.prisma.reviewAssignment.create({
      data: {
        conferenceId: tenant.conferenceId,
        abstractId: abstract.id,
        reviewerId: tenant.reviewerId,
      },
    });
    const mine = await platform
      .call('get', '/abstracts/mine', { token: asha.token })
      .expect(200);
    expect(mine.body[0].conference).toEqual({ name: `${ONE} conference` });
    const reviews = await platform
      .call('get', '/review-assignments/mine', { token: tenant.chair.token })
      .expect(200);
    expect(reviews.body[0]).toMatchObject({
      conferenceName: `${ONE} conference`,
    });
    expect(reviews.body[0].abstract).not.toHaveProperty('submittedBy');
  });

  it('lets only the registrant download their invoice', async () => {
    const buyer = await platform.createUser('buyer');
    const registration = await platform.createRegistration(
      tenant,
      buyer.userId,
    );
    const order = await platform.prisma.order.create({
      data: {
        conferenceId: tenant.conferenceId,
        registrationId: registration.id,
        orderNumber: `ORD-${registration.id}`,
        subtotal: '100.00',
        discount: '0',
        tax: '0',
        total: '100.00',
        currency: 'INR',
        status: 'PENDING',
      },
    });
    const download = (token: string) =>
      platform.call('get', `/orders/${order.id}/invoice/download`, { token });
    await download(buyer.token).expect(404); // Not paid, so no invoice yet.

    const pdf = Buffer.from('%PDF-1.4 invoice');
    const file = await platform.app
      .get(FilesService)
      .upload(tenant.organizationId, tenant.admin.userId, {
        fileName: 'invoice.pdf',
        mimeType: 'application/pdf',
        size: pdf.length,
        buffer: pdf,
      });
    await platform.prisma.invoice.create({
      data: {
        orderId: order.id,
        organizationId: tenant.organizationId,
        invoiceNumber: `INV-${registration.id}`,
        subtotal: '100.00',
        discount: '0',
        tax: '0',
        total: '100.00',
        documentFileId: file.id,
      },
    });
    const response = await download(buyer.token).expect(200);
    expect(response.headers['content-type']).toBe('application/pdf');
    await download(asha.token).expect(404);
  });

  it('reads and shows session times on the clock of the event', async () => {
    const as = {
      token: tenant.admin.token,
      organizationId: tenant.organizationId,
    };
    const { startDate } = await platform.prisma.conference.findUniqueOrThrow({
      where: { id: tenant.conferenceId },
    });
    const day = startDate.toISOString().slice(0, 10);
    const session = await platform
      .call('post', `/conferences/${tenant.conferenceId}/sessions`, {
        ...as,
        body: {
          title: 'Morning talks',
          room: 'Hall A',
          sessionDate: day,
          startTime: `${day}T10:00:00`,
          endTime: `${day}T12:00:00`,
        },
      })
      .expect(201);
    expect(session.body).toMatchObject({
      startTime: `${day}T04:30:00.000Z`,
      endTime: `${day}T06:30:00.000Z`,
    });
    const sessionId = session.body.id as string;

    const talk = await platform
      .call('post', `/sessions/${sessionId}/presentations`, {
        ...as,
        body: {
          title: 'First talk',
          startTime: `${day}T10:00`,
          endTime: `${day}T10:30`,
        },
      })
      .expect(201);
    const moved = await platform
      .call('patch', `/presentations/${talk.body.id}`, {
        ...as,
        body: { startTime: `${day}T11:00`, endTime: `${day}T11:30` },
      })
      .expect(200);
    expect(moved.body.startTime).toBe(`${day}T05:30:00.000Z`);

    await platform
      .call('post', `/sessions/${sessionId}/publish`, as)
      .expect(201);
    const { body: programme } = await platform
      .call('get', `/conferences/${tenant.conferenceId}/program`)
      .expect(200);
    expect(
      programme.find(({ id }: { id: string }) => id === sessionId),
    ).toMatchObject({
      startTime: `${day}T04:30:00.000Z`,
      conference: { timezone: 'Asia/Kolkata' },
    });
  });
});

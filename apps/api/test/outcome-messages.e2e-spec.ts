import { EmailQueueService } from '../src/notifications/email-queue.service';
import { TestPlatform, type Tenant } from './tenant-fixtures';

describe('Messages about payment and abstract outcomes (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let asha: Awaited<ReturnType<TestPlatform['createUser']>>;
  const enqueue = jest.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    platform = await TestPlatform.start();
    jest
      .spyOn(platform.app.get(EmailQueueService), 'enqueue')
      .mockImplementation(enqueue);
    tenant = await platform.createTenant('outcomes');
  });
  beforeEach(async () => {
    enqueue.mockClear();
    asha = await platform.createUser('asha');
  });
  afterAll(() => platform.stop());

  const asAdmin = (body?: object) => ({
    token: tenant.admin.token,
    organizationId: tenant.organizationId,
    body,
  });

  /** Messages are sent after the request is answered, so wait for the expected number. */
  async function messages(count: number) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const { body } = await platform.call('get', '/notifications/my', {
        token: asha.token,
      });
      if (body.length >= count && enqueue.mock.calls.length >= count) {
        expect(body).toHaveLength(count);
        return body as Record<string, string>[];
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Fewer than ${count} messages arrived.`);
  }

  it('tells a registrant about a rejected and a refunded payment', async () => {
    const registration = await platform.createRegistration(tenant, asha.userId);
    await platform.prisma.registration.update({
      where: { id: registration.id },
      data: { status: 'PENDING' },
    });
    const { body: created } = await platform
      .call('post', `/registrations/${registration.id}/orders`, {
        token: asha.token,
        body: {},
      })
      .expect(201);
    const { id: orderId, orderNumber } = created.order;
    const sendProof = () =>
      platform
        .call('post', `/orders/${orderId}/payment-proof`, {
          token: asha.token,
          body: { reference: 'UPI-1' },
        })
        .expect(201);

    await sendProof();
    await platform
      .call(
        'post',
        `/orders/${orderId}/reject-payment`,
        asAdmin({ reason: 'The receipt is unreadable.' }),
      )
      .expect(201);
    const [rejected] = await messages(1);
    expect(rejected).toMatchObject({
      type: 'payment.rejected',
      entityType: 'registrationPayment',
      entityId: registration.id,
    });
    expect(rejected.title).toContain(orderNumber);
    expect(rejected.message).toContain('The receipt is unreadable.');
    expect(enqueue).toHaveBeenCalledWith({
      to: asha.email,
      subject: rejected.title,
      body: rejected.message,
    });

    await sendProof();
    await platform
      .call('post', `/orders/${orderId}/approve-payment`, asAdmin())
      .expect(201);
    await messages(2);
    await platform
      .call('post', `/orders/${orderId}/refund`, asAdmin())
      .expect(201);
    const all = await messages(3);
    expect(all.map(({ type }) => type).sort()).toEqual([
      'payment.refunded',
      'payment.rejected',
      'payment.succeeded',
    ]);
  });

  it.each([
    ['REJECTED', 'abstract.rejected'],
    ['WAITLISTED', 'abstract.waitlisted'],
  ])('tells an author that an abstract was %s', async (decision, type) => {
    const abstract = await platform.createAbstract(tenant, asha.userId);

    await platform
      .call('post', `/abstracts/${abstract.id}/decision`, asAdmin({ decision }))
      .expect(201);

    const [message] = await messages(1);
    expect(message).toMatchObject({
      type,
      entityType: 'abstract',
      entityId: abstract.id,
    });
    expect(message.message).toContain('An abstract');
    expect(message.message).not.toMatch(/\n{3}|\{\{/);
  });

  it('lists orders with the name of the registrant and no other details', async () => {
    const registration = await platform.createRegistration(tenant, asha.userId);
    await platform.prisma.registration.update({
      where: { id: registration.id },
      data: { status: 'PENDING' },
    });
    await platform
      .call('post', `/registrations/${registration.id}/orders`, {
        token: asha.token,
        body: {},
      })
      .expect(201);

    const { body } = await platform
      .call('get', `/conferences/${tenant.conferenceId}/orders`, asAdmin())
      .expect(200);

    const order = body.find(
      ({ registrationId }: { registrationId: string }) =>
        registrationId === registration.id,
    );
    expect(order.registration).toEqual({
      registrationNumber: registration.registrationNumber,
      user: { firstName: 'asha', lastName: 'Test' },
    });
  });
});

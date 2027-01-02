import { createHmac, randomUUID } from 'node:crypto';
import { ENV } from '../src/common/env/env.module';
import { FilesService } from '../src/files/files.service';
import { PAYMENT_PROVIDERS } from '../src/payments/providers/payment-provider.interface';
import { RazorpayProvider } from '../src/payments/providers/razorpay.provider';
import { type Member, TestPlatform, type Tenant } from './tenant-fixtures';

const SECRET = 'webhook-secret';

describe('Payments', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  let asha: Awaited<ReturnType<TestPlatform['createUser']>>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    asha = await platform.createUser('asha');
  });
  beforeEach(async () => {
    tenant = await platform.createTenant('money');
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => platform.stop());

  const as = (member: Member, body?: object) => ({
    token: member.token,
    organizationId: tenant.organizationId,
    body,
  });

  async function register(user: { token: string } = asha) {
    const { body } = await platform
      .call('post', `/conferences/${tenant.conferenceId}/registrations`, {
        token: user.token,
        body: { categoryId: tenant.categoryId },
      })
      .expect(201);
    return body as { id: string; status: string; qrCode: string | null };
  }

  const startOrder = (registrationId: string) =>
    platform.call('post', `/registrations/${registrationId}/orders`, {
      token: asha.token,
      body: {},
    });

  async function unpaidOrder() {
    const registration = await register();
    const { body } = await startOrder(registration.id).expect(201);
    return (body as { order: { id: string } }).order.id;
  }

  const decide = (
    orderId: string,
    what: 'approve-payment' | 'reject-payment' | 'refund',
  ) =>
    platform.call(
      'post',
      `/orders/${orderId}/${what}`,
      as(tenant.owner, what === 'reject-payment' ? { reason: 'No.' } : {}),
    );

  const load = (orderId: string) =>
    platform.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { payments: true, registration: true, invoice: true },
    });

  describe('marking an order as paid', () => {
    it('confirms the registration and makes an invoice to download', async () => {
      const orderId = await unpaidOrder();
      await decide(orderId, 'approve-payment').expect(201);
      const order = await load(orderId);
      expect(order).toMatchObject({
        status: 'PAID',
        registration: {
          status: 'CONFIRMED',
          qrCode: expect.stringMatching(/^[0-9A-F]{16}$/),
        },
        payments: [{ status: 'SUCCESS', decidedBy: tenant.owner.userId }],
      });
      const { body } = await platform
        .call('get', `/orders/${orderId}/invoice/download`, {
          token: asha.token,
        })
        .expect(200)
        .expect('content-type', 'application/pdf');
      expect((body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    });

    it('happens once, however many people press the button', async () => {
      const orderId = await unpaidOrder();
      const answers = await Promise.all(
        Array.from({ length: 4 }, () => decide(orderId, 'approve-payment')),
      );
      expect(answers.map(({ status }) => status).sort()).toEqual([
        201, 409, 409, 409,
      ]);
      expect((await load(orderId)).payments).toHaveLength(1);
    });

    it('cannot bring back a refunded order', async () => {
      const orderId = await unpaidOrder();
      await decide(orderId, 'refund').expect(400);
      await decide(orderId, 'approve-payment').expect(201);
      await decide(orderId, 'refund').expect(201);
      await decide(orderId, 'approve-payment').expect(409);
      await decide(orderId, 'refund').expect(400);
      expect(await load(orderId)).toMatchObject({
        status: 'REFUNDED',
        registration: { status: 'REFUNDED' },
        payments: [{ status: 'REFUNDED' }],
      });
    });

    it('never ends up paid with a rejected payment', async () => {
      const orderId = await unpaidOrder();
      await platform
        .call('post', `/orders/${orderId}/payment-proof`, {
          token: asha.token,
          body: { reference: 'UTR 1' },
        })
        .expect(201);
      await Promise.all([
        decide(orderId, 'approve-payment'),
        decide(orderId, 'reject-payment'),
      ]);
      const order = await load(orderId);
      expect(order.status).toBe('PAID');
      expect(
        order.payments.filter(({ status }) => status === 'SUCCESS'),
      ).toHaveLength(1);
    });

    it('stands when the document cannot be stored, which is then made later', async () => {
      const orderId = await unpaidOrder();
      const upload = jest
        .spyOn(platform.app.get(FilesService, { strict: false }), 'upload')
        .mockRejectedValueOnce(new Error('Storage is down.'));
      await decide(orderId, 'approve-payment').expect(201);
      expect(upload).toHaveBeenCalled();
      expect(await load(orderId)).toMatchObject({
        status: 'PAID',
        invoice: { documentFileId: null },
      });
      await platform
        .call('get', `/orders/${orderId}/invoice/download`, {
          token: asha.token,
        })
        .expect(200);
      expect((await load(orderId)).invoice?.documentFileId).toBeTruthy();
    });
  });

  it('confirms a free registration at once', async () => {
    await platform.prisma.registrationType.update({
      where: { id: tenant.registrationTypeId },
      data: { price: 0 },
    });
    expect(await register()).toMatchObject({
      status: 'CONFIRMED',
      qrCode: expect.any(String),
    });
  });

  describe('online', () => {
    let provider: RazorpayProvider;
    beforeEach(async () => {
      await platform.prisma.conferenceSetting.update({
        where: { conferenceId: tenant.conferenceId },
        data: { paymentMode: 'GATEWAY' },
      });
      const env = platform.app.get<object>(ENV, { strict: false });
      provider = new RazorpayProvider({
        ...env,
        RAZORPAY_WEBHOOK_SECRET: SECRET,
      } as ConstructorParameters<typeof RazorpayProvider>[0]);
      platform.app
        .get<Map<string, unknown>>(PAYMENT_PROVIDERS, { strict: false })
        .set('razorpay', provider);
    });

    const acceptCheckouts = () =>
      jest.spyOn(provider, 'createCheckout').mockImplementation(() =>
        Promise.resolve({
          checkoutUrl: 'https://pay.example/checkout',
          providerOrderId: `order_${randomUUID()}`,
        }),
      );

    function webhook(event: string, orderId: string, paymentId: string) {
      const body = {
        event,
        payload: {
          payment: {
            entity: {
              id: paymentId,
              order_id: orderId,
              amount: 10_000,
              currency: 'INR',
            },
          },
        },
      };
      return platform
        .call('post', '/webhooks/payments/razorpay', { body })
        .set(
          'x-razorpay-signature',
          createHmac('sha256', SECRET)
            .update(JSON.stringify(body))
            .digest('hex'),
        );
    }

    async function checkout() {
      acceptCheckouts();
      const orderId = await unpaidOrder();
      const [{ providerOrderId }] = (await load(orderId)).payments;
      return {
        orderId,
        providerOrderId: providerOrderId!,
        paymentId: `pay_${randomUUID()}`,
      };
    }

    it('starts again after the provider failed', async () => {
      const registration = await register();
      jest
        .spyOn(provider, 'createCheckout')
        .mockRejectedValueOnce(new Error('secret detail'));
      const failed = await startOrder(registration.id).expect(503);
      expect(JSON.stringify(failed.body)).not.toContain('secret detail');
      acceptCheckouts();
      const { body } = await startOrder(registration.id).expect(201);
      expect(body).toMatchObject({
        checkoutUrl: 'https://pay.example/checkout',
      });
    });

    it('confirms on capture, whatever came before or comes after', async () => {
      const { orderId, providerOrderId, paymentId } = await checkout();
      const send = (event: string) =>
        webhook(event, providerOrderId, paymentId).expect(201);
      await send('payment.authorized');
      expect((await load(orderId)).status).toBe('PENDING');
      await send('payment.captured');
      await send('payment.captured');
      await send('payment.failed');
      expect(await load(orderId)).toMatchObject({
        status: 'PAID',
        registration: { status: 'CONFIRMED' },
        payments: [{ status: 'SUCCESS' }],
      });
    });

    it('is confirmed by the next attempt when the first could not be handled', async () => {
      const { orderId, providerOrderId, paymentId } = await checkout();
      const upsert = jest
        .spyOn(platform.prisma, '$transaction')
        .mockRejectedValueOnce(new Error('The database is away.'));
      await webhook('payment.captured', providerOrderId, paymentId).expect(500);
      expect(upsert).toHaveBeenCalled();
      await webhook('payment.captured', providerOrderId, paymentId).expect(201);
      expect((await load(orderId)).status).toBe('PAID');
    });

    it('refuses a message that is not signed', async () => {
      await platform
        .call('post', '/webhooks/payments/razorpay', { body: { event: 'x' } })
        .expect(401);
      await platform
        .call('post', '/webhooks/payments/razorpay', { body: { event: 'x' } })
        .set('x-razorpay-signature', 'wrong')
        .expect(401);
    });
  });

  describe('certificates', () => {
    const generate = async () =>
      (
        await platform
          .call(
            'post',
            `/conferences/${tenant.conferenceId}/certificates/generate`,
            as(tenant.owner),
          )
          .expect(201)
      ).body as { id: string; certificateType: string }[];

    it('go once to a person, and never to a refunded registration', async () => {
      await platform.prisma.conferenceSetting.update({
        where: { conferenceId: tenant.conferenceId },
        data: { certificateEnabled: true, certificateAttendanceThreshold: 0 },
      });
      await platform.prisma.speaker.update({
        where: { id: tenant.speakerId },
        data: {
          userId: asha.userId,
          sessions: { create: { sessionId: tenant.sessionId, role: 'CHAIR' } },
        },
      });
      await platform.prisma.programSession.update({
        where: { id: tenant.sessionId },
        data: { status: 'PUBLISHED' },
      });
      const first = await platform.createRegistration(tenant, asha.userId);
      await platform.createRegistration(tenant, asha.userId);
      const certificates = await generate();
      expect(
        certificates.map(({ certificateType }) => certificateType).sort(),
      ).toEqual(['CHAIR', 'PARTICIPATION', 'SPEAKER']);
      expect(await generate()).toEqual([]);

      await platform.prisma.registration.update({
        where: { id: first.id },
        data: { status: 'REFUNDED' },
      });
      await platform
        .call(
          'post',
          `/certificates/${certificates[0].id}/issue`,
          as(tenant.owner),
        )
        .expect(400);
      // The other registration is still good, and gets them instead.
      expect(await generate()).toHaveLength(3);
    });
  });

  describe('input', () => {
    it('checks in by an address or number typed with other capitals', async () => {
      const registration = await register();
      await platform.prisma.registration.update({
        where: { id: registration.id },
        data: { status: 'CONFIRMED', qrCode: randomUUID() },
      });
      for (const who of [
        { email: asha.email.toUpperCase() },
        { registrationNumber: 'reg-000001' },
      ]) {
        const { body } = await platform
          .call(
            'post',
            '/checkins',
            as(tenant.owner, {
              conferenceId: tenant.conferenceId,
              checkinType: 'MAIN_EVENT',
              ...who,
            }),
          )
          .expect(201);
        expect(body.checkin.registrationId).toBe(registration.id);
      }
    });

    it('clears the dates of a period', async () => {
      const path = `/conferences/${tenant.conferenceId}/settings`;
      const save = (registrationEndDate: string | null) =>
        platform.call('put', path, as(tenant.owner, { registrationEndDate }));
      await save('2020-01-01T00:00:00.000Z').expect(200);
      const { body } = await save(null).expect(200);
      expect(body.registrationEndDate).toBeNull();
      await register();
    });

    it('explains what is wrong instead of failing', async () => {
      const event = `/conferences/${tenant.conferenceId}`;
      await platform
        .call('get', `${event}/orders?status=foo`, as(tenant.owner))
        .expect(400);
      await platform
        .call(
          'post',
          `/registration-categories/${tenant.categoryId}/types`,
          as(tenant.owner, {
            name: 'Too much',
            price: 1e9,
            currency: 'INR',
            startDate: '2027-01-01',
            endDate: '2027-02-01',
          }),
        )
        .expect(400);
      await platform
        .call(
          'put',
          `${event}/settings`,
          as(tenant.owner, { manualPaymentInstructions: 'x'.repeat(200_000) }),
        )
        .expect(413);
      await platform
        .call(
          'put',
          `${event}/settings`,
          as(tenant.owner, { abstractEnabled: null }),
        )
        .expect(400);
    });
  });
});

import { EventEmitter2 } from '@nestjs/event-emitter';
import { EmailQueueService } from '../src/notifications/email-queue.service';
import { NOTIFICATION_EVENTS } from '../src/notifications/notification.events';
import { TestPlatform, type Tenant } from './tenant-fixtures';

/** What each part of the API puts in its event. */
const EVENT_DATA: Record<string, Record<string, string>> = {
  'abstract.submitted': { abstractTitle: 'Nano' },
  'review.assigned': { abstractTitle: 'Nano' },
  'review.due': { abstractTitle: 'Nano', dueDate: '2027-03-01' },
  'abstract.revision_required': { abstractTitle: 'Nano', reason: 'Too short' },
  'abstract.accepted': { abstractTitle: 'Nano' },
  'abstract.waitlisted': { abstractTitle: 'Nano', reason: 'Nearly full' },
  'abstract.rejected': { abstractTitle: 'Nano', reason: 'Out of scope' },
  'payment.succeeded': { orderNumber: 'ORD-1' },
  'payment.rejected': { orderNumber: 'ORD-1', reason: 'Unreadable proof' },
  'payment.refunded': { orderNumber: 'ORD-1' },
  'certificate.issued': {
    certificateType: 'PARTICIPATION',
    certificateNumber: 'CERT-1',
  },
  'conference.feedback_submitted': {
    conferenceName: 'APTICON',
    certificatesUrl: 'https://example.com/certificates',
  },
  'conference.reminder': { conferenceName: 'APTICON', startDate: '2027-03-01' },
};

describe('Notifications (e2e)', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  const enqueue = jest.fn().mockResolvedValue(undefined);

  beforeAll(async () => {
    platform = await TestPlatform.start();
    jest
      .spyOn(platform.app.get(EmailQueueService), 'enqueue')
      .mockImplementation(enqueue);
  });
  afterAll(() => platform.stop());
  beforeEach(async () => {
    enqueue.mockClear();
    tenant = await platform.createTenant('notify');
  });

  const emit = (event: string) =>
    platform.app.get(EventEmitter2).emitAsync(event, {
      organizationId: tenant.organizationId,
      conferenceId: tenant.conferenceId,
      userId: tenant.chair.userId,
      templateData: EVENT_DATA[event],
    });
  const asAdmin = () => ({
    token: tenant.admin.token,
    organizationId: tenant.organizationId,
  });

  it.each(Object.values(NOTIFICATION_EVENTS))(
    'tells the user about %s without any template set up',
    async (event) => {
      await emit(event);

      const { body } = await platform
        .call('get', '/notifications/my', { token: tenant.chair.token })
        .expect(200);
      expect(body).toHaveLength(1);
      for (const value of Object.values(EVENT_DATA[event])) {
        expect(`${body[0].title}\n${body[0].message}`).toContain(value);
      }
      expect(enqueue).toHaveBeenCalledWith({
        to: tenant.chair.email,
        subject: body[0].title,
        body: body[0].message,
      });
    },
  );

  it('lists an editable text for every event', async () => {
    const { body } = await platform
      .call('get', '/email-templates', asAdmin())
      .expect(200);

    expect(body.map(({ event }: { event: string }) => event).sort()).toEqual(
      Object.values(NOTIFICATION_EVENTS).sort(),
    );
    expect(
      body.find(({ event }: { event: string }) => event === 'review.due'),
    ).toMatchObject({ id: null, variables: ['abstractTitle', 'dueDate'] });
  });

  it('uses the text an organization saved, only for that organization', async () => {
    const other = await platform.createTenant('other');
    const path = '/email-templates/events/abstract.accepted';
    const save = (subject: string) =>
      platform
        .call('put', path, {
          ...asAdmin(),
          body: { subject, body: '{{abstractTitle}} is in!' },
        })
        .expect(200);
    await save('First');
    await save('Well done');

    await emit('abstract.accepted');
    expect(enqueue).toHaveBeenCalledWith({
      to: tenant.chair.email,
      subject: 'Well done',
      body: 'Nano is in!',
    });

    const saved = await platform.prisma.emailTemplate.findMany({
      where: { organizationId: tenant.organizationId },
      select: { subject: true },
    });
    expect(saved).toEqual([{ subject: 'Well done' }]);
    const { body } = await platform.call('get', '/email-templates', {
      token: other.admin.token,
      organizationId: other.organizationId,
    });
    expect(JSON.stringify(body)).not.toContain('Well done');
  });

  it('refuses a text with a placeholder the event cannot fill', async () => {
    const { body } = await platform
      .call('put', '/email-templates/events/abstract.accepted', {
        ...asAdmin(),
        body: { subject: 'Hi {{firstName}}', body: 'Text' },
      })
      .expect(400);
    expect(JSON.stringify(body)).toContain('cannot use firstName');
  });

  it('refuses an unknown event and members without permission', async () => {
    const body = { subject: 'Hi', body: 'Text' };
    await platform
      .call('put', '/email-templates/events/toString', { ...asAdmin(), body })
      .expect(404);
    await platform
      .call('put', '/email-templates/events/abstract.accepted', {
        token: tenant.chair.token,
        organizationId: tenant.organizationId,
        body,
      })
      .expect(403);
  });
});

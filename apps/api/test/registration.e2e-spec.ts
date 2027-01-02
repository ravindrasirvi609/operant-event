import { randomUUID } from 'node:crypto';
import type { Prisma } from '@operant-event/database';
import type { StorageProvider } from '@operant-event/storage';
import { processImportJob } from '../../../packages/jobs/src/processors/import.processor';
import { InvoicesService } from '../src/invoices/invoices.service';
import { TestPlatform, type Tenant } from './tenant-fixtures';

const DAY = 86_400_000;

describe('Registration', () => {
  let platform: TestPlatform;
  let people: Array<{ userId: string; email: string; token: string }>;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    people = await Promise.all(
      Array.from({ length: 10 }, (_, i) => platform.createUser(`person${i}`)),
    );
  });
  afterAll(() => platform.stop());

  const register = (tenant: Tenant, token: string) =>
    platform.call('post', `/conferences/${tenant.conferenceId}/registrations`, {
      token,
      body: { categoryId: tenant.categoryId },
    });

  const numbers = (responses: Array<{ body: unknown }>) =>
    responses
      .map(
        ({ body }) =>
          (body as { registrationNumber: string }).registrationNumber,
      )
      .sort();

  const sequence = (prefix: string, length: number) =>
    Array.from(
      { length },
      (_, i) => `${prefix}-${String(i + 1).padStart(6, '0')}`,
    );

  const setCapacity = (tenant: Tenant, capacity: number) =>
    platform.prisma.registrationType.update({
      where: { id: tenant.registrationTypeId },
      data: { capacity },
    });

  describe('numbers', () => {
    it('start at 1 in every conference, even when everyone registers at once', async () => {
      const [a, b] = await Promise.all([
        platform.createTenant('alpha'),
        platform.createTenant('beta'),
      ]);
      for (const tenant of [a, b]) {
        const responses = await Promise.all(
          people.map(({ token }) => register(tenant, token)),
        );
        expect(responses.map(({ status }) => status)).toEqual(
          people.map(() => 201),
        );
        expect(numbers(responses)).toEqual(sequence('REG', people.length));
      }
    });

    it('are not reused after a registration is deleted', async () => {
      const tenant = await platform.createTenant('alpha');
      const first = await register(tenant, people[0].token).expect(201);
      await register(tenant, people[1].token).expect(201);
      await platform.prisma.registration.delete({
        where: { id: (first.body as { id: string }).id },
      });
      const third = await register(tenant, people[2].token).expect(201);
      expect(numbers([third])).toEqual(['REG-000003']);
    });

    it('do not clash for orders, invoices and certificates of two organizations', async () => {
      const tenants = await Promise.all([
        platform.createTenant('alpha'),
        platform.createTenant('beta'),
      ]);
      for (const tenant of tenants) {
        const { conferenceId, organizationId, owner } = tenant;
        await platform.prisma.conferenceSetting.update({
          where: { conferenceId },
          data: { certificateEnabled: true, certificateAttendanceThreshold: 0 },
        });
        const found: string[][] = [[], [], []];
        for (const { token } of people.slice(0, 7)) {
          const registration = (await register(tenant, token).expect(201))
            .body as { id: string };
          const { order } = (
            await platform
              .call('post', `/registrations/${registration.id}/orders`, {
                token,
                body: {},
              })
              .expect(201)
          ).body as { order: { id: string; orderNumber: string } };
          found[0].push(order.orderNumber);
          await platform.prisma.order.update({
            where: { id: order.id },
            data: {
              status: 'PAID',
              registration: { update: { status: 'CONFIRMED' } },
            },
          });
          const invoice = await platform.app
            .get(InvoicesService, { strict: false })
            .generateForOrder(order.id);
          found[1].push(invoice.invoiceNumber);
        }
        const certificates = await platform
          .call('post', `/conferences/${conferenceId}/certificates/generate`, {
            token: owner.token,
            organizationId,
          })
          .expect(201);
        found[2] = (
          certificates.body as Array<{ certificateNumber: string }>
        ).map(({ certificateNumber }) => certificateNumber);
        expect(found).toEqual(
          ['ORD', 'INV', 'CERT'].map((prefix) => sequence(prefix, 7)),
        );
      }
    });
  });

  describe('capacity', () => {
    it('lets only one of ten simultaneous people take the last seat', async () => {
      const tenant = await platform.createTenant('alpha');
      await setCapacity(tenant, 1);
      const responses = await Promise.all(
        people.map(({ token }) => register(tenant, token)),
      );
      expect(responses.map(({ status }) => status).sort()).toEqual([
        201,
        ...Array.from({ length: 9 }, () => 409),
      ]);
    });

    it('is shared with registrations imported at the same time', async () => {
      const tenant = await platform.createTenant('alpha');
      await setCapacity(tenant, 3);
      const imported = people.slice(0, 5);
      const online = people.slice(5);
      await Promise.all([
        importRegistrations(
          tenant,
          imported.map(({ email }) => email),
        ),
        ...online.map(({ token }) => register(tenant, token)),
      ]);
      const created = await platform.prisma.registration.findMany({
        where: { conferenceId: tenant.conferenceId },
      });
      expect(
        created.map(({ registrationNumber }) => registrationNumber).sort(),
      ).toEqual(sequence('REG', 3));
    });
  });

  describe('rules', () => {
    async function closedTenant(change: {
      settings?: Prisma.ConferenceSettingUpdateInput;
      conference?: Prisma.ConferenceUpdateInput;
      organization?: Prisma.OrganizationUpdateInput;
    }) {
      const tenant = await platform.createTenant('closed');
      const { conferenceId, organizationId } = tenant;
      if (change.settings) {
        await platform.prisma.conferenceSetting.update({
          where: { conferenceId },
          data: change.settings,
        });
      }
      if (change.conference) {
        await platform.prisma.conference.update({
          where: { id: conferenceId },
          data: change.conference,
        });
      }
      if (change.organization) {
        await platform.prisma.organization.update({
          where: { id: organizationId },
          data: change.organization,
        });
      }
      return tenant;
    }
    const day = (offset: number) => new Date(Date.now() + offset * DAY);

    it.each([
      ['is switched off', { settings: { registrationEnabled: false } }],
      ['has not opened yet', { settings: { registrationStartDate: day(1) } }],
      ['has closed', { settings: { registrationEndDate: day(-1) } }],
      ['is for a draft event', { conference: { status: 'DRAFT' as const } }],
      [
        'is for a completed event',
        { conference: { status: 'COMPLETED' as const } },
      ],
      [
        'is for an archived event',
        { conference: { status: 'ARCHIVED' as const } },
      ],
      [
        'is for a suspended organization',
        { organization: { status: 'SUSPENDED' as const } },
      ],
    ])('refuses registration that %s', async (_label, change) => {
      const tenant = await closedTenant(change);
      await register(tenant, people[0].token).expect(400);
      expect(
        await platform.prisma.registration.count({
          where: { conferenceId: tenant.conferenceId },
        }),
      ).toBe(0);
    });

    it('refuses registration for an event without settings', async () => {
      const tenant = await platform.createTenant('closed');
      await platform.prisma.conferenceSetting.delete({
        where: { conferenceId: tenant.conferenceId },
      });
      await register(tenant, people[0].token).expect(400);
    });

    it('accepts registration inside the opening dates', async () => {
      const tenant = await closedTenant({
        settings: {
          registrationStartDate: day(-1),
          registrationEndDate: day(1),
        },
      });
      await register(tenant, people[0].token).expect(201);
    });

    it('still returns an existing registration after registration closes', async () => {
      const tenant = await platform.createTenant('closed');
      const first = await register(tenant, people[0].token).expect(201);
      await platform.prisma.conferenceSetting.update({
        where: { conferenceId: tenant.conferenceId },
        data: { registrationEnabled: false },
      });
      const again = await register(tenant, people[0].token).expect(201);
      expect(again.body).toMatchObject({
        id: (first.body as { id: string }).id,
      });
    });
  });

  describe('imported lists', () => {
    it('register nobody twice, however the address is written', async () => {
      const tenant = await platform.createTenant('alpha');
      const { email } = people[0];
      await importRegistrations(tenant, [email, email.toUpperCase()]);
      await importRegistrations(tenant, [email]);
      const registrations = await platform.prisma.registration.findMany({
        where: { conferenceId: tenant.conferenceId },
      });
      expect(registrations).toMatchObject([{ status: 'PENDING' }]);
    });

    it('add reviewers to the event, also those of an earlier one', async () => {
      const tenant = await platform.createTenant('alpha');
      await platform.prisma.reviewerConference.deleteMany({
        where: { reviewerId: tenant.reviewerId },
      });
      await importRows(
        tenant,
        'REVIEWERS',
        `email\n${tenant.chair.email}\n${people[0].email}\n`,
      );
      expect(
        await platform.prisma.reviewerConference.count({
          where: { conferenceId: tenant.conferenceId },
        }),
      ).toBe(2);
    });
  });

  const importRegistrations = (tenant: Tenant, emails: string[]) =>
    importRows(
      tenant,
      'REGISTRATIONS',
      `email,categoryName,typeName\n${emails.map((email) => `${email},Standard,Standard\n`).join('')}`,
    );

  async function importRows(
    tenant: Tenant,
    type: 'REGISTRATIONS' | 'REVIEWERS',
    csv: string,
  ) {
    const file = await platform.prisma.file.create({
      data: {
        organizationId: tenant.organizationId,
        fileName: 'registrations.csv',
        storageKey: randomUUID(),
        mimeType: 'text/csv',
        size: csv.length,
        bucket: 'test',
        uploadedBy: tenant.admin.userId,
      },
    });
    const job = await platform.prisma.importJob.create({
      data: {
        organizationId: tenant.organizationId,
        conferenceId: tenant.conferenceId,
        requestedBy: tenant.admin.userId,
        type,
        sourceFileId: file.id,
      },
    });
    const storage = {
      download: () => Promise.resolve(Buffer.from(csv)),
      upload: () =>
        Promise.resolve({ storageKey: randomUUID(), bucket: 'test' }),
    } as unknown as StorageProvider;
    await processImportJob(job.id, { prisma: platform.prisma, storage });
  }
});

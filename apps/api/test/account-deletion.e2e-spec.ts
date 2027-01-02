import { randomUUID } from 'node:crypto';
import { AccountDeletionService } from '../src/auth/account-deletion.service';
import { FilesService } from '../src/files/files.service';
import { PASSWORD, TestPlatform, type Tenant } from './tenant-fixtures';

const DAY = 86_400_000;

describe('Deleting an account', () => {
  let platform: TestPlatform;
  let tenant: Tenant;
  beforeAll(async () => {
    platform = await TestPlatform.start();
    tenant = await platform.createTenant('leaving');
  });
  afterAll(() => platform.stop());

  const close = (token: string, password = PASSWORD) =>
    platform.call('post', '/auth/account-deletion', {
      token,
      body: { password },
    });
  const login = (email: string, keepAccount?: boolean) =>
    platform.call('post', '/auth/login', {
      body: { email, password: PASSWORD, keepAccount },
    });
  const runIn = (days: number) =>
    platform.app
      .get(AccountDeletionService)
      .deleteDueAccounts(new Date(Date.now() + days * DAY));
  const find = (id: string) =>
    platform.prisma.user.findUniqueOrThrow({ where: { id } });

  it('asks for the password', async () => {
    const person = await platform.createUser('careless');
    await close(person.token, 'wrong').expect(409);
    expect((await find(person.userId)).deletionRequestedAt).toBeNull();
  });

  it('closes the account at once, tells them, and lets them keep it', async () => {
    const person = await platform.createUser('doubting');
    const { body } = await close(person.token).expect(200);
    const days = (Date.parse(body.deletesAt) - Date.now()) / DAY;
    expect(Math.round(days)).toBe(30);
    expect(platform.sent).toContainEqual(
      expect.objectContaining({
        method: 'sendAccountDeletion',
        to: person.email,
      }),
    );

    await platform
      .call('post', '/auth/refresh', {
        body: { refreshToken: person.refreshToken },
      })
      .expect(401);
    const refused = await login(person.email).expect(403);
    expect(refused.body.error.code).toBe('ACCOUNT_DELETION_PENDING');

    await login(person.email, true).expect(201);
    await login(person.email).expect(201);
    await runIn(31);
    expect((await find(person.userId)).email).toBe(person.email);
  });

  it('removes who it was after 30 days, and keeps the records', async () => {
    const person = await platform.createMember(
      tenant.organizationId,
      'Track Chair',
    );
    const { prisma } = platform;
    const registration = await platform.createRegistration(
      tenant,
      person.userId,
    );
    const files = platform.app.get(FilesService);
    const certificateNumber = `CERT-${randomUUID()}`;
    const upload = (fileName: string) =>
      files.upload(tenant.organizationId, person.userId, {
        fileName,
        mimeType: 'application/pdf',
        size: 4,
        buffer: Buffer.from('name'),
      });
    const replaced = await upload(`${certificateNumber}.pdf`);
    const current = await upload(`${certificateNumber}.pdf`);
    const unrelated = await upload('programme.pdf');
    const certificate = await prisma.certificate.create({
      data: {
        conferenceId: tenant.conferenceId,
        registrationId: registration.id,
        certificateType: 'PARTICIPATION',
        certificateNumber,
        verificationCode: randomUUID(),
        status: 'ISSUED',
        fileId: current.id,
      },
    });
    const speaker = await prisma.speaker.create({
      data: {
        conferenceId: tenant.conferenceId,
        name: 'On the programme',
        email: person.email,
        userId: person.userId,
      },
    });
    await close(person.token).expect(200);

    await runIn(29);
    expect((await find(person.userId)).email).toBe(person.email);

    await runIn(31);
    expect(await find(person.userId)).toMatchObject({
      email: `deleted-${person.userId}@deleted.invalid`,
      firstName: 'Deleted',
      lastName: 'user',
      status: 'DEACTIVATED',
      emailVerifiedAt: null,
      deletedAt: expect.any(Date),
    });
    await login(person.email, true).expect(401);
    const where = { userId: person.userId };
    expect(await prisma.organizationMembership.count({ where })).toBe(0);
    expect(await prisma.session.count({ where })).toBe(0);
    expect(await prisma.registration.count({ where })).toBe(1);
    expect(
      await prisma.speaker.findUnique({
        where: { id: speaker.id },
        select: { userId: true, email: true, name: true },
      }),
    ).toMatchObject({ userId: null, email: null, name: 'On the programme' });
    expect(
      await prisma.certificate.findUnique({ where: { id: certificate.id } }),
    ).toMatchObject({ fileId: null, status: 'ISSUED' });
    const left = await prisma.file.findMany({
      where: { id: { in: [replaced.id, current.id, unrelated.id] } },
    });
    expect(left.map(({ id }) => id)).toEqual([unrelated.id]);
    await expect(
      files.downloadForOrganization(tenant.organizationId, unrelated.id),
    ).resolves.toBeDefined();

    // The address is free again for a new account.
    await platform
      .call('post', '/auth/register', {
        body: {
          email: person.email,
          password: PASSWORD,
          firstName: 'Back',
          lastName: 'Again',
        },
      })
      .expect(201);
  });

  it('does not leave an organization without an owner', async () => {
    const owned = await platform.createTenant('owned');
    const refused = await close(owned.owner.token).expect(409);
    expect(refused.body.error.message).toContain('only owner of owned');

    const second = await platform.createMember(
      owned.organizationId,
      'Organization Owner',
    );
    const answers = await Promise.all([
      close(owned.owner.token),
      close(second.token),
    ]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
  });

  it('does not count an owner who is leaving as the one who stays', async () => {
    const owned = await platform.createTenant('handover');
    const second = await platform.createMember(
      owned.organizationId,
      'Organization Owner',
    );
    await close(owned.owner.token).expect(200);
    await platform
      .call(
        'patch',
        `/organizations/${owned.organizationId}/members/${second.membershipId}`,
        {
          token: second.token,
          organizationId: owned.organizationId,
          body: { status: 'DEACTIVATED' },
        },
      )
      .expect(409);
  });

  it('refuses a Super Admin', async () => {
    const person = await platform.createUser('platform');
    await platform.prisma.user.update({
      where: { id: person.userId },
      data: { isSuperAdmin: true },
    });
    await close(person.token).expect(409);
  });
});

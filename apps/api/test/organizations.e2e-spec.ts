import { randomUUID } from 'node:crypto';
import {
  AUTH_MAILER,
  type AuthMailer,
} from '../src/auth/auth-mailer.interface';
import { TestPlatform, type Tenant } from './tenant-fixtures';

interface Invitation {
  id: string;
  organization: { id: string; name: string };
  roles: string[];
}

describe('Organizations', () => {
  let platform: TestPlatform;
  let a: Tenant;
  let b: Tenant;

  beforeAll(async () => {
    platform = await TestPlatform.start();
    [a, b] = await Promise.all([
      platform.createTenant('alpha'),
      platform.createTenant('beta'),
    ]);
  });
  afterAll(() => platform.stop());

  const asOwner = (tenant: Tenant, body: object) => ({
    token: tenant.owner.token,
    organizationId: tenant.organizationId,
    body,
  });

  describe('optional fields left blank', () => {
    it('do not stop a Super Admin from creating an organization', async () => {
      const admin = await platform.createUser('super');
      await platform.prisma.user.update({
        where: { id: admin.userId },
        data: { isSuperAdmin: true },
      });
      const name = `Blank ${randomUUID()}`;
      const response = await platform
        .call('post', '/organizations', {
          token: admin.token,
          body: {
            name,
            slug: '',
            contactEmail: '',
            contactPhone: '',
            website: '',
            ownerEmail: `owner-${randomUUID()}@example.com`,
            ownerFirstName: 'New',
            ownerLastName: 'Owner',
          },
        })
        .expect(201);
      expect(response.body).toMatchObject({
        slug: name.toLowerCase().replace(' ', '-'),
        contactEmail: null,
        contactPhone: null,
        website: null,
      });
    });

    it('clear the saved value when an organization is updated', async () => {
      const path = `/organizations/${a.organizationId}`;
      await platform
        .call('patch', path, asOwner(a, { contactEmail: 'a@example.com' }))
        .expect(200);
      const response = await platform
        .call(
          'patch',
          path,
          asOwner(a, { contactEmail: '', contactPhone: '', website: '' }),
        )
        .expect(200);
      expect(response.body).toMatchObject({
        contactEmail: null,
        contactPhone: null,
        website: null,
      });
    });

    it('do not stop a conference from being created or updated', async () => {
      const blank = { shortName: '', website: '', contactEmail: '' };
      const created = await platform
        .call(
          'post',
          '/conferences',
          asOwner(a, {
            name: `Blank ${randomUUID()}`,
            startDate: '2027-05-01',
            endDate: '2027-05-02',
            timezone: 'Asia/Kolkata',
            ...blank,
          }),
        )
        .expect(201);
      expect(created.body).toMatchObject({ website: null, contactEmail: null });
      await platform
        .call(
          'patch',
          `/conferences/${(created.body as { id: string }).id}`,
          asOwner(a, blank),
        )
        .expect(200);
    });
  });

  describe('a Super Admin', () => {
    let token: string;
    beforeAll(async () => {
      const admin = await platform.createUser('super');
      await platform.prisma.user.update({
        where: { id: admin.userId },
        data: { isSuperAdmin: true },
      });
      token = admin.token;
    });
    const create = async (ownerEmail: string, name = `Org ${randomUUID()}`) =>
      (
        await platform
          .call('post', '/organizations', {
            token,
            body: { name, ownerEmail, ownerFirstName: 'O', ownerLastName: 'O' },
          })
          .expect(201)
      ).body as { id: string; slug: string };
    const ownerOf = (organizationId: string) =>
      platform.prisma.organizationMembership.findFirstOrThrow({
        where: { organizationId },
        include: { user: true },
      });

    it('gives an organization to a confirmed account at once', async () => {
      const user = await platform.createUser('owner');
      const { id } = await create(user.email.toUpperCase());
      expect(await ownerOf(id)).toMatchObject({
        status: 'ACTIVE',
        userId: user.userId,
      });
    });

    it('only invites an account that has not confirmed its address', async () => {
      const user = await platform.createUser('squatter');
      await platform.prisma.user.update({
        where: { id: user.userId },
        data: { emailVerifiedAt: null },
      });
      const { id } = await create(user.email);
      expect(await ownerOf(id)).toMatchObject({
        status: 'INVITED',
        joinedAt: null,
      });
      expect(platform.sent.at(-1)).toMatchObject({
        method: 'sendMembershipInvitation',
        to: user.email,
      });
    });

    it('creates organizations whose name has no Latin letters', async () => {
      const email = `owner-${randomUUID()}@example.com`;
      const [first, second] = [
        await create(email, 'भारत'),
        await create(email, 'भारत'),
      ];
      expect(first.slug).toMatch(/^organization-[0-9a-f]{8}$/);
      expect(second.slug).not.toBe(first.slug);
    });

    it('changes the details of an organization and adds a role to it', async () => {
      const as = { token, organizationId: a.organizationId };
      await platform
        .call('patch', `/organizations/${a.organizationId}`, {
          ...as,
          body: { contactPhone: '123' },
        })
        .expect(200);
      const add = (name: string) =>
        platform.call('post', `/organizations/${a.organizationId}/roles`, {
          ...as,
          body: { name, permissions: ['conference.read'] },
        });
      const name = `Helper ${randomUUID()}`;
      await add(name).expect(201);
      const { body } = await add(name.toUpperCase()).expect(409);
      expect(JSON.stringify(body)).toContain('already a role named');
    });
  });

  it('shows the roles to an admin, who hands them out', async () => {
    const { body } = await platform
      .call('get', `/organizations/${a.organizationId}/roles`, {
        token: a.admin.token,
        organizationId: a.organizationId,
      })
      .expect(200);
    expect(body.map(({ name }: { name: string }) => name)).toContain(
      'Track Chair',
    );
  });

  describe('inviting someone who already has an account', () => {
    const invite = (tenant: Tenant, email: string) =>
      platform.call(
        'post',
        `/organizations/${tenant.organizationId}/members`,
        asOwner(tenant, {
          email,
          firstName: 'In',
          lastName: 'Vitee',
          roles: [{ roleId: platform.roleIds['Track Chair'] }],
        }),
      );
    const invitations = async (token: string) =>
      (
        await platform
          .call('get', '/organizations/invitations', { token })
          .expect(200)
      ).body as Invitation[];
    const answer = (token: string, id: string, reply: 'accept' | 'decline') =>
      platform.call('post', `/organizations/invitations/${id}/${reply}`, {
        token,
      });
    const organizations = async (token: string) =>
      (
        (await platform.call('get', '/organizations/me', { token })).body as [
          { id: string },
        ]
      ).map(({ id }) => id);
    const emailsTo = (address: string) =>
      platform.sent.filter(({ to }) => to === address);

    it('emails them and lets them accept', async () => {
      const user = await platform.createUser('invitee');
      await invite(a, user.email).expect(201);

      expect(emailsTo(user.email)).toEqual([
        {
          method: 'sendMembershipInvitation',
          to: user.email,
          arguments: [
            { organizationName: 'alpha', roleName: 'Track Chair' },
            expect.any(String),
          ],
        },
      ]);

      const [invitation] = await invitations(user.token);
      expect(invitation).toMatchObject({
        organization: { id: a.organizationId, name: 'alpha' },
        roles: ['Track Chair'],
      });
      expect(await organizations(user.token)).toEqual([]);

      await answer(user.token, invitation.id, 'accept').expect(204);
      expect(await organizations(user.token)).toEqual([a.organizationId]);
      expect(await invitations(user.token)).toEqual([]);
      await answer(user.token, invitation.id, 'accept').expect(404);
    });

    it('lets them decline, and be invited again later', async () => {
      const user = await platform.createUser('invitee');
      await invite(a, user.email).expect(201);
      const [invitation] = await invitations(user.token);
      await answer(user.token, invitation.id, 'decline').expect(204);
      expect(await invitations(user.token)).toEqual([]);
      expect(await organizations(user.token)).toEqual([]);
      await invite(a, user.email).expect(201);
    });

    const change = (membershipId: string, status: 'ACTIVE' | 'DEACTIVATED') =>
      platform.call(
        'patch',
        `/organizations/${a.organizationId}/members/${membershipId}`,
        asOwner(a, { status }),
      );

    it('sends the email again when they are invited again', async () => {
      const user = await platform.createUser('invitee');
      await invite(a, user.email).expect(201);
      await invite(a, user.email.toUpperCase()).expect(201);
      const [first, second] = emailsTo(user.email);
      // The mail service drops a second email with the same id.
      expect(first.arguments[1]).not.toBe(second.arguments[1]);
      const [invitation, ...others] = await invitations(user.token);
      expect(others).toEqual([]);
      await answer(user.token, invitation.id, 'accept').expect(204);
      await invite(a, user.email).expect(409);
      await change(invitation.id, 'DEACTIVATED').expect(200);
      await invite(a, user.email).expect(409);
      await change(invitation.id, 'ACTIVE').expect(200);
    });

    it('cannot be accepted by the organization, which can cancel it', async () => {
      const user = await platform.createUser('invitee');
      await invite(a, user.email).expect(201);
      const [{ id }] = await invitations(user.token);
      await change(id, 'ACTIVE').expect(409);
      await change(id, 'DEACTIVATED').expect(200);
      expect(await invitations(user.token)).toEqual([]);
      await invite(a, user.email).expect(201);
    });

    it('says when the email could not be sent, and can be tried again', async () => {
      const user = await platform.createUser('invitee');
      const mailer = platform.app.get<AuthMailer>(AUTH_MAILER, {
        strict: false,
      });
      jest
        .spyOn(mailer, 'sendMembershipInvitation')
        .mockRejectedValueOnce(new Error('No mail today.'));
      await invite(a, user.email).expect(503);
      await invite(a, user.email).expect(201);
      expect(await invitations(user.token)).toHaveLength(1);
    });

    it('does not let anyone else answer', async () => {
      const [user, stranger] = await Promise.all([
        platform.createUser('invitee'),
        platform.createUser('stranger'),
      ]);
      await invite(a, user.email).expect(201);
      const [invitation] = await invitations(user.token);
      await answer(stranger.token, invitation.id, 'accept').expect(404);
      await answer(stranger.token, invitation.id, 'decline').expect(404);
      expect(await invitations(stranger.token)).toEqual([]);
      expect(await invitations(user.token)).toHaveLength(1);
    });

    it('does not let an account with an unconfirmed email address accept', async () => {
      const user = await platform.createUser('impostor');
      await platform.prisma.user.update({
        where: { id: user.userId },
        data: { emailVerifiedAt: null },
      });
      await invite(a, user.email).expect(201);
      const [invitation] = await invitations(user.token);
      await answer(user.token, invitation.id, 'accept').expect(403);
      expect(await organizations(user.token)).toEqual([]);
    });

    it('does not accept the invitation just because they reset their password', async () => {
      const user = await platform.createUser('invitee');
      await invite(a, user.email).expect(201);
      await platform
        .call('post', '/auth/password-reset/request', {
          body: { email: user.email },
        })
        .expect(204);
      const token = emailsTo(user.email).at(-1)!.arguments[0];
      await platform
        .call('post', '/auth/password-reset/confirm', {
          body: { token, newPassword: 'another-password' },
        })
        .expect(204);
      const membership =
        await platform.prisma.organizationMembership.findFirstOrThrow({
          where: { userId: user.userId },
        });
      expect(membership.status).toBe('INVITED');
    });

    it('sends a set-password link while they never chose a password, then activates them', async () => {
      const email = `brand-new-${randomUUID()}@example.com`;
      await invite(a, email).expect(201);
      await invite(b, email).expect(201);
      const sent = emailsTo(email);
      expect(sent.map(({ method }) => method)).toEqual([
        'sendOrganizationInvitation',
        'sendOrganizationInvitation',
      ]);
      await platform
        .call('post', '/auth/password-reset/confirm', {
          body: {
            token: sent[1].arguments[0],
            newPassword: 'my-first-password',
          },
        })
        .expect(204);
      const user = await platform.prisma.user.findUniqueOrThrow({
        where: { email },
        include: { memberships: true },
      });
      expect(user.status).toBe('ACTIVE');
      expect(user.emailVerifiedAt).not.toBeNull();
      expect(user.memberships.map(({ status }) => status)).toEqual([
        'ACTIVE',
        'ACTIVE',
      ]);
    });
  });
});

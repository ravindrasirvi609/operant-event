import { ConflictException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Env } from '@operant-event/config';
import { OrganizationsService } from './organizations.service';
import { TokenService } from '../common/tokens/token.service';
import type { AuthMailer } from '../auth/auth-mailer.interface';
import type { PrismaService } from '../common/prisma/prisma.service';

const fakeEnv = {
  JWT_ACCESS_SECRET: 'access-secret-for-tests-only-0123456789',
  JWT_REFRESH_SECRET: 'refresh-secret-for-tests-only-0123456789',
  JWT_ACCESS_TTL_SECONDS: 900,
  JWT_REFRESH_TTL_DAYS: 30,
} as Env;

function fakePrisma(overrides: Record<string, Record<string, jest.Mock>> = {}) {
  // Cast to `any` for the base so TypeScript doesn't choke on $transaction
  // having a different shape to the model sub-records.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const base: any = {
    $queryRaw: jest.fn(),
    organization: {
      // No limits; test/plans.e2e-spec.ts is about those.
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ plan: 'PRO', planExpiresAt: null }),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    organizationMembership: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    role: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      // Every requested role exists and grants nothing beyond the caller's own.
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          where.id.in.map((id) => ({
            id,
            name: 'Conference Admin',
            permissions: [],
          })),
        ),
      ),
    },
    membershipRole: {
      create: jest.fn(),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    passwordResetToken: { create: jest.fn() },
  };
  // $transaction passes `base` itself as the `tx` argument so model mocks are
  // reachable inside the callback — mirrors how Prisma works in real code.
  base.$transaction = jest
    .fn()
    .mockImplementation((fn: (tx: unknown) => Promise<unknown>) => fn(base));

  for (const [model, methods] of Object.entries(overrides)) {
    if (typeof base[model] === 'object' && base[model] !== null) {
      Object.assign(base[model], methods);
    } else {
      base[model] = methods;
    }
  }
  return base as unknown as PrismaService;
}

function fakeMailer(): AuthMailer {
  return {
    sendEmailVerification: jest.fn().mockResolvedValue(undefined),
    sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    sendOrganizationInvitation: jest.fn().mockResolvedValue(undefined),
    sendAccountDeletion: jest.fn(),
    sendMembershipInvitation: jest.fn().mockResolvedValue(undefined),
  };
}

function buildService(
  prisma: PrismaService,
  mailer: AuthMailer = fakeMailer(),
) {
  const tokenService = new TokenService(fakeEnv, new JwtService());
  return new OrganizationsService(prisma, tokenService, mailer);
}

describe('OrganizationsService.create', () => {
  const baseDto = {
    name: 'APTICON',
    ownerEmail: 'owner@example.com',
    ownerFirstName: 'Alice',
    ownerLastName: 'Owner',
  };
  const ownerRole = { id: 'role-owner', name: 'Organization Owner' };
  const newOrg = { id: 'org-1', name: 'APTICON', slug: 'apticon' };

  it('creates the org and ACTIVE owner membership when the owner already has an account', async () => {
    const existingUser = { id: 'user-1', emailVerifiedAt: new Date() };
    const orgCreate = jest.fn().mockResolvedValue(newOrg);
    const membershipCreate = jest
      .fn()
      .mockResolvedValue({ id: 'membership-1' });
    const mailer = fakeMailer();
    const prisma = fakePrisma({
      role: { findFirst: jest.fn().mockResolvedValue(ownerRole) },
      user: { findUnique: jest.fn().mockResolvedValue(existingUser) },
      organization: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: orgCreate,
      },
      organizationMembership: { create: membershipCreate },
    });

    const result = await buildService(prisma, mailer).create(baseDto);

    expect(result).toEqual(newOrg);
    expect(orgCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ name: 'APTICON', slug: 'apticon' }),
    });
    expect(membershipCreate).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        userId: 'user-1',
        status: 'ACTIVE',
        joinedAt: expect.any(Date),
        roles: { create: { roleId: 'role-owner' } },
      },
    });
    // No invite email for an already-existing owner.
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('creates a new owner account and sends a set-password invite when owner has no account', async () => {
    const orgCreate = jest.fn().mockResolvedValue(newOrg);
    const membershipCreate = jest
      .fn()
      .mockResolvedValue({ id: 'membership-1' });
    const userCreate = jest.fn().mockResolvedValue({
      id: 'user-new',
      email: 'owner@example.com',
      firstName: 'Alice',
      status: 'INVITED',
    });
    const tokenCreate = jest.fn().mockResolvedValue(undefined);
    const mailer = fakeMailer();
    const prisma = fakePrisma({
      role: { findFirst: jest.fn().mockResolvedValue(ownerRole) },
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: userCreate,
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: orgCreate,
      },
      organizationMembership: { create: membershipCreate },
      passwordResetToken: { create: tokenCreate },
    });

    await buildService(prisma, mailer).create(baseDto);

    expect(userCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'owner@example.com',
          firstName: 'Alice',
          status: 'INVITED',
        }),
      }),
    );
    expect(tokenCreate).toHaveBeenCalledTimes(1);
    expect(mailer.sendOrganizationInvitation).toHaveBeenCalledTimes(1);
    expect(mailer.sendOrganizationInvitation).toHaveBeenCalledWith(
      { email: 'owner@example.com', firstName: 'Alice' },
      expect.any(String),
      {
        organizationName: 'APTICON',
        roleName: 'Organization Owner',
      },
    );
  });

  it('uses the caller-supplied slug instead of deriving one from the name when given', async () => {
    const orgCreate = jest.fn().mockResolvedValue({
      id: 'org-1',
      name: 'APTICON',
      slug: 'apticon-2027',
    });
    const prisma = fakePrisma({
      role: { findFirst: jest.fn().mockResolvedValue(ownerRole) },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }) },
      organization: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: orgCreate,
      },
      organizationMembership: {
        create: jest.fn().mockResolvedValue({ id: 'membership-1' }),
      },
    });

    await buildService(prisma).create({ ...baseDto, slug: 'APTICON 2027' });

    expect(orgCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: 'apticon-2027' }),
    });
  });

  it('throws ConflictException when the slug is already taken', async () => {
    const prisma = fakePrisma({
      role: { findFirst: jest.fn().mockResolvedValue(ownerRole) },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1' }) },
      organization: {
        findUnique: jest.fn().mockResolvedValue({ id: 'existing-org' }),
      },
    });

    await expect(buildService(prisma).create(baseDto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('OrganizationsService.findAllForSuperAdmin', () => {
  it('lists every organization regardless of the caller, ordered newest first, with a member count', async () => {
    const orgs = [
      {
        id: 'org-2',
        name: 'Newer Org',
        slug: 'newer-org',
        status: 'ACTIVE',
        _count: { memberships: 3 },
      },
      {
        id: 'org-1',
        name: 'Older Org',
        slug: 'older-org',
        status: 'SUSPENDED',
        _count: { memberships: 7 },
      },
    ];
    const findMany = jest.fn().mockResolvedValue(orgs);
    const prisma = fakePrisma({ organization: { findMany } });

    const result = await buildService(prisma).findAllForSuperAdmin();

    expect(findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { memberships: true } } },
    });
    expect(result).toEqual(orgs);
  });
});

describe('OrganizationsService.updateStatus', () => {
  it('suspends an active organization', async () => {
    const existing = { id: 'org-1', status: 'ACTIVE' };
    const updated = { id: 'org-1', status: 'SUSPENDED' };
    const findUnique = jest.fn().mockResolvedValue(existing);
    const update = jest.fn().mockResolvedValue(updated);
    const prisma = fakePrisma({ organization: { findUnique, update } });

    const result = await buildService(prisma).updateStatus(
      'org-1',
      'SUSPENDED',
    );

    expect(update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { status: 'SUSPENDED' },
    });
    expect(result).toEqual(updated);
  });

  it('re-activates a suspended organization', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValue({ id: 'org-1', status: 'SUSPENDED' });
    const update = jest
      .fn()
      .mockResolvedValue({ id: 'org-1', status: 'ACTIVE' });
    const prisma = fakePrisma({ organization: { findUnique, update } });

    await buildService(prisma).updateStatus('org-1', 'ACTIVE');

    expect(update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { status: 'ACTIVE' },
    });
  });

  it('throws NotFoundException when the organization does not exist', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const prisma = fakePrisma({ organization: { findUnique } });

    await expect(
      buildService(prisma).updateStatus('missing-org', 'SUSPENDED'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('OrganizationsService.findMine', () => {
  it('lists organizations with an ACTIVE membership, and what counts in the whole of each', async () => {
    const role = (action: string, scopes: object[]) => ({
      scopes,
      role: {
        permissions: [{ permission: { module: 'conference', action } }],
      },
    });
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'org-1',
        name: 'APTICON',
        memberships: [
          {
            roles: [
              role('read', []),
              role('update', [{ conferenceId: 'conf-1', trackId: null }]),
            ],
          },
        ],
      },
    ]);
    const prisma = fakePrisma({ organization: { findMany } });

    const result = await buildService(prisma).findMine('user-1');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          memberships: { some: { userId: 'user-1', status: 'ACTIVE' } },
        },
      }),
    );
    expect(result).toEqual([
      { id: 'org-1', name: 'APTICON', permissions: ['conference.read'] },
    ]);
  });
});

describe('OrganizationsService.update', () => {
  it('updates only the fields provided', async () => {
    const update = jest
      .fn()
      .mockResolvedValue({ id: 'org-1', website: 'https://apticon.org' });
    const prisma = fakePrisma({ organization: { update } });

    await buildService(prisma).update('org-1', {
      website: 'https://apticon.org',
    });

    expect(update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { website: 'https://apticon.org' },
    });
  });
});

describe('OrganizationsService.inviteMember', () => {
  it('creates a membership for an existing user without sending a set-password email', async () => {
    const existingUser = {
      id: 'user-2',
      email: 'reviewer@example.com',
      firstName: 'Reviewer',
      status: 'ACTIVE',
    };

    const membershipCreate = jest
      .fn()
      .mockResolvedValue({ id: 'membership-2' });

    const mailer = fakeMailer();

    const prisma = fakePrisma({
      user: {
        findUnique: jest.fn().mockResolvedValue(existingUser),
      },
      organizationMembership: {
        create: membershipCreate,
        findUnique: jest.fn().mockResolvedValue(null),
      },
      organization: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          name: 'APTICON',
          plan: 'PRO',
          planExpiresAt: null,
        }),
      },
    });

    await buildService(prisma, mailer).inviteMember('org-1', new Set(), {
      email: 'reviewer@example.com',
      firstName: 'Reviewer',
      lastName: 'One',
      roles: [{ roleId: 'role-reviewer' }],
    });

    expect(membershipCreate).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        userId: 'user-2',
        status: 'INVITED',
        roles: {
          create: [{ roleId: 'role-reviewer' }],
        },
      },
    });

    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
    expect(mailer.sendOrganizationInvitation).not.toHaveBeenCalled();
    expect(mailer.sendMembershipInvitation).toHaveBeenCalledTimes(1);
  });

  it('creates a brand-new user and sends a branded organization invitation', async () => {
    const userCreate = jest.fn().mockResolvedValue({
      id: 'user-3',
      email: 'new@example.com',
      firstName: 'New',
      status: 'INVITED',
    });

    const membershipCreate = jest
      .fn()
      .mockResolvedValue({ id: 'membership-3' });

    const tokenCreate = jest.fn().mockResolvedValue(undefined);

    const mailer = fakeMailer();

    const prisma = fakePrisma({
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: userCreate,
      },
      organizationMembership: {
        create: membershipCreate,
        findUnique: jest.fn().mockResolvedValue(null),
      },
      passwordResetToken: {
        create: tokenCreate,
      },
      organization: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          name: 'APTICON',
          plan: 'PRO',
          planExpiresAt: null,
        }),
      },
    });

    await buildService(prisma, mailer).inviteMember('org-1', new Set(), {
      email: 'new@example.com',
      firstName: 'New',
      lastName: 'Person',
      roles: [{ roleId: 'role-reviewer' }],
    });

    expect(userCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'new@example.com',
          status: 'INVITED',
        }),
      }),
    );

    expect(tokenCreate).toHaveBeenCalledTimes(1);
    expect(membershipCreate).toHaveBeenCalledTimes(1);

    expect(mailer.sendOrganizationInvitation).toHaveBeenCalledWith(
      {
        email: 'new@example.com',
        firstName: 'New',
      },
      expect.any(String),
      {
        organizationName: 'APTICON',
        roleName: 'Conference Admin',
      },
    );

    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });
});

describe('OrganizationsService.listMembers', () => {
  it('lists memberships with their user (excluding passwordHash) and roles', async () => {
    const memberships = [
      {
        id: 'membership-1',
        organizationId: 'org-1',
        userId: 'user-1',
        status: 'ACTIVE',
        user: {
          id: 'user-1',
          email: 'owner@example.com',
          firstName: 'Owner',
          lastName: 'One',
        },
        roles: [{ role: { id: 'role-owner', name: 'Organization Owner' } }],
      },
    ];
    const findMany = jest.fn().mockResolvedValue(memberships);
    const prisma = fakePrisma({ organizationMembership: { findMany } });

    const result = await buildService(prisma).listMembers('org-1');

    expect(findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-1' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            status: true,
            createdAt: true,
          },
        },
        roles: {
          include: {
            role: true,
            scopes: {
              select: {
                conference: { select: { id: true, name: true } },
                track: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });
    expect(result).toEqual(memberships);
  });
});

describe('OrganizationsService.listRoles', () => {
  it('lists system roles together with the organization’s own custom roles', async () => {
    const role = {
      id: 'role-owner',
      organizationId: null,
      name: 'Organization Owner',
    };
    const findMany = jest
      .fn()
      .mockResolvedValue([{ ...role, permissions: [] }]);
    const prisma = fakePrisma({ role: { findMany } });

    const result = await buildService(prisma).listRoles('org-1');

    expect(findMany).toHaveBeenCalledWith({
      where: { OR: [{ organizationId: null }, { organizationId: 'org-1' }] },
      include: { permissions: { include: { permission: true } } },
    });
    expect(result).toEqual([{ ...role, limit: 'NONE' }]);
  });
});

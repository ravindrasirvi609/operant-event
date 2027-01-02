import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ACTIVE_EVENT_STATUSES,
  isPlanExpired,
  limitsOf,
  PLAN_FIELDS,
  type Prisma,
} from '@operant-event/database';
import { OWNER_ROLE_NAME } from '../common/permissions/owner-role';
import { PrismaService } from '../common/prisma/prisma.service';
import { TokenService } from '../common/tokens/token.service';
import {
  AUTH_MAILER,
  type AuthInvitationDetails,
  type AuthMailer,
} from '../auth/auth-mailer.interface';
import { toPermissionKey } from '../common/permissions/permission-resolver';
import { permissionsAt } from '../common/permissions/scoped-access';
import { TRACK_PERMISSIONS } from '../common/permissions/permissions.catalogue';
import { findUserByEmail } from '../common/utils/find-user-by-email.util';
import { normalizeEmail } from '../common/utils/same-email.util';
import { slugOr } from '../common/utils/slugify';
import type { CreateOrganizationDto } from './dto/create-organization.dto';
import type { UpdateOrganizationDto } from './dto/update-organization.dto';
import type { InviteMemberDto } from './dto/invite-member.dto';
import type { RoleGrantDto } from './dto/role-grant.dto';
import type { UpdateMembershipDto } from './dto/update-membership.dto';
import type { UpdatePlanDto } from './dto/update-plan.dto';
import { assertRoomForMember } from './plan-room';

const WITH_PERMISSIONS = {
  permissions: { include: { permission: true } },
} as const;

interface RoleWithPermissions {
  permissions: Array<{ permission: { module: string; action: string } }>;
}

/** The narrowest place a role can be limited to. */
type RoleLimit = 'NONE' | 'EVENT' | 'TRACK';

interface RoleScope {
  conferenceId: string;
  trackId: string | null;
}

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/** Not answered yet, or cancelled before it was. */
const isInvitation = ({
  status,
  joinedAt,
}: {
  status: string;
  joinedAt: Date | null;
}): boolean =>
  status === 'INVITED' || (status === 'DEACTIVATED' && joinedAt === null);

@Injectable()
export class OrganizationsService {
  private readonly logger = new Logger(OrganizationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenService: TokenService,
    @Inject(AUTH_MAILER) private readonly mailer: AuthMailer,
  ) {}

  /**
   * Creates a new organization and provisions its first Organization Owner.
   *
   * Called exclusively by SuperAdmin-gated routes. The caller supplies the
   * intended owner's email and name; if no account exists for that email, one
   * is created with INVITED status and a set-password email is dispatched so
   * the owner can activate their account. An account with a confirmed address
   * becomes the owner at once; any other has to accept an invitation first.
   *
   * All DB writes run inside a single transaction to keep the org, owner, and
   * membership consistent even on partial failure.
   */
  async create(dto: CreateOrganizationDto) {
    const slug = slugOr('organization', dto.slug ?? dto.name);

    // Not findUnique on the compound (organizationId, name) index: Postgres
    // never treats two NULLs as equal, even under a unique constraint, so
    // Prisma's generated unique-input type for this index doesn't accept
    // null for organizationId at all — findFirst is the correct lookup here.
    const ownerRole = await this.prisma.role.findFirst({
      where: { organizationId: null, name: OWNER_ROLE_NAME },
    });
    if (!ownerRole) {
      throw new NotFoundException(
        `System role "${OWNER_ROLE_NAME}" is not seeded. Run the permissions/roles seed first.`,
      );
    }

    const existingOwner = await findUserByEmail(this.prisma, dto.ownerEmail);
    // Anyone can register with an address they don't own, so an account only
    // gets the organization straight away once its address is confirmed.
    const isConfirmed = Boolean(existingOwner?.emailVerifiedAt);

    const { organization, owner, membership } = await this.prisma.$transaction(
      async (tx) => {
        // Guard slug uniqueness inside the transaction.
        const slugTaken = await tx.organization.findUnique({ where: { slug } });
        if (slugTaken) {
          throw new ConflictException(
            `An organization with slug "${slug}" already exists.`,
          );
        }

        const owner =
          existingOwner ??
          (await tx.user.create({
            data: {
              email: normalizeEmail(dto.ownerEmail),
              firstName: dto.ownerFirstName,
              lastName: dto.ownerLastName,
              passwordHash: this.unusablePasswordHash(),
              status: 'INVITED',
            },
          }));

        const organization = await tx.organization.create({
          data: {
            name: dto.name,
            slug,
            contactEmail: dto.contactEmail,
            contactPhone: dto.contactPhone,
            website: dto.website,
          },
        });

        const membership = await tx.organizationMembership.create({
          data: {
            organizationId: organization.id,
            userId: owner.id,
            status: isConfirmed ? 'ACTIVE' : 'INVITED',
            joinedAt: isConfirmed ? new Date() : null,
            roles: { create: { roleId: ownerRole.id } },
          },
        });

        return { organization, owner, membership };
      },
    );

    if (!isConfirmed) {
      // The organization exists by now. Without the email, the invitation can
      // be sent again from its list of members.
      await this.sendInvitation(owner, membership.id, {
        organizationName: organization.name,
        roleName: OWNER_ROLE_NAME,
      }).catch((error: unknown) => this.logUnsent(membership.id, error));
    }

    return organization;
  }

  /** With what the caller may do in each one as a whole. Roles limited to an event do not count. */
  async findMine(userId: string) {
    const organizations = await this.prisma.organization.findMany({
      where: { memberships: { some: { userId, status: 'ACTIVE' } } },
      include: {
        memberships: {
          where: { userId },
          select: {
            roles: {
              select: {
                scopes: { select: { conferenceId: true, trackId: true } },
                role: {
                  select: {
                    permissions: { select: { permission: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    return organizations.map(({ memberships, ...organization }) => ({
      ...organization,
      permissions: [
        ...permissionsAt(
          memberships
            .flatMap(({ roles }) => roles)
            .map(({ role, scopes }) => ({
              scopes,
              permissions: role.permissions.map(({ permission }) => permission),
            })),
        ),
      ],
    }));
  }

  /** Platform Super Admin only — every organization on the platform, regardless
   *  of the caller's own membership. Includes a member count so the admin can
   *  tell an active workspace from an abandoned one at a glance. */
  async findAllForSuperAdmin() {
    return this.prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { memberships: true } } },
    });
  }

  /** Platform Super Admin only — activates or suspends an organization.
   *  Suspension is enforced centrally by PermissionsGuard, which blocks every
   *  permission-gated action the moment an organization's status isn't ACTIVE. */
  async updateStatus(organizationId: string, status: 'ACTIVE' | 'SUSPENDED') {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: { status },
    });
  }

  /** The plan, what it allows and how much of that is used. */
  async findPlan(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: PLAN_FIELDS,
    });
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    const [activeEvents, members, largest] = await Promise.all([
      this.prisma.conference.count({
        where: { organizationId, status: { in: ACTIVE_EVENT_STATUSES } },
      }),
      this.prisma.organizationMembership.count({
        where: { organizationId, status: { in: ['ACTIVE', 'INVITED'] } },
      }),
      this.prisma.registration.groupBy({
        by: ['conferenceId'],
        where: {
          conference: {
            organizationId,
            status: { in: ACTIVE_EVENT_STATUSES },
          },
          status: { notIn: ['CANCELLED', 'REFUNDED'] },
        },
        _count: true,
        orderBy: { _count: { conferenceId: 'desc' } },
        take: 1,
      }),
    ]);
    return {
      ...organization,
      isExpired: isPlanExpired(organization),
      limits: limitsOf(organization),
      usage: {
        activeEvents,
        members,
        /** Of the active event with the most registrations. */
        registrationsPerEvent: largest[0]?._count ?? 0,
      },
    };
  }

  /** Platform Super Admin only, after the organization has paid. */
  async updatePlan(organizationId: string, dto: UpdatePlanDto) {
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        plan: dto.plan,
        planExpiresAt: dto.planExpiresAt ? new Date(dto.planExpiresAt) : null,
        maxActiveEvents: dto.maxActiveEvents ?? null,
        maxRegistrationsPerEvent: dto.maxRegistrationsPerEvent ?? null,
        maxMembers: dto.maxMembers ?? null,
      },
    });
    return this.findPlan(organizationId);
  }

  async update(organizationId: string, dto: UpdateOrganizationDto) {
    if (dto.logoFileId) {
      await this.assertOwnImage(organizationId, dto.logoFileId);
    }
    return this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.contactEmail !== undefined && {
          contactEmail: dto.contactEmail,
        }),
        ...(dto.contactPhone !== undefined && {
          contactPhone: dto.contactPhone,
        }),
        ...(dto.website !== undefined && { website: dto.website }),
        ...(dto.logoFileId !== undefined && { logoFileId: dto.logoFileId }),
        ...(dto.brandColor !== undefined && {
          brandColor: dto.brandColor?.toLowerCase() ?? null,
        }),
      },
    });
  }

  /** The logo is shown to everyone, so it has to be a picture of their own. */
  private async assertOwnImage(
    organizationId: string,
    fileId: string,
  ): Promise<void> {
    const file = await this.prisma.file.findFirst({
      where: {
        id: fileId,
        organizationId,
        mimeType: { in: ['image/png', 'image/jpeg', 'image/webp'] },
      },
      select: { id: true },
    });
    if (!file) {
      throw new BadRequestException(
        'The logo must be a PNG, JPG or WebP image uploaded here.',
      );
    }
  }

  /**
   * Someone who has never set a password gets a link to do so: we reuse the password-reset
   * primitive to let them set one: from the recipient's side, "set your
   * password to accept this invite" and "reset your password" are the same
   * action, and it avoids inventing a second token type + email template
   * for what is functionally identical flow.
   */
  async inviteMember(
    organizationId: string,
    actorPermissions: Set<string>,
    dto: InviteMemberDto,
  ) {
    const grants = await this.resolveGrants(
      organizationId,
      actorPermissions,
      dto.roles,
    );

    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true },
    });

    const user =
      (await findUserByEmail(this.prisma, dto.email)) ??
      (await this.prisma.user.create({
        data: {
          email: normalizeEmail(dto.email),
          firstName: dto.firstName,
          lastName: dto.lastName,
          passwordHash: this.unusablePasswordHash(),
          status: 'INVITED',
        },
      }));

    const existing = await this.prisma.organizationMembership.findUnique({
      where: { organizationId_userId: { organizationId, userId: user.id } },
      include: { roles: { include: { role: { include: WITH_PERMISSIONS } } } },
    });
    if (existing && !isInvitation(existing)) {
      throw new ConflictException(
        existing.status === 'DEACTIVATED'
          ? 'This person was deactivated. Reactivate them in the list of members.'
          : 'This person is already a member of this organization.',
      );
    }
    if (existing) {
      this.assertWithinPermissions(
        actorPermissions,
        existing.roles.map(({ role }) => role),
        'You cannot change a member who has more access than you.',
      );
    }

    const roles = this.toMembershipRoles(grants);
    // Inviting somebody again sends the email again, with the roles given now.
    const membership = await this.prisma.$transaction(async (tx) => {
      // An open invitation has its place already.
      if (existing?.status !== 'INVITED') {
        await assertRoomForMember(tx, organizationId);
      }
      return existing
        ? tx.organizationMembership.update({
            where: { id: existing.id },
            data: {
              status: 'INVITED',
              invitedAt: new Date(),
              roles: { deleteMany: {}, create: roles },
            },
          })
        : tx.organizationMembership.create({
            data: {
              organizationId,
              userId: user.id,
              status: 'INVITED',
              roles: { create: roles },
            },
          });
    });

    try {
      await this.sendInvitation(user, membership.id, {
        organizationName: organization.name,
        roleName: grants.map(({ role }) => role.name).join(', '),
      });
    } catch (error) {
      this.logUnsent(membership.id, error);
      throw new ServiceUnavailableException(
        'The invitation is saved, but its email could not be sent. Send it again in a few minutes.',
      );
    }
    return membership;
  }

  private async sendInvitation(
    user: { id: string; email: string; firstName: string; status: string },
    membershipId: string,
    details: AuthInvitationDetails,
  ): Promise<void> {
    const recipient = { email: user.email, firstName: user.firstName };
    // INVITED means they have never chosen a password, whichever organization
    // invited them first. Everyone else signs in and answers the invitation.
    if (user.status !== 'INVITED') {
      // The mail service drops an email it has already sent under the same id.
      const id = `${membershipId}:${Date.now()}`;
      await this.mailer.sendMembershipInvitation(recipient, details, id);
      return;
    }
    const { token, tokenHash } = this.tokenService.issueRefreshToken();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      },
    });
    await this.mailer.sendOrganizationInvitation(recipient, token, details);
  }

  private logUnsent(membershipId: string, error: unknown): void {
    this.logger.error(
      `The email of invitation ${membershipId} could not be sent.`,
      error instanceof Error ? error.stack : String(error),
    );
  }

  /** Invitations this user has not answered yet. */
  async findMyInvitations(userId: string) {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { userId, status: 'INVITED', organization: { status: 'ACTIVE' } },
      orderBy: { invitedAt: 'desc' },
      select: {
        id: true,
        invitedAt: true,
        organization: { select: { id: true, name: true } },
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    return memberships.map(({ roles, ...invitation }) => ({
      ...invitation,
      roles: roles.map(({ role }) => role.name),
    }));
  }

  async acceptInvitation(userId: string, membershipId: string): Promise<void> {
    await this.assertInvitation(userId, membershipId);

    // Anyone can register with an address they don't own, so the invitation
    // only counts once the address is confirmed.
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException(
        'Confirm your email address first. Use the link in your verification email, or reset your password to get a new one.',
      );
    }

    await this.prisma.organizationMembership.updateMany({
      where: { id: membershipId, userId, status: 'INVITED' },
      data: { status: 'ACTIVE', joinedAt: new Date() },
    });
  }

  /** Removes the invitation, so the organization can invite them again. */
  async declineInvitation(userId: string, membershipId: string): Promise<void> {
    await this.assertInvitation(userId, membershipId);
    await this.prisma.$transaction((tx) =>
      this.removeInvitation(tx, membershipId),
    );
  }

  private async removeInvitation(
    tx: Prisma.TransactionClient,
    membershipId: string,
  ): Promise<void> {
    await tx.membershipRole.deleteMany({
      where: { membership: { id: membershipId, status: 'INVITED' } },
    });
    await tx.organizationMembership.deleteMany({
      where: { id: membershipId, status: 'INVITED' },
    });
  }

  private async assertInvitation(
    userId: string,
    membershipId: string,
  ): Promise<void> {
    const invitation = await this.prisma.organizationMembership.findFirst({
      where: {
        id: membershipId,
        userId,
        status: 'INVITED',
        organization: { status: 'ACTIVE' },
      },
      select: { id: true },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
  }

  /**
   * Changes a member's status and/or roles.
   *
   * The caller may only touch members, and only grant roles, whose
   * permissions they already hold themselves — so an Organization Admin can
   * neither become an owner nor remove one. The organization row is locked
   * so two concurrent changes cannot both remove the "other" last owner.
   */
  async updateMembership(
    organizationId: string,
    actorPermissions: Set<string>,
    membershipId: string,
    dto: UpdateMembershipDto,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "organizations" WHERE "id" = ${organizationId} FOR UPDATE`;

      const membership = await tx.organizationMembership.findFirst({
        where: { id: membershipId, organizationId },
        include: {
          roles: { include: { role: { include: WITH_PERMISSIONS } } },
        },
      });
      if (!membership) {
        throw new NotFoundException('Member not found.');
      }
      this.assertWithinPermissions(
        actorPermissions,
        membership.roles.map(({ role }) => role),
        'You cannot change a member who has more access than you.',
      );

      if (membership.status === 'INVITED' && dto.status === 'DEACTIVATED') {
        await this.removeInvitation(tx, membershipId);
        return;
      }
      if (dto.status === 'ACTIVE' && isInvitation(membership)) {
        throw new ConflictException(
          'Only they can accept the invitation. You can send it again.',
        );
      }
      if (dto.status === 'ACTIVE' && membership.status === 'DEACTIVATED') {
        await assertRoomForMember(tx, organizationId);
      }
      if (dto.status !== undefined) {
        await tx.organizationMembership.update({
          where: { id: membershipId },
          data: { status: dto.status },
        });
      }
      if (dto.roles !== undefined) {
        const grants = await this.resolveGrants(
          organizationId,
          actorPermissions,
          dto.roles,
          tx,
        );
        await tx.organizationMembership.update({
          where: { id: membershipId },
          data: {
            roles: { deleteMany: {}, create: this.toMembershipRoles(grants) },
          },
        });
      }

      const wasActiveOwner =
        membership.status === 'ACTIVE' &&
        membership.roles.some(({ role }) => this.isOwnerRole(role));
      if (wasActiveOwner) {
        const activeOwners = await tx.organizationMembership.count({
          where: {
            organizationId,
            status: 'ACTIVE',
            user: { deletionRequestedAt: null },
            roles: {
              some: { role: { organizationId: null, name: OWNER_ROLE_NAME } },
            },
          },
        });
        if (activeOwners === 0) {
          throw new ConflictException(
            'An organization must keep at least one active owner.',
          );
        }
      }
    });
  }

  /**
   * Roles must be built-in or belong to this organization, and stay within the
   * caller's own permissions. A limit must be one of its conferences or tracks.
   */
  private async resolveGrants(
    organizationId: string,
    actorPermissions: Set<string>,
    requested: RoleGrantDto[],
    client: Pick<
      PrismaService,
      'role' | 'conference' | 'conferenceTrack'
    > = this.prisma,
  ) {
    const roleIds = [...new Set(requested.map(({ roleId }) => roleId))];
    const roles = await client.role.findMany({
      where: {
        id: { in: roleIds },
        OR: [{ organizationId: null }, { organizationId }],
      },
      include: WITH_PERMISSIONS,
    });
    if (roles.length !== roleIds.length) {
      throw new BadRequestException(
        'One or more roles do not exist in this organization.',
      );
    }
    this.assertWithinPermissions(
      actorPermissions,
      roles,
      'You cannot assign a role with more access than your own.',
    );

    const grants = roles.map((role) => ({
      role,
      scopes: this.scopesOf(
        role,
        requested.filter(({ roleId }) => roleId === role.id),
      ),
    }));
    await this.assertScopesExist(
      organizationId,
      grants.flatMap(({ scopes }) => scopes),
      client,
    );
    return grants;
  }

  /** No scopes means the whole organization. */
  private scopesOf(
    role: RoleWithPermissions & { organizationId: string | null; name: string },
    grants: RoleGrantDto[],
  ): RoleScope[] {
    const scopes = new Map<string, RoleScope>();
    for (const { conferenceId, trackId } of grants) {
      if (conferenceId) {
        const scope = { conferenceId, trackId: trackId ?? null };
        scopes.set(JSON.stringify(scope), scope);
      } else if (trackId) {
        throw new BadRequestException('Choose the event this track is in.');
      }
    }
    if (scopes.size === 0) {
      return [];
    }

    if (grants.some(({ conferenceId }) => !conferenceId)) {
      throw new BadRequestException(
        `Give the role "${role.name}" for the whole organization or for chosen events, not both.`,
      );
    }
    const limit = this.limitOf(role);
    if (limit === 'NONE') {
      throw new BadRequestException(
        `The role "${role.name}" always covers the whole organization.`,
      );
    }
    const result = [...scopes.values()];
    if (limit === 'EVENT' && result.some(({ trackId }) => trackId !== null)) {
      throw new BadRequestException(
        `The role "${role.name}" covers more than abstracts, so it cannot be limited to a track.`,
      );
    }
    return result;
  }

  private async assertScopesExist(
    organizationId: string,
    scopes: RoleScope[],
    client: Pick<PrismaService, 'conference' | 'conferenceTrack'>,
  ): Promise<void> {
    if (scopes.length === 0) {
      return;
    }
    const conferenceIds = [
      ...new Set(scopes.map(({ conferenceId }) => conferenceId)),
    ];
    const conferences = await client.conference.count({
      where: { id: { in: conferenceIds }, organizationId },
    });
    const trackScopes = scopes.filter(({ trackId }) => trackId !== null);
    const tracks = await client.conferenceTrack.findMany({
      where: { id: { in: trackScopes.map(({ trackId }) => trackId!) } },
      select: { id: true, conferenceId: true },
    });
    const conferenceOfTrack = new Map(
      tracks.map(({ id, conferenceId }) => [id, conferenceId]),
    );
    if (
      conferences !== conferenceIds.length ||
      trackScopes.some(
        ({ trackId, conferenceId }) =>
          conferenceOfTrack.get(trackId!) !== conferenceId,
      )
    ) {
      throw new BadRequestException(
        'One or more events or tracks do not exist in this organization.',
      );
    }
  }

  private limitOf(
    role: RoleWithPermissions & { organizationId: string | null; name: string },
  ): RoleLimit {
    if (this.isOwnerRole(role)) {
      return 'NONE';
    }
    const onlyAbstracts = role.permissions.every(({ permission }) =>
      TRACK_PERMISSIONS.has(toPermissionKey(permission)),
    );
    return onlyAbstracts ? 'TRACK' : 'EVENT';
  }

  private toMembershipRoles(
    grants: Array<{ role: { id: string }; scopes: RoleScope[] }>,
  ) {
    return grants.map(({ role, scopes }) => ({
      roleId: role.id,
      ...(scopes.length > 0 && { scopes: { create: scopes } }),
    }));
  }

  private assertWithinPermissions(
    actorPermissions: Set<string>,
    roles: RoleWithPermissions[],
    message: string,
  ): void {
    const exceeds = roles.some((role) =>
      role.permissions.some(
        ({ permission }) => !actorPermissions.has(toPermissionKey(permission)),
      ),
    );
    if (exceeds) {
      throw new ForbiddenException(message);
    }
  }

  private isOwnerRole(role: {
    organizationId: string | null;
    name: string;
  }): boolean {
    return role.organizationId === null && role.name === OWNER_ROLE_NAME;
  }

  /** Any ACTIVE member can see the roster — only mutating membership routes are permission-gated. */
  async listMembers(organizationId: string) {
    return this.prisma.organizationMembership.findMany({
      where: { organizationId },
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
  }

  /** With the narrowest place each role can be limited to. */
  async listRoles(organizationId: string) {
    const roles = await this.prisma.role.findMany({
      where: { OR: [{ organizationId: null }, { organizationId }] },
      include: WITH_PERMISSIONS,
    });
    return roles.map(({ permissions, ...role }) => ({
      ...role,
      limit: this.limitOf({ ...role, permissions }),
    }));
  }

  /** A password nobody could ever type: PasswordService.compare() will always return false against it. */
  private unusablePasswordHash(): string {
    return `unusable:${randomBytes(32).toString('hex')}`;
  }
}

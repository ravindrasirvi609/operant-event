import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS_KEY } from '../decorators/require-permissions.decorator';
import { ALLOW_SUPER_ADMIN_KEY } from '../decorators/allow-super-admin.decorator';
import {
  ANY_SCOPE_KEY,
  SCOPE_TARGET_KEY,
  TRACK_SCOPE_KEY,
  type ScopeTargetOptions,
} from '../decorators/role-scope.decorator';
import { hasPermission } from '../permissions/permission-resolver';
import { findPlace } from '../permissions/place-resolver';
import {
  permissionsAt,
  scopedConferenceIds,
  scopedTrackIds,
  type GrantedRole,
  type Place,
} from '../permissions/scoped-access';
import { PERMISSIONS } from '../permissions/permissions.catalogue';
import type { AuthenticatedRequest } from '../types/authenticated-request';

export const ORGANIZATION_HEADER = 'x-organization-id';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    const controller = context.getClass();

    const requiredPermissions = this.reflector.getAllAndOverride<
      string[] | undefined
    >(PERMISSIONS_KEY, [handler, controller]);

    const allowSuperAdmin = this.reflector.getAllAndOverride<boolean>(
      ALLOW_SUPER_ADMIN_KEY,
      [handler, controller],
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.id;

    if (!userId) {
      throw new UnauthorizedException('Authentication required.');
    }

    const organizationHeader = request.headers[ORGANIZATION_HEADER];

    if (!organizationHeader || typeof organizationHeader !== 'string') {
      throw new ForbiddenException(`Missing ${ORGANIZATION_HEADER} header.`);
    }

    const organizationId = organizationHeader;

    // Explicitly marked endpoints may allow a verified platform Super Admin.
    if (allowSuperAdmin) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isSuperAdmin: true },
      });

      if (user?.isSuperAdmin) {
        const organization = await this.prisma.organization.findUnique({
          where: { id: organizationId },
          select: { status: true },
        });

        if (!organization || organization.status !== 'ACTIVE') {
          throw new ForbiddenException(
            'This organization does not exist or is not active.',
          );
        }

        request.organizationId = organizationId;
        // A Super Admin may do anything an organization owner could here.
        request.effectivePermissions = new Set<string>(
          Object.values(PERMISSIONS),
        );

        return true;
      }
    }

    // Normal users must still have an active membership.
    const membership = await this.prisma.organizationMembership.findUnique({
      where: {
        organizationId_userId: { organizationId, userId },
      },
      include: {
        organization: { select: { status: true } },
        roles: {
          include: {
            scopes: { select: { conferenceId: true, trackId: true } },
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!membership || membership.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'You are not an active member of this organization.',
      );
    }

    if (membership.organization.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'This organization is not active. Contact your platform administrator.',
      );
    }

    const roles = membership.roles.map(({ role, scopes }) => ({
      permissions: role.permissions.map(({ permission }) => permission),
      scopes,
    }));

    request.organizationId = organizationId;
    this.authorize(
      request,
      requiredPermissions ?? [],
      roles,
      await this.findScope(context, request, requiredPermissions ?? [], roles),
    );
    return true;
  }

  /** What the request is about, looked up only if a limited role could matter. */
  private async findScope(
    context: ExecutionContext,
    request: AuthenticatedRequest,
    required: string[],
    roles: GrantedRole[],
  ): Promise<Scope> {
    const targets = [context.getHandler(), context.getClass()];
    if (
      roles.every(({ scopes }) => scopes.length === 0) ||
      (required.length > 0 && holdsAll(permissionsAt(roles), required))
    ) {
      return {};
    }
    if (this.reflector.getAllAndOverride<boolean>(ANY_SCOPE_KEY, targets)) {
      return { anywhere: true };
    }
    const { entity, key, source } = this.reflector.getAllAndOverride<
      ScopeTargetOptions | undefined
    >(SCOPE_TARGET_KEY, targets) ?? {
      entity: 'conference',
      key: 'conferenceId',
      source: 'params',
    };
    const values = request[source] as Record<string, unknown> | undefined;
    return {
      place: await findPlace(this.prisma, entity, values?.[key]),
      perTrack: this.reflector.getAllAndOverride<boolean>(
        TRACK_SCOPE_KEY,
        targets,
      ),
    };
  }

  private authorize(
    request: AuthenticatedRequest,
    required: string[],
    roles: GrantedRole[],
    { anywhere, place, perTrack }: Scope,
  ): void {
    const permissions = permissionsAt(roles, place);
    request.effectivePermissions = permissions;

    if (anywhere) {
      request.allowedConferenceIds = scopedConferenceIds(roles).filter(
        (conferenceId) =>
          [undefined, ...scopedTrackIds(roles, conferenceId)].some((trackId) =>
            holdsAll(permissionsAt(roles, { conferenceId, trackId }), required),
          ),
      );
      if (request.allowedConferenceIds.length > 0) {
        return;
      }
    }

    if (place && perTrack) {
      const tracks = scopedTrackIds(roles, place.conferenceId)
        .map((trackId) => ({
          trackId,
          permissions: permissionsAt(roles, { ...place, trackId }),
        }))
        .filter((track) => holdsAll(track.permissions, required));
      request.effectivePermissions = new Set([
        ...permissions,
        ...tracks.flatMap((track) => [...track.permissions]),
      ]);
      if (!holdsAll(permissions, required) && tracks.length > 0) {
        request.allowedTrackIds = tracks.map(({ trackId }) => trackId);
        return;
      }
    }

    const missing = required.filter(
      (permission) => !hasPermission(permissions, permission),
    );
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permission(s): ${missing.join(', ')}`,
      );
    }
  }
}

interface Scope {
  /** The route is open to a role limited to any conference. */
  anywhere?: boolean;
  place?: Place;
  /** The route limits itself to the caller's tracks. */
  perTrack?: boolean;
}

function holdsAll(permissions: Set<string>, required: string[]): boolean {
  return required.every((permission) => hasPermission(permissions, permission));
}

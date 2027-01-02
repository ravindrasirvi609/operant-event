import type { PlanSettings } from './plan';

export const ORGANIZATION_STATUSES = ['ACTIVE', 'SUSPENDED', 'ARCHIVED'] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: OrganizationStatus;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  logoFileId: string | null;
  /** "#rrggbb" */
  brandColor: string | null;
}

/** One of the caller's own organizations. */
export interface MyOrganization extends Organization {
  /** What they may do in all of it. Roles limited to an event do not count. */
  permissions: string[];
}

/** Shape returned only by GET /organizations (Super Admin's all-organizations list). */
export interface OrganizationWithMemberCount extends Organization, PlanSettings {
  _count: { memberships: number };
}

export const MEMBERSHIP_STATUSES = ['INVITED', 'ACTIVE', 'DEACTIVATED'] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export interface Role {
  id: string;
  organizationId: string | null;
  name: string;
  description: string | null;
  isSystem: boolean;
  /** The narrowest place this role can be limited to. */
  limit: 'NONE' | 'EVENT' | 'TRACK';
}

/** A role of a member. Without scopes it counts in the whole organization. */
export interface MemberRole {
  role: Omit<Role, 'limit'>;
  scopes: { conference: { id: string; name: string }; track: { id: string; name: string } | null }[];
}

/** One role to give someone: everywhere, in one event, or in one track of it. */
export interface RoleGrant {
  roleId: string;
  conferenceId?: string;
  trackId?: string;
}

export interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  status: MembershipStatus;
  invitedAt: string;
  joinedAt: string | null;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    status: string;
    createdAt: string;
  };
  roles: MemberRole[];
}

export interface AuthSession {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

/** A pending membership, as the invited person sees it. */
export interface Invitation {
  id: string;
  invitedAt: string;
  organization: { id: string; name: string };
  roles: string[];
}

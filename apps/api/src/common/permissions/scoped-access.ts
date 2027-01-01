import {
  resolveEffectivePermissions,
  type PermissionRef,
} from './permission-resolver';

/** One of a member's roles. Without scopes it counts in the whole organization. */
export interface GrantedRole {
  permissions: PermissionRef[];
  scopes: Array<{ conferenceId: string; trackId: string | null }>;
}

/** What a request is about. Abstracts also have a track, or `null` for none. */
export interface Place {
  conferenceId: string;
  trackId?: string | null;
}

/** Permissions that count at a place; without one, only organization-wide roles do. */
export function permissionsAt(
  roles: GrantedRole[],
  place?: Place,
): Set<string> {
  return resolveEffectivePermissions(
    roles
      .filter(
        ({ scopes }) =>
          scopes.length === 0 ||
          (place !== undefined &&
            scopes.some(
              ({ conferenceId, trackId }) =>
                conferenceId === place.conferenceId &&
                (trackId === null || trackId === place.trackId),
            )),
      )
      .flatMap(({ permissions }) => permissions),
  );
}

/** The single tracks of a conference that some role is limited to. */
export function scopedTrackIds(
  roles: GrantedRole[],
  conferenceId: string,
): string[] {
  const trackIds = roles
    .flatMap(({ scopes }) => scopes)
    .filter((scope) => scope.conferenceId === conferenceId)
    .flatMap(({ trackId }) => (trackId === null ? [] : [trackId]));
  return [...new Set(trackIds)];
}

export function scopedConferenceIds(roles: GrantedRole[]): string[] {
  return [
    ...new Set(
      roles.flatMap(({ scopes }) =>
        scopes.map(({ conferenceId }) => conferenceId),
      ),
    ),
  ];
}

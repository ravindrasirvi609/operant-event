import type { MemberRole, RoleGrant } from './types';

/** One event a role counts in; `trackIds: null` is the whole event. */
export interface EventChoice {
  conferenceId: string;
  trackIds: string[] | null;
}

/** One ticked role; `events: null` is the whole organization. */
export interface RoleChoice {
  roleId: string;
  events: EventChoice[] | null;
}

/** Why these roles can't be saved yet, or `null`. An empty limit must never end up as "everywhere". */
export function roleChoicesError(choices: RoleChoice[]): string | null {
  if (choices.length === 0) return 'Select at least one role.';
  if (choices.some(({ events }) => events?.length === 0)) return 'Choose at least one event for each limited role.';
  if (choices.some(({ events }) => events?.some(({ trackIds }) => trackIds?.length === 0))) {
    return 'Choose at least one track for each limited event.';
  }
  return null;
}

export function toRoleGrants(choices: RoleChoice[]): RoleGrant[] {
  return choices.flatMap(({ roleId, events }): RoleGrant[] =>
    events === null
      ? [{ roleId }]
      : events.flatMap(({ conferenceId, trackIds }): RoleGrant[] =>
          trackIds === null
            ? [{ roleId, conferenceId }]
            : trackIds.map((trackId) => ({ roleId, conferenceId, trackId })),
        ),
  );
}

export function toRoleChoices(roles: MemberRole[]): RoleChoice[] {
  return roles.map(({ role, scopes }) => {
    if (scopes.length === 0) return { roleId: role.id, events: null };
    const events = new Map<string, EventChoice>();
    for (const { conference, track } of scopes) {
      const trackIds = events.get(conference.id)?.trackIds;
      events.set(conference.id, {
        conferenceId: conference.id,
        trackIds: track === null || trackIds === null ? null : [...(trackIds ?? []), track.id],
      });
    }
    return { roleId: role.id, events: [...events.values()] };
  });
}

/** "Track Chair (APTICON 2027: Cardiology)" */
export function describeMemberRole({ role, scopes }: MemberRole): string {
  if (scopes.length === 0) return role.name;
  const places = scopes.map(({ conference, track }) => (track ? `${conference.name}: ${track.name}` : conference.name));
  return `${role.name} (${places.join(', ')})`;
}

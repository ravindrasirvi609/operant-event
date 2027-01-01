import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { ScopedEntity } from '../permissions/place-resolver';
import type { AuthenticatedRequest } from '../types/authenticated-request';

export const SCOPE_TARGET_KEY = 'scopeTarget';
export const TRACK_SCOPE_KEY = 'allowTrackScope';
export const ANY_SCOPE_KEY = 'allowAnyScope';

export interface ScopeTargetOptions {
  entity: ScopedEntity;
  key: string;
  source: 'params' | 'query' | 'body';
}

/**
 * Names the record a route is about, so that PermissionsGuard can count roles
 * limited to its conference or track. Routes with a `:conferenceId` don't need
 * this; any other route without it counts organization-wide roles only.
 */
export const ScopeTarget = (
  entity: ScopedEntity,
  key: string,
  source: ScopeTargetOptions['source'] = 'params',
) =>
  SetMetadata(SCOPE_TARGET_KEY, {
    entity,
    key,
    source,
  } satisfies ScopeTargetOptions);

/**
 * Opens a route about a whole conference to roles limited to one track. If it
 * returns or changes abstracts, it must limit them to `@AllowedTrackIds()`.
 */
export const AllowTrackScope = () => SetMetadata(TRACK_SCOPE_KEY, true);

/**
 * Opens an organization-wide route to any limited role. If it returns anything
 * about conferences, it must limit that to `@AllowedConferenceIds()`.
 */
export const AllowAnyScope = () => SetMetadata(ANY_SCOPE_KEY, true);

/** Tracks the caller may see here; `undefined` means all of them. */
export const AllowedTrackIds = createParamDecorator(
  (_: unknown, context: ExecutionContext): string[] | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().allowedTrackIds,
);

/** Conferences the caller may see here; `undefined` means all of them. */
export const AllowedConferenceIds = createParamDecorator(
  (_: unknown, context: ExecutionContext): string[] | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>()
      .allowedConferenceIds,
);

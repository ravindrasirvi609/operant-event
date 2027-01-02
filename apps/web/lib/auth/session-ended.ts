import { ApiError } from '../api/backend';
import { decideRouteAccess } from './route-protection';

/**
 * Where to go when a request failed because the session is over, or null. By
 * then the proxy has tried to refresh it and has removed the cookies. Pages
 * that need no account stay open.
 */
export function loginPathAfter(error: unknown, currentPath: string): string | null {
  if (!(error instanceof ApiError) || error.status !== 401) {
    return null;
  }
  const { pathname } = new URL(currentPath, 'http://app.invalid');
  if (decideRouteAccess(pathname, false).action === 'next') {
    return null;
  }
  return `/login?returnTo=${encodeURIComponent(currentPath)}`;
}

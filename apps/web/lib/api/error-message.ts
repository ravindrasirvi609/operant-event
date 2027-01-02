import { ApiError } from './backend';

/** What to tell the person when a request fails. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.status === 403) {
    return "You don't have permission to do this.";
  }
  // `fetch` rejects with a TypeError, whose text is for developers.
  return error instanceof Error && !(error instanceof TypeError) && error.message ? error.message : fallback;
}

export class ApiError extends Error {
  constructor(
    /** 0 when the server could not be reached. */
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isOffline = (error: unknown) => error instanceof ApiError && error.status === 0;

/** What to tell the person when something fails. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (!(error instanceof ApiError)) {
    return fallback;
  }
  if (error.status === 403 && /permission/i.test(error.message)) {
    return "You don't have permission to do this.";
  }
  if (error.status >= 500) {
    return 'The server had a problem. Try again in a moment.';
  }
  return error.message || fallback;
}
